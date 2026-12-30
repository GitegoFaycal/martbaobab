import prisma from "../config/prisma.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  httpError,
  paginate,
  paginationMeta,
  serialize,
  slugify,
  uniqueSlug,
  placeWhere,
} from "../utils/helpers.js";
import { nearestIds, pageByDistance, parseNear } from "../services/geo.service.js";

const listingInclude = {
  _count: { select: { connections: true } },
  images: { orderBy: { position: "asc" } },
  category: { select: { id: true, name: true, slug: true, kind: true } },
  shop: {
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
      phone: true,
      whatsapp: true,
      verified: true,
      logoUrl: true,
      ownerId: true,
      owner: { select: { active: true, demo: true } },
    },
  },
};

function sortFor(sort) {
  switch (sort) {
    case "price_asc":
      return { price: "asc" };
    case "price_desc":
      return { price: "desc" };
    case "popular":
      return { views: "desc" };
    default:
      return { createdAt: "desc" };
  }
}

const listInclude = {
  _count: { select: { connections: true } },
  images: { orderBy: { position: "asc" }, take: 1 },
  category: { select: { name: true, slug: true } },
  shop: {
    select: {
      name: true,
      slug: true,
      district: true,
      sector: true,
      cell: true,
      village: true,
      lat: true,
      lng: true,
      verified: true,
      owner: { select: { demo: true } },
    },
  },
};

export const listListings = asyncHandler(async (req, res) => {
  const q = req.validated.query;
  const paging = paginate(q);

  const contains = { contains: q.search, mode: "insensitive" };
  const where = {
    AND: [
      { active: true, shop: { owner: { active: true } } },
      placeFilter(q),
      ...(q.condition ? [{ condition: q.condition }] : []),
      ...(q.type ? [{ type: q.type }] : []),
      ...(q.category ? [{ category: { slug: q.category } }] : []),
      ...(q.shop ? [{ shop: { slug: q.shop } }] : []),
      ...(q.minPrice != null ? [{ price: { gte: q.minPrice } }] : []),
      ...(q.maxPrice != null ? [{ price: { lte: q.maxPrice } }] : []),
      ...(q.search ? [{ OR: [{ name: contains }, { description: contains }, { shop: { name: contains } }] }] : []),
    ],
  };

  const near = parseNear(q);
  if (near) {
    // Nearest first: bounding box on the shop in SQL, exact distance after.
    const shopIds = await nearestIds(prisma, "Shop", near, 600);
    const nearWhere = { AND: [...where.AND, { shopId: { in: shopIds } }] };
    const candidates = shopIds.length ? await prisma.listing.findMany({ where: nearWhere, select: { id: true, shop: { select: { lat: true, lng: true } } }, take: 3000 }) : [];
    const { rows, total } = await pageByDistance({
      candidates,
      near,
      coordsOf: (row) => row.shop,
      paging,
      loadFull: (pageIds) => prisma.listing.findMany({ where: { id: { in: pageIds } }, include: listInclude }),
    });
    return res.status(200).json({ success: true, listings: serialize(rows), pagination: paginationMeta(total, paging) });
  }

  const [listings, total] = await Promise.all([
    prisma.listing.findMany({
      where,
      include: listInclude,
      orderBy: [sortFor(q.sort), { id: "asc" }],
      skip: paging.skip,
      take: paging.take,
    }),
    prisma.listing.count({ where }),
  ]);

  return res.status(200).json({
    success: true,
    listings: serialize(listings),
    pagination: paginationMeta(total, paging),
  });
});

