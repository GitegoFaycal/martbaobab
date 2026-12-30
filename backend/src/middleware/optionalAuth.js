import { readToken, userFromToken } from "../utils/session.js";

// Attaches req.user when a valid session exists, but never blocks the request.
export default async function optionalAuth(req, res, next) {
  try {
    const token = readToken(req);
    const user = token ? await userFromToken(token) : null;
    if (user?.active) req.user = user;
  } catch (error) {
    console.error("Optional session check failed:", error.message);
  }

  return next();
}
