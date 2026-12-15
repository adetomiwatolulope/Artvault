"use server";

import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { registerUser, SignupError, PUBLIC_SIGNUP_ROLES } from "@/modules/artists/server";
import { createSession, deleteCurrentSession } from "@/lib/auth/session";
import { enqueueEmailVerificationCodeJob } from "@/lib/jobs/email-verification-job";
import { validateCsrfToken } from "@/lib/auth/csrf";

export type ActionState = { ok: boolean; message?: string };

const personNameActionSchema = z
  .string()
  .trim()
  .max(120)
  .refine((v) => /^[A-Za-z\s]+$/.test(v), { message: "Name must use only letters" })
  .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, { message: "Name must include at least 2 words" });

const galleryNameActionSchema = z
  .string()
  .trim()
  .max(120)
  .refine((v) => /^[A-Za-z\s]+$/.test(v), { message: "Name must use only letters" });

const passwordSchema = z
  .string()
  .min(8)
  .max(64)
  .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /[0-9]/.test(v) && /[#@>^]/.test(v), { message: "Password does not meet requirements" });

const signupActionSchema = z.object({
  email: z.string().email().max(320),
  password: passwordSchema,
  role: z.enum(PUBLIC_SIGNUP_ROLES),
  fullName: personNameActionSchema.optional(),
  galleryName: galleryNameActionSchema.optional(),
});

const idempotencyKeySchema = z.string().uuid();

function signupRequestHash(data: { email: string; password: string; role: string; fullName?: string; galleryName?: string }) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set");
  }
  const payload = JSON.stringify({
    email: data.email.toLowerCase().trim(),
    role: data.role,
    fullName: data.fullName ?? "",
    galleryName: data.galleryName ?? "",
    passwordHmac: crypto.createHmac("sha256", secret).update(data.password).digest("hex"),
  });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

function isUniqueConstraintError(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

export async function signupAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const csrf = String(formData.get("csrfToken") ?? "");
  if (!(await validateCsrfToken(csrf))) return { ok: false, message: "Invalid request. Please refresh and try again." };
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: String(formData.get("role") ?? ""),
    fullName: String(formData.get("fullName") ?? "").trim() || undefined,
    galleryName: String(formData.get("galleryName") ?? "").trim() || undefined,
  };
  const parsed = signupActionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the form fields and try again." };

  const key = String(formData.get("idempotencyKey") ?? "");
  const parsedKey = idempotencyKeySchema.safeParse(key);
  if (!parsedKey.success) return { ok: false, message: "Invalid signup request. Please refresh and try again." };

  const email = parsed.data.email.toLowerCase().trim();
  const requestHash = signupRequestHash(parsed.data);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  let idempotencyRecord = await prisma.signupIdempotencyRecord.findUnique({ where: { key: parsedKey.data } });
  if (idempotencyRecord) {
    if (idempotencyRecord.requestHash !== requestHash) {
      return { ok: false, message: "This signup request conflicts with a previous request. Please refresh and try again." };
    }
    if (idempotencyRecord.status === "COMPLETED" && idempotencyRecord.userId) {
      await createSession(idempotencyRecord.userId);
      redirect("/verify-email?sent=1");
    }
    if (idempotencyRecord.status === "FAILED" && idempotencyRecord.responseCode === "EMAIL_EXISTS") {
      return { ok: false, message: "An account with this email already exists." };
    }
    // Pending/in-progress: if account was actually created, recover.
    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      await prisma.signupIdempotencyRecord.update({
        where: { key: parsedKey.data },
        data: { status: "COMPLETED", userId: existingUser.id, responseCode: "CREATED", completedAt: new Date() },
      });
      await createSession(existingUser.id);
      redirect("/verify-email?sent=1");
    }
    return { ok: false, message: "Account creation is already in progress. Please try again." };
  }

  try {
    idempotencyRecord = await prisma.signupIdempotencyRecord.create({
      data: {
        key: parsedKey.data,
        email,
        requestHash,
        status: "PENDING",
        expiresAt,
      },
    });
  } catch (e) {
    if (!isUniqueConstraintError(e)) throw e;
    const raced = await prisma.signupIdempotencyRecord.findUnique({ where: { key: parsedKey.data } });
    if (!raced) return { ok: false, message: "Unable to create account right now." };
    if (raced.requestHash !== requestHash) {
      return { ok: false, message: "This signup request conflicts with a previous request. Please refresh and try again." };
    }
    if (raced.status === "COMPLETED" && raced.userId) {
      await createSession(raced.userId);
      redirect("/verify-email?sent=1");
    }
    if (raced.status === "FAILED" && raced.responseCode === "EMAIL_EXISTS") {
      return { ok: false, message: "An account with this email already exists." };
    }
    return { ok: false, message: "Account creation is already in progress. Please try again." };
  }

  let user: { id: string };
  try {
    user = await registerUser(parsed.data);
  } catch (e) {
    if (e instanceof SignupError) {
      if (e.code === "EMAIL_EXISTS") {
        await prisma.signupIdempotencyRecord.update({
          where: { key: parsedKey.data },
          data: { status: "FAILED", responseCode: "EMAIL_EXISTS", completedAt: new Date() },
        }).catch(() => undefined);
        return { ok: false, message: "An account with this email already exists." };
      }
      if (e.code === "ROLE_NOT_ALLOWED") {
        await prisma.signupIdempotencyRecord.delete({ where: { key: parsedKey.data } }).catch(() => undefined);
        return { ok: false, message: "This account type cannot be self-registered." };
      }
      await prisma.signupIdempotencyRecord.delete({ where: { key: parsedKey.data } }).catch(() => undefined);
      return { ok: false, message: "Please check the form fields and try again." };
    }
    await prisma.signupIdempotencyRecord.delete({ where: { key: parsedKey.data } }).catch(() => undefined);
    return { ok: false, message: "Unable to create account right now." };
  }

  await prisma.signupIdempotencyRecord.update({
    where: { key: parsedKey.data },
    data: { status: "COMPLETED", userId: user.id, responseCode: "CREATED", completedAt: new Date() },
  });

  enqueueEmailVerificationCodeJob({ userId: user.id, email });

  await createSession(user.id);
  redirect("/verify-email?sent=1");
}

const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(64),
});

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const csrf = String(formData.get("csrfToken") ?? "");
  if (!(await validateCsrfToken(csrf))) return { ok: false, message: "Invalid request. Please refresh and try again." };
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: "Enter a valid email and password." };

  const email = parsed.data.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });
  // Constant-time-ish behavior: always compare.
  const hash = user?.passwordHash ?? "";
  const ok = await bcrypt.compare(parsed.data.password, hash);
  if (!user || !ok) return { ok: false, message: "Invalid email or password." };

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction(formData: FormData) {
  const csrf = String(formData.get("csrfToken") ?? "");
  if (!(await validateCsrfToken(csrf))) return;
  await deleteCurrentSession();
  redirect("/login");
}
