import { readToken, userFromToken } from "../utils/session.js";

export default async function authenticate(req, res, next) {
  try {
    const token = readToken(req);

    if (!token) {
      return res.status(401).json({ success: false, message: "Authentication is required" });
    }

    const user = await userFromToken(token);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "The authentication session is invalid or has expired",
      });
    }

    if (!user.active) {
      return res.status(403).json({ success: false, message: "This account has been disabled" });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
