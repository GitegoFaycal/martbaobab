import prisma from "../config/prisma.js";
import { ownUserFields } from "../constants/user-fields.js";
import { AUTH_COOKIE, verifyToken } from "./token.js";

export function readToken(req) {
  const header = req.headers.authorization;
  return req.cookies?.[AUTH_COOKIE] || (header?.startsWith("Bearer ") ? header.substring(7) : null);
}

// The account behind a token, or null when the token is invalid, expired, or
// was issued before the last password change. Database errors are thrown.
export async function userFromToken(token) {
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return null;
  }

  const found = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { ...ownUserFields, sessionVersion: true },
  });
  if (!found) return null;

  const { sessionVersion, ...user } = found;
  return sessionVersion === (payload.ver ?? 0) ? user : null;
}
