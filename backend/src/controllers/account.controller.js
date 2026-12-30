import bcrypt from "bcryptjs";
import {
  createHash,
  randomBytes,
} from "node:crypto";
import prisma from "../config/prisma.js";
import { emailIsConfigured, sendPasswordResetEmail } from "../services/email.service.js";
import { normalizePhone } from "../constants/rwanda.js";
import asyncHandler from "../utils/asyncHandler.js";
import { ownUserFields } from "../constants/user-fields.js";
import { httpError } from "../utils/helpers.js";
import { coordsFor } from "../utils/shop-data.js";
import { clearAuthenticationCookie, generateToken, setAuthenticationCookie } from "../utils/token.js";

// CLIENT_URL may list several addresses; links use the first one.
function webAddress() {
  const [first] = (process.env.FRONTEND_URL || process.env.CLIENT_URL || "").split(",");
  const fallback = process.env.NODE_ENV === "production" ? "https://martbaobab-frontend.vercel.app" : "http://localhost:5173";
  return (first.trim() || fallback).replace(/\/$/, "");
}

function hashResetToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export const updateProfile = asyncHandler(
  async (req, res) => {
    const { name, phone, district, sector, cell, village, lat, lng, avatarUrl, headline, bio, skills } = req.validated.body;
    const centre = coordsFor({ lat, lng, district, sector, cell });
    const normalizedPhone = normalizePhone(phone);

    if (normalizedPhone) {
      const phoneOwner =
        await prisma.user.findFirst({
          where: {
            phone: normalizedPhone,
            NOT: {
              id: req.user.id,
            },
          },
        });

      if (phoneOwner) {
        return res.status(409).json({
          success: false,
          message:
            "This telephone number is already connected to another account",
        });
      }
    }

    const user = await prisma.user.update({
      where: {
        id: req.user.id,
      },
      data: {
        name,
        phone: normalizedPhone,
        district,
        sector: sector || null,
        cell: cell || null,
        village: village || null,
        lat: centre.lat,
        lng: centre.lng,
        avatarUrl: avatarUrl || null,
        headline: headline || null,
        bio: bio || null,
        skills: [...new Set((skills || []).map((skill) => skill.trim()).filter(Boolean))],
      },
      select: ownUserFields,
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  }
);

export const changePassword = asyncHandler(
  async (req, res) => {
    const {
      currentPassword,
      newPassword,
    } = req.validated.body;

    const user = await prisma.user.findUnique({
      where: {
        id: req.user.id,
      },
    });

    const currentPasswordMatches =
      await bcrypt.compare(
        currentPassword,
        user.passwordHash
      );

    if (!currentPasswordMatches) {
      return res.status(400).json({
        success: false,
        message: "The current password is incorrect",
      });
    }

    const passwordHash = await bcrypt.hash(
      newPassword,
      12
    );

    const updated = await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    // Every other device is logged out; this one gets a fresh session.
    setAuthenticationCookie(res, generateToken(updated));

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  }
);

export const forgotPassword = asyncHandler(
  async (req, res) => {
    const { email } = req.validated.body;

    const genericResponse = {
      success: true,
      message:
        "If an account exists for that email address, password-reset instructions have been prepared.",
    };

    // Checked before the lookup so the answer is the same for every address.
    if (!emailIsConfigured()) {
      throw httpError(503, "Password reset by email is not available right now. Please try again later.");
    }

    const user = await prisma.user.findUnique({
      where: {
        email,
      },
    });

    if (!user || !user.active) {
      return res.status(200).json(
        genericResponse
      );
    }

    const resetToken = randomBytes(32).toString(
      "hex"
    );

    const resetTokenHash =
      hashResetToken(resetToken);

    const resetTokenExpiresAt = new Date(
      Date.now() + 30 * 60 * 1000
    );

    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        resetTokenHash,
        resetTokenExpiresAt,
      },
    });

    const frontendUrl = webAddress();

    const resetUrl =
      `${frontendUrl}/reset-password?token=` +
      encodeURIComponent(resetToken);

    try {
      await sendPasswordResetEmail({
        recipientEmail: user.email,
        recipientName: user.name,
        resetUrl,
      });
    } catch (emailError) {
      console.error(
        "Password-reset email failed:",
        emailError
      );

      await prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        },
      });
    }

    return res.status(200).json(
      genericResponse
    );
  }
);

export const resetPassword = asyncHandler(
  async (req, res) => {
    const { token, password } =
      req.validated.body;

    const resetTokenHash =
      hashResetToken(token);

    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash,
        resetTokenExpiresAt: {
          gt: new Date(),
        },
        active: true,
      },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message:
          "The password-reset link is invalid or has expired",
      });
    }

    const passwordHash = await bcrypt.hash(
      password,
      12
    );

    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    clearAuthenticationCookie(res);

    return res.status(200).json({
      success: true,
      message:
        "Password reset successfully. You can now log in.",
    });
  }
);