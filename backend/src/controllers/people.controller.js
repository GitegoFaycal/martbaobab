import prisma from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  httpError,
  paginate,
  paginationMeta,
  serialize,
} from "../utils/helpers.js";
import { nearestIds, pageByDistance, parseNear } from "../services/geo.service.js";

const personSelect = {
  id: true,
  name: true,
  avatarUrl: true,
  district: true,
  sector: true,
  cell: true,
  village: true,
  headline: true,
  bio: true,
  skills: true,
  views: true,
  phone: true,
  role: true,
  createdAt: true,
  demo: true,
  shops: {
    select: {
      id: true,
      name: true,
      slug: true,
      district: true,
      sector: true,
      cell: true,
      village: true,
      lat: true,
      lng: true,
      verified: true,
      logoUrl: true,
      description: true,
      phone: true,
      whatsapp: true,
      _count: { select: { listings: true } },
    },
    take: 1,
  },
  _count: { select: { jobs: { where: { status: "OPEN" } }, connectionsAsSeller: true } },
};

// A "person" on LOCO is anyone who offers something locally: a shop owner,
// or someone who described what they do in their profile.
export function publicPeopleWhere(q = {}) {
  const base = {
    active: true,
    OR: [{ shops: { some: {} } }, { headline: { not: null } }],
    // Placeholder accounts behind seeded shops belong on "Shop nearby", not here.
    NOT: { email: { endsWith: "@shops.loco.rw" } },
  };

  const filters = [];

  if (q.district) {
    filters.push({ district: q.district });
  }

  // Finer place: the person's own sector/cell/village, or their shop's.
  const finer = {};
  for (const level of ["sector", "cell", "village"]) {
    if (q[level]) finer[level] = { equals: q[level], mode: "insensitive" };
  }
  if (Object.keys(finer).length) {
    filters.push({ OR: [finer, { shops: { some: finer } }] });
  }

  if (q.kind === "sellers") {
    filters.push({ shops: { some: {} } });
  } else if (q.kind === "specialists") {
    filters.push({ shops: { none: {} }, headline: { not: null } });
  } else if (q.kind === "hiring") {
    filters.push({ jobs: { some: { status: "OPEN" } } });
  }

  if (q.search) {
    const contains = { contains: q.search, mode: "insensitive" };
    filters.push({
      OR: [
        { name: contains },
        { headline: contains },
        { bio: contains },
        { skills: { has: q.search } },
        { shops: { some: { name: contains } } },
        { shops: { some: { description: contains } } },
      ],
    });
  }

  return filters.length ? { AND: [base, ...filters] } : base;
}

export const listPeople = asyncHandler(async (req, res) => {
  const q = {
    district: req.query.district ? String(req.query.district) : "",
    sector: req.query.sector ? String(req.query.sector).slice(0, 60) : "",
    cell: req.query.cell ? String(req.query.cell).slice(0, 60) : "",
    village: req.query.village ? String(req.query.village).slice(0, 60) : "",
    search: req.query.search ? String(req.query.search).trim().slice(0, 80) : "",
    kind: ["sellers", "specialists", "hiring"].includes(req.query.kind) ? req.query.kind : "",
  };
  const paging = paginate(req.query, { perPage: 24 });
  const where = publicPeopleWhere(q);

  const near = parseNear(req.query);
  if (near) {
    const userIds = await nearestIds(prisma, "User", near, 1500);
    const candidates = userIds.length
      ? await prisma.user.findMany({ where: { AND: [where, { id: { in: userIds } }] }, select: { id: true, lat: true, lng: true } })
      : [];
    const { rows: page, total } = await pageByDistance({
      candidates,
      near,
      coordsOf: coarseCoords,
      paging,
      loadFull: (pageIds) => prisma.user.findMany({ where: { id: { in: pageIds } }, select: personSelect }),
    });
    const connectedNear = await connectedSet(req.user?.id, page.map((person) => person.id));
    return res.status(200).json({
      success: true,
      people: serialize(page.map((person) => ({ ...shapePerson(person), distanceKm: person.distanceKm, connected: connectedNear.has(person.id) }))),
      pagination: paginationMeta(total, paging),
    });
  }

  const [people, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: personSelect,
      orderBy: [{ avatarUrl: { sort: "desc", nulls: "last" } }, { views: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      skip: paging.skip,
      take: paging.take,
    }),
    prisma.user.count({ where }),
  ]);

  const connectedIds = await connectedSet(req.user?.id, people.map((person) => person.id));

  return res.status(200).json({
    success: true,
    people: serialize(people.map((person) => ({ ...shapePerson(person), connected: connectedIds.has(person.id) }))),
    pagination: paginationMeta(total, paging),
  });
});

export const getPerson = asyncHandler(async (req, res) => {
  const person = await prisma.user.findFirst({
    where: { id: req.params.id, ...publicPeopleWhere() },
    select: personSelect,
  });

  if (!person) {
    throw httpError(404, "Profile not found");
  }

  if (req.user?.id !== person.id) {
    prisma.user
      .update({ where: { id: person.id }, data: { views: { increment: 1 } } })
      .catch(() => {});
  }

  const shop = person.shops[0];

  const [listings, jobs] = await Promise.all([
    shop
      ? prisma.listing.findMany({
          where: { shopId: shop.id, active: true },
          include: {
            images: { orderBy: { position: "asc" }, take: 1 },
            category: { select: { name: true, slug: true } },
            shop: { select: { name: true, slug: true, district: true, verified: true, owner: { select: { demo: true } } } },
          },
          orderBy: [{ type: "desc" }, { createdAt: "desc" }],
          take: 12,
        })
      : [],
    prisma.job.findMany({
      where: { employerId: person.id, status: "OPEN" },
      include: {
        category: { select: { id: true, name: true, slug: true, icon: true } },
        employer: { select: { id: true, name: true, district: true, demo: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const connectedIds = await connectedSet(req.user?.id, [person.id]);

  return res.status(200).json({
    success: true,
    person: serialize({ ...shapePerson(person), phone: shop?.phone || person.phone, whatsapp: shop?.whatsapp || null, connected: connectedIds.has(person.id) }),
    listings: serialize(listings),
    jobs: serialize(jobs),
  });
});

// A person's pin may be their home: distances use a point rounded to about
// 1 km, and the coordinates themselves are never returned.
function coarseCoords({ lat, lng }) {
  return lat == null || lng == null ? null : { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 };
}

// Which of these people the current user has pressed Connect on.
async function connectedSet(userId, sellerIds) {
  if (!userId || sellerIds.length === 0) return new Set();
  const rows = await prisma.connection.findMany({
    where: { buyerId: userId, channel: "CONNECT", sellerId: { in: sellerIds } },
    select: { sellerId: true },
  });
  return new Set(rows.map((row) => row.sellerId));
}

function shapePerson(user) {
  const shop = user.shops?.[0] || null;

  return {
    id: user.id,
    name: user.name,
    avatarUrl: user.avatarUrl,
    district: user.district,
    sector: user.sector || shop?.sector || null,
    cell: user.cell || shop?.cell || null,
    village: user.village || shop?.village || null,
    headline: user.headline || (shop ? shop.name : null),
    bio: user.bio,
    skills: user.skills || [],
    role: user.role,
    createdAt: user.createdAt,
    shop,
    openJobs: user._count?.jobs ?? 0,
    views: user.views ?? 0,
    connections: user._count?.connectionsAsSeller ?? 0,
    whatsapp: shop?.whatsapp || shop?.phone || user.phone || null,
    verified: Boolean(shop?.verified),
    demo: user.demo,
    kind: shop ? "seller" : "specialist",
  };
}
