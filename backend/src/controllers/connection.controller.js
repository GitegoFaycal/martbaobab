import prisma from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import { httpError, serialize } from "../utils/helpers.js";

const CHANNELS = new Set(["WHATSAPP", "CALL", "CONNECT"]);
const DEDUPE_MINUTES = 60;

function visitorKeyFrom(req) {
  const key = req.get("x-loco-visitor");
  return typeof key === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(key) ? key : null;
}

// POST /api/connections  { listingId?, personId?, channel }
// Records that a buyer reached out to a seller. Repeated taps by the same
// person on the same listing within an hour count once.
export const recordConnection = asyncHandler(async (req, res) => {
  const { listingId, personId } = req.body || {};
  const channel = CHANNELS.has(req.body?.channel) ? req.body.channel : "WHATSAPP";
  const visitorKey = visitorKeyFrom(req);
  const buyerId = req.user?.id || null;

  let sellerId = null;
  let source = "PROFILE";
  let listing = null;

  if (listingId) {
    listing = await prisma.listing.findUnique({
      where: { id: String(listingId) },
      select: { id: true, shop: { select: { ownerId: true, owner: { select: { active: true } } } } },
    });

    if (!listing?.shop.owner.active) {
      throw httpError(404, "Listing not found");
    }

    sellerId = listing.shop.ownerId;
    source = "LISTING";
  } else if (personId) {
    const person = await prisma.user.findUnique({
      where: { id: String(personId) },
      select: { id: true, active: true },
    });

    if (!person || !person.active) {
      throw httpError(404, "Profile not found");
    }

    sellerId = person.id;
  } else {
    throw httpError(400, "listingId or personId is required");
  }

  if (buyerId && buyerId === sellerId) {
    return res.status(200).json({ success: true, counted: false, reason: "self" });
  }

  if (channel === "CONNECT" && !buyerId) {
    throw httpError(401, "Log in to connect");
  }

  if (!buyerId && !visitorKey) {
    return res.status(200).json({ success: true, counted: false, reason: "anonymous" });
  }

  // In-app connections are permanent: one per pair of people.
  const since = channel === "CONNECT" ? new Date(0) : new Date(Date.now() - DEDUPE_MINUTES * 60 * 1000);

  const recent = await prisma.connection.findFirst({
    where: {
      sellerId,
      ...(channel === "CONNECT" ? { channel: "CONNECT" } : { listingId: listing ? listing.id : null }),
      createdAt: { gte: since },
      ...(buyerId ? { buyerId } : { visitorKey }),
    },
    select: { id: true },
  });

  if (recent) {
    return res.status(200).json({ success: true, counted: false, reason: "duplicate" });
  }

  await prisma.connection.create({
    data: {
      channel,
      source,
      listingId: listing ? listing.id : null,
      sellerId,
      buyerId,
      visitorKey: buyerId ? null : visitorKey,
    },
  });

  return res.status(201).json({ success: true, counted: true });
});

const contactSelect = {
  id: true,
  name: true,
  avatarUrl: true,
  district: true,
  headline: true,
  phone: true,
  shops: { select: { phone: true, whatsapp: true }, take: 1 },
};

// A number is passed on only when the person already shows it publicly, as a
// dealer or with a public profile; other people's numbers stay private.
function shapeContact(person) {
  if (!person) return person;
  const { phone, shops, ...rest } = person;
  const [shop] = shops;
  return { ...rest, whatsapp: shop || rest.headline ? shop?.whatsapp || shop?.phone || phone || null : null };
}
const shapeConnection = (row) => ({ ...row, seller: shapeContact(row.seller), buyer: shapeContact(row.buyer) });

const connectionInclude = {
  listing: {
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      images: { orderBy: { position: "asc" }, take: 1 },
    },
  },
  seller: { select: contactSelect },
  buyer: { select: contactSelect },
};

// GET /api/connections/mine
export const listMyConnections = asyncHandler(async (req, res) => {
  const [asSeller, asBuyer, sellerCount, buyerCount] = await Promise.all([
    prisma.connection.findMany({
      where: { sellerId: req.user.id },
      include: connectionInclude,
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.connection.findMany({
      where: { buyerId: req.user.id },
      include: connectionInclude,
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.connection.count({ where: { sellerId: req.user.id } }),
    prisma.connection.count({ where: { buyerId: req.user.id } }),
  ]);

  return res.status(200).json({
    success: true,
    asSeller: serialize(asSeller.map(shapeConnection)),
    asBuyer: serialize(asBuyer.map(shapeConnection)),
    totals: { asSeller: sellerCount, asBuyer: buyerCount },
  });
});

// GET /api/stats  (public counters for the homepage)
let statsCache = { at: 0, value: null };

export const publicStats = asyncHandler(async (req, res) => {
  if (statsCache.value && Date.now() - statsCache.at < 60_000) {
    res.set("Cache-Control", "public, max-age=60");
    return res.status(200).json(statsCache.value);
  }
  const originalJson = res.json.bind(res);
  res.json = (body) => { if (res.statusCode === 200) statsCache = { at: Date.now(), value: body }; return originalJson(body); };

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [connections, connectionsToday, people, shops, listings, jobs] = await Promise.all([
    prisma.connection.count(),
    prisma.connection.count({ where: { createdAt: { gte: dayAgo } } }),
    prisma.user.count({ where: { active: true, OR: [{ shops: { some: {} } }, { headline: { not: null } }] } }),
    prisma.shop.count(),
    prisma.listing.count({ where: { active: true } }),
    prisma.job.count({ where: { status: "OPEN" } }),
  ]);

  res.set("Cache-Control", "public, max-age=60");

  return res.status(200).json({
    success: true,
    stats: { connections, connectionsToday, people, shops, listings, jobs },
  });
});
