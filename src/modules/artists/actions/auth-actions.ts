"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerUser, SignupError, PUBLIC_SIGNUP_ROLES } from "@/modules/artists/server";
import { createSession, deleteCurrentSession } from "@/lib/auth/session";

export type ActionState = { ok: boolean; message?: string };

const signupActionSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(8).max(128),
  role: z.enum(PUBLIC_SIGNUP_ROLES),
  fullName: z.string().trim().max(120).optional(),
  galleryName: z.string().trim().max(120).optional(),
});

export async function signupAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: String(formData.get("role") ?? ""),
    fullName: String(formData.get("fullName") ?? "").trim() || undefined,
    galleryName: String(formData.get("galleryName") ?? "").trim() || undefined,
  };
  const parsed = signupActionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please check the form fields and try again." };

  let user: { id: string };
  try {
    user = await registerUser(parsed.data);
  } catch (e) {
    if (e instanceof SignupError) {
      if (e.code === "EMAIL_EXISTS") return { ok: false, message: "An account with this email already exists." };
      if (e.code === "ROLE_NOT_ALLOWED") return { ok: false, message: "This account type cannot be self-registered." };
      return { ok: false, message: "Please check the form fields and try again." };
    }
    return { ok: false, message: "Unable to create account right now." };
  }

  await createSession(user.id);
  redirect("/onboarding");
}

const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(128),
});

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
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
  const hash = user?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinval";
  const ok = await bcrypt.compare(parsed.data.password, hash);
  if (!user || !ok) return { ok: false, message: "Invalid email or password." };

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction() {
  await deleteCurrentSession();
  redirect("/login");
}
