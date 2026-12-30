import prisma from "../config/prisma.js";
import { normalizePhone } from "../constants/rwanda.js";
import { placeCentre } from "../services/geo.service.js";
import { httpError, slugify, uniqueSlug } from "./helpers.js";

// The pinned spot if given, otherwise the centre of the place.
export function coordsFor({ lat, lng, district, sector, cell }) {
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  return placeCentre({ district, sector, cell }) || { lat: null, lng: null };
}

export function shopData(body) {
  return {
    name: body.name,
    description: body.description || null,
    // These two are left as they are when the form did not send them.
    industry: body.industry === undefined ? undefined : body.industry || null,
    dealerTypes: body.dealerTypes && [...new Set(body.dealerTypes)],
    phone: normalizePhone(body.phone),
    whatsapp: normalizePhone(body.whatsapp),
    district: body.district,
    city: body.district,
    sector: body.sector || null,
    cell: body.cell || null,
    village: body.village || null,
    ...coordsFor(body),
    address: body.address || null,
    logoUrl: body.logoUrl || null,
    coverUrl: body.coverUrl || null,
  };
}

// Runs `write` only if the person owns no shop. Locking their row makes
// simultaneous requests wait, so a double tap cannot create two shops.
export function withShopSlot(ownerId, write) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${ownerId} FOR UPDATE`;
    const existing = await tx.shop.findFirst({ where: { ownerId }, select: { name: true } });
    if (existing) throw httpError(409, `This account already owns "${existing.name}". Edit that shop instead.`);
    return write(tx);
  }, { maxWait: 10_000, timeout: 15_000 });
}

export async function createShopFor(ownerId, body, { select, ...extra }) {
  return withShopSlot(ownerId, async (tx) => {
    const baseSlug = slugify(body.name);
    const taken = await tx.shop.findUnique({ where: { slug: baseSlug }, select: { id: true } });
    return tx.shop.create({
      data: { ...shopData(body), slug: taken || !baseSlug ? uniqueSlug(body.name) : baseSlug, ownerId, ...extra },
      select,
    });
  });
}
