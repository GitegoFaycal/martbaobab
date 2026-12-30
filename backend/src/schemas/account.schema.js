import { z } from "zod";
import { districtSchema, latSchema, lngSchema, passwordSchema, phoneSchema } from "./auth.schema.js";

export const updateProfileSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(100, "Name must not exceed 100 characters"),

    phone: phoneSchema,

    district: districtSchema,
    sector: z.string().trim().max(60).optional().or(z.literal("")),
    cell: z.string().trim().max(60).optional().or(z.literal("")),
    village: z.string().trim().max(60).optional().or(z.literal("")),
    lat: latSchema,
    lng: lngSchema,

    avatarUrl: z
      .string()
      .trim()
      .url("Avatar must be a valid URL")
      .max(500)
      .optional()
      .or(z.literal("")),

    headline: z.string().trim().max(80, "Keep the headline under 80 characters").optional().or(z.literal("")),

    bio: z.string().trim().max(600, "Keep the bio under 600 characters").optional().or(z.literal("")),

    skills: z
      .array(z.string().trim().min(1).max(30))
      .max(8, "Add at most 8 skills")
      .optional()
      .default([]),
  }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z
        .string()
        .min(1, "Current password is required"),

      newPassword: passwordSchema,

      confirmPassword: z
        .string()
        .min(1, "Confirm the new password"),
    })
    .refine(
      (data) =>
        data.newPassword === data.confirmPassword,
      {
        message: "The new passwords do not match",
        path: ["confirmPassword"],
      }
    )
    .refine(
      (data) =>
        data.currentPassword !== data.newPassword,
      {
        message:
          "The new password must be different from the current password",
        path: ["newPassword"],
      }
    ),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address"),
  }),
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      token: z.string().min(1, "Reset token is required"),
      password: passwordSchema,
      confirmPassword: z
        .string()
        .min(1, "Confirm the new password"),
    })
    .refine(
      (data) =>
        data.password === data.confirmPassword,
      {
        message: "The passwords do not match",
        path: ["confirmPassword"],
      }
    ),
});