export const getListing = asyncHandler(async (req, res) => {
  const listing = await prisma.listing.findUnique({
    where: { slug: req.params.slug },
    include: listingInclude,
  });

  if (!listing || !listing.active || !listing.shop.owner.active) {
    throw httpError(404, "Listing not found");
  }

  prisma.listing
    .update({ where: { id: listing.id }, data: { views: { increment: 1 } } })
    .catch(() => {});

  const related = await prisma.listing.findMany({
    where: {
      id: { not: listing.id },
      active: true,
      shop: { owner: { active: true } },
      OR: [{ categoryId: listing.categoryId }, { shopId: listing.shopId }],
    },
    include: {
      images: { orderBy: { position: "asc" }, take: 1 },
      shop: { select: { name: true, slug: true, district: true, sector: true, cell: true, village: true, owner: { select: { demo: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  const sellerConnections = await prisma.connection.count({
    where: { sellerId: listing.shop.ownerId },
  });

  return res.status(200).json({
    success: true,
    listing: serialize({ ...listing, sellerConnections }),
    related: serialize(related),
  });
});

function finerPlace(q) {
  return Boolean(q.sector || q.cell || q.village);
}

// District alone: listing's own district or its shop's. Sector/cell/village:
// always the shop's place (listings do not carry those levels).
function placeFilter(q) {
  if (finerPlace(q)) {
    const shopWhere = placeWhere(q);
    return { shop: { ...shopWhere, ...(q.district ? { district: q.district } : {}) } };
  }
  if (!q.district) return {};
  return {
    OR: [
      { district: q.district },
      { district: null, shop: { district: q.district } },
    ],
  };
}

async function requireMyShop(userId) {
  const shop = await prisma.shop.findFirst({ where: { ownerId: userId } });

  if (!shop) {
    throw httpError(400, "Create your shop before adding listings");
  }

  return shop;
}

// Sellers always work on their own shop. Admins may pass ?shopId= to manage
// any shop on behalf of its owner.
async function resolveShop(req) {
  const shopId = req.query?.shopId;

  if (req.user.role === "ADMIN" && shopId) {
    const shop = await prisma.shop.findUnique({ where: { id: String(shopId) } });
    if (!shop) throw httpError(404, "Shop not found");
    return shop;
  }

  return requireMyShop(req.user.id);
}

async function findEditableListing(req) {
  const existing = await prisma.listing.findUnique({
    where: { id: req.params.id },
    include: { shop: true },
  });

  if (!existing || (req.user.role !== "ADMIN" && existing.shop.ownerId !== req.user.id)) {
    throw httpError(404, "Listing not found");
  }

  return existing;
}

// The category decides whether a listing is a service.
async function listingType(body) {
  const category = await prisma.category.findUnique({ where: { id: body.categoryId } });
  if (!category || category.kind === "JOBS") throw httpError(400, "Choose a goods or services category");
  return category.kind === "SERVICES" ? "SERVICE" : body.type;
}

function listingData(body, shop) {
  return {
    name: body.name,
    description: body.description || null,
    type: body.type,
    condition: body.condition,
    price: body.price,
    originalPrice: body.condition === "USED" ? body.originalPrice ?? null : null,
    unit: body.unit || null,
    negotiable: body.negotiable,
    stock: body.stock ?? null,
    district: body.district || shop.district || null,
    categoryId: body.categoryId,
    active: body.active,
  };
}

export const listMyListings = asyncHandler(async (req, res) => {
  const shop = await resolveShop(req);

  const listings = await prisma.listing.findMany({
    where: { shopId: shop.id },
    include: {
      _count: { select: { connections: true } },
      // All photos: the edit form saves back exactly what it receives.
      images: { orderBy: { position: "asc" } },
      category: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return res.status(200).json({ success: true, listings: serialize(listings) });
});

export const createListing = asyncHandler(async (req, res) => {
  const shop = await resolveShop(req);
  const body = req.validated.body;

  const type = await listingType(body);

  const baseSlug = slugify(body.name);
  const taken = await prisma.listing.findUnique({ where: { slug: baseSlug } });

  const listing = await prisma.listing.create({
    data: {
      ...listingData(body, shop),
      type,
      slug: taken ? uniqueSlug(body.name) : baseSlug,
      shopId: shop.id,
      images: {
        create: body.imageUrls.map((url, position) => ({
          url,
          position,
          alt: body.name,
        })),
      },
    },
    include: listingInclude,
  });

  return res.status(201).json({
    success: true,
    message: "Listing published",
    listing: serialize(listing),
  });
});

export const updateListing = asyncHandler(async (req, res) => {
  const body = req.validated.body;
  const existing = await findEditableListing(req);
  const shop = existing.shop;
  const type = await listingType(body);

  const listing = await prisma.listing.update({
    where: { id: existing.id },
    data: {
      ...listingData(body, shop),
      type,
      images: {
        deleteMany: {},
        create: body.imageUrls.map((url, position) => ({
          url,
          position,
          alt: body.name,
        })),
      },
    },
    include: listingInclude,
  });

  return res.status(200).json({
    success: true,
    message: "Listing updated",
    listing: serialize(listing),
  });
});

export const deleteListing = asyncHandler(async (req, res) => {
  const existing = await findEditableListing(req);

  await prisma.orderItem.deleteMany({ where: { listingId: existing.id } });
  await prisma.listing.delete({ where: { id: existing.id } });

  return res.status(200).json({ success: true, message: "Listing deleted" });
});
