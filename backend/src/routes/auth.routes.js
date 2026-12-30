import { Router } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import {
  getCurrentUser,
  login,
  logout,
  register,
} from "../controllers/auth.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import {
  loginSchema,
  registerSchema,
} from "../schemas/auth.schema.js";

const router = Router();

const limiter = (limit, keyGenerator) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    ...(keyGenerator ? { keyGenerator } : {}),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many attempts. Please try again in a few minutes." },
  });

// Phones on one mobile network often share an address, so guesses are counted
// per account and address, with a wider ceiling per address. /me is not
// limited: every page load calls it.
const perAddress = limiter(200);
const perAccount = limiter(10, (req) => `${ipKeyGenerator(req.ip)}|${req.validated.body.email}`);

router.post("/register", limiter(30), validate(registerSchema), register);
router.post("/login", perAddress, validate(loginSchema), perAccount, login);
router.post("/logout", logout);
router.get("/me", authenticate, getCurrentUser);

export default router;