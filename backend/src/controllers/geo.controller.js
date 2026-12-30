import prisma from "../config/prisma.js";
import { DISTRICTS } from "../constants/rwanda.js";
import asyncHandler from "../utils/asyncHandler.js";
import { httpError } from "../utils/helpers.js";
import { publicPeopleWhere } from "./people.controller.js";
import { areasOf, insideRwanda, placeCentre, snapDistrict, snapPrecise } from "../services/geo.service.js";

// GET /api/whereami            -> coarse place from the visitor's network (Vercel geo headers)
// GET /api/whereami?lat=&lng=  -> precise place from device coordinates
// Nothing is stored; the browser keeps the result on the device.
export const whereAmI = asyncHandler(async (req, res) => {
  res.set("Cache-Control", "private, no-store");

  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat !== undefined) {
    if (!insideRwanda(lat, lng)) {
      return res.status(200).json({ success: true, place: null, source: "gps", reason: "outside_rwanda" });
    }
    const hit = snapPrecise(lat, lng);
    return res.status(200).json({ success: true, place: hit?.place || null, source: "gps", approximate: false, distanceKm: hit?.distanceKm ?? null });
  }

  const country = String(req.headers["x-vercel-ip-country"] || "").toUpperCase();
  const ipLat = Number(req.headers["x-vercel-ip-latitude"]);
  const ipLng = Number(req.headers["x-vercel-ip-longitude"]);

  if (country && country !== "RW") {
    return res.status(200).json({ success: true, place: null, source: "ip", reason: "outside_rwanda" });
  }
  if (!Number.isFinite(ipLat) || !Number.isFinite(ipLng) || !insideRwanda(ipLat, ipLng)) {
    return res.status(200).json({ success: true, place: null, source: "ip", reason: "unknown" });
  }

  const hit = snapDistrict(ipLat, ipLng);
  return res.status(200).json({
    success: true,
    place: hit?.place || null,
    source: "ip",
    approximate: true,
    city: req.headers["x-vercel-ip-city"] ? decodeURIComponent(String(req.headers["x-vercel-ip-city"])) : null,
  });
});

// GET /api/whereami/centre?district&sector&cell -> centre point of a place
export const centreOfPlace = asyncHandler(async (req, res) => {
  res.set("Cache-Control", "public, max-age=86400");
  const centre = placeCentre({ district: req.query.district, sector: req.query.sector, cell: req.query.cell });
  return res.status(200).json({ success: true, centre });
});

// GET /api/sectors            -> every district with what is active there
// GET /api/sectors?district=  -> the sectors of that district
// `unplaced` counts rows that have not chosen a sector (or district).
export const areaActivity = asyncHandler(async (req, res) => {
  const district = req.query.district ? String(req.query.district) : null;
  if (district && !DISTRICTS.includes(district)) throw httpError(400, "Choose a district in Rwanda");

  const level = district ? "sector" : "district";
  const here = district ? { district } : {};
  const count = (model, where) => model.groupBy({ by: [level], where, _count: { _all: true } });
  const [shops, people, jobs] = await Promise.all([
    count(prisma.shop, { ...here, owner: { active: true } }),
    count(prisma.user, { AND: [publicPeopleWhere(), here] }),
    count(prisma.job, { ...here, status: "OPEN", employer: { active: true } }),
  ]);

  const empty = () => ({ shops: 0, people: 0, jobs: 0 });
  const areas = new Map(areasOf(district).map((area) => [area.name.toLowerCase(), { ...area, ...empty() }]));
  const unplaced = empty();
  for (const [key, rows] of Object.entries({ shops, people, jobs })) {
    for (const row of rows) (areas.get(row[level]?.toLowerCase()) || unplaced)[key] += row._count._all;
  }

  return res.status(200).json({ success: true, district, areas: [...areas.values()], unplaced });
});
