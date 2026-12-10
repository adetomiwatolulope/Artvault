import "server-only";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { Prisma, UserRole, VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const PUBLIC_SIGNUP_ROLES = ["ARTIST", "GALLERY", "COLLECTOR"] as const;
export type PublicSignupRole = (typeof PUBLIC_SIGNUP_ROLES)[number];

const personNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .refine((v) => /^[A-Za-z\s]+$/.test(v), { message: "Name must use only letters" })
  .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, { message: "Name must include at least 2 words" });

const galleryNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .refine((v) => /^[A-Za-z\s]+$/.test(v), { message: "Name must use only letters" });

const passwordSchema = z
  .string()
  .min(8)
  .max(64)
  .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /[0-9]/.test(v) && /[#@>^]/.test(v), { message: "Password does not meet requirements" });

const signupSchema = z.object({
  email: z.string().email().max(320),
  password: passwordSchema,
  role: z.enum(PUBLIC_SIGNUP_ROLES),
  fullName: personNameSchema.optional(),
  galleryName: galleryNameSchema.optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;

export class SignupError extends Error {
  constructor(public code: "INVALID_INPUT" | "EMAIL_EXISTS" | "ROLE_NOT_ALLOWED") {
    super(code);
  }
}

function isUniqueConstraintError(e: unknown): e is Prisma.PrismaClientKnownRequestError {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

export async function registerUser(input: SignupInput) {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) throw new SignupError("INVALID_INPUT");
  const data = parsed.data;

  // Server-side role gate: never allow privileged self-assignment.
  if (!PUBLIC_SIGNUP_ROLES.includes(data.role)) throw new SignupError("ROLE_NOT_ALLOWED");
  if (data.role === "ARTIST" && !data.fullName) throw new SignupError("INVALID_INPUT");
  if (data.role === "GALLERY" && !data.galleryName) throw new SignupError("INVALID_INPUT");

  const email = data.email.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(data.password, 12);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: data.role as UserRole,
          verificationStatus: VerificationStatus.PENDING,
        },
        select: { id: true, email: true, role: true, verificationStatus: true },
      });

      if (data.role === "ARTIST") {
        await tx.artistProfile.create({ data: { userId: created.id, fullName: data.fullName! } });
      }
      if (data.role === "GALLERY") {
        await tx.galleryProfile.create({ data: { userId: created.id, name: data.galleryName! } });
      }
      // COLLECTOR has no profile model in PRD schema; identity is the User record.
      return created;
    });

    return user;
  } catch (e) {
    if (isUniqueConstraintError(e)) throw new SignupError("EMAIL_EXISTS");
    throw e;
  }
}

