import prisma from "../config/prisma.js";
import { INDUSTRIES } from "../constants/industries.js";
import asyncHandler from "../utils/asyncHandler.js";
import { nearestIds, pageByDistance, parseNear } from "../services/geo.service.js";
import {
  everyWord,
  httpError,
  paginate,
  paginationMeta,
  placeWhere,
  serialize,
} from "../utils/helpers.js";
import { createShopFor, shopData } from "../utils/shop-data.js";

const shopSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  industry: true,
  dealerTypes: true,
  logoUrl: true,
  coverUrl: true,
  phone: true,
  whatsapp: true,
  city: true,
  district: true,
  sector: true,
  cell: true,
  village: true,
  lat: true,
  lng: true,
  address: true,
  verified: true,
  createdAt: true,
  owner: { select: { id: true, name: true, demo: true, views: true, _count: { select: { connectionsAsSeller: true } } } },
  _count: { select: { listings: true } },
};

export const listShops = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const paging = paginate(req.query);

  const where = {
    owner: { active: true },
    ...placeWhere(req.query),
    AND: everyWord(search, (contains) => [{ name: contains }, { description: contains }]),
    ...(req.query.industry ? { industry: String(req.query.industry) } : {}),
    ...(req.query.dealerType ? { dealerTypes: { has: String(req.query.dealerType) } } : {}),
    // ?contact=1: only shops that can be messaged.
    ...(req.query.contact ? { OR: [{ whatsapp: { not: null } }, { phone: { not: null } }] } : {}),
  };

  const near = parseNear(req.query);
  if (near) {
    const ids = await nearestIds(prisma, "Shop", near, 1500);
    const candidates = ids.length ? await prisma.shop.findMany({ where: { ...where, id: { in: ids } }, select: { id: true, lat: true, lng: true } }) : [];
    const { rows, total } = await pageByDistance({
      candidates,
      near,
      coordsOf: (shop) => shop,
      paging,
      loadFull: (pageIds) => prisma.shop.findMany({ where: { id: { in: pageIds } }, select: shopSelect }),
    });
    return res.status(200).json({ success: true, shops: serialize(rows), pagination: paginationMeta(total, paging) });
  }

  const [shops, total] = await Promise.all([
    prisma.shop.findMany({
      where,
      select: shopSelect,
      orderBy: [{ verified: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      skip: paging.skip,
      take: paging.take,
    }),
    prisma.shop.count({ where }),
  ]);

  return res.status(200).json({
    success: true,
    shops: serialize(shops),
    pagination: paginationMeta(total, paging),
  });
});

// GET /api/industries[?district&sector&cell&village] -> dealers per business
// sector in that place, with a few names. `unsorted` have not chosen one.
export const listIndustries = asyncHandler(async (req, res) => {
  const shops = await prisma.shop.findMany({
    where: { owner: { active: true }, ...placeWhere(req.query) },
    select: { name: true, industry: true },
    orderBy: [{ verified: "desc" }, { createdAt: "desc" }, { id: "asc" }],
  });

  const industries = new Map(INDUSTRIES.map((key) => [key, { key, dealers: 0, names: [] }]));
  let unsorted = 0;
  for (const { name, industry } of shops) {
    const entry = industries.get(industry);
    if (!entry) { unsorted += 1; continue; }
    entry.dealers += 1;
    if (entry.names.length < 3) entry.names.push(name);
  }

  return res.status(200).json({ success: true, industries: [...industries.values()], unsorted });
});

export const getShop = asyncHandler(async (req, res) => {
  const shop = await prisma.shop.findFirst({
    where: { slug: req.params.slug, owner: { active: true } },
    select: shopSelect,
  });

  if (!shop) {
    throw httpError(404, "Shop not found");
  }

  const listings = await prisma.listing.findMany({
    where: { shopId: shop.id, active: true },
    include: {
      images: { orderBy: { position: "asc" }, take: 1 },
      category: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 48,
  });

  return res.status(200).json({
    success: true,
    shop: serialize(shop),
    listings: serialize(listings),
  });
});

export const getMyShop = asyncHandler(async (req, res) => {
  const shop = await prisma.shop.findFirst({
    where: { ownerId: req.user.id },
    select: shopSelect,
  });

  return res.status(200).json({ success: true, shop: serialize(shop) });
});

export const createShop = asyncHandler(async (req, res) => {
  const shop = await createShopFor(req.user.id, req.validated.body, { select: shopSelect });

  return res.status(201).json({
    success: true,
    message: "Your shop is ready. Add your first listing.",
    shop: serialize(shop),
  });
});

export const updateMyShop = asyncHandler(async (req, res) => {
  const existing = await prisma.shop.findFirst({
    where: { ownerId: req.user.id },
  });

  if (!existing) {
    throw httpError(404, "Create your shop first");
  }

  const shop = await prisma.shop.update({
    where: { id: existing.id },
    data: shopData(req.validated.body),
    select: shopSelect,
  });

  return res.status(200).json({
    success: true,
    message: "Shop updated",
    shop: serialize(shop),
  });
});
