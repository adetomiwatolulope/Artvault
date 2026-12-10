"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { consumeEmailVerificationCode } from "@/lib/auth/email-verification";
import { enqueueEmailVerificationCodeJob } from "@/lib/jobs/email-verification-job";
import { prisma } from "@/lib/prisma";
import { validateCsrfToken } from "@/lib/auth/csrf";

export type VerifyEmailActionState = { ok: boolean; message?: string };

const codeSchema = z.object({
  code: z.string().trim().min(1, "Verification code is required").max(64),
});

export async function verifyEmailCodeAction(_: VerifyEmailActionState, formData: FormData): Promise<VerifyEmailActionState> {
  const csrf = String(formData.get("csrfToken") ?? "");
  if (!(await validateCsrfToken(csrf))) return { ok: false, message: "Invalid request. Please refresh and try again." };
  const user = await getServerAuthUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  if (user.emailVerifiedAt) return { ok: true, message: "Email already verified." };

  const parsed = codeSchema.safeParse({ code: String(formData.get("code") ?? "") });
  if (!parsed.success) return { ok: false, message: "Enter the verification code from your email." };

  const result = await consumeEmailVerificationCode(user.id, parsed.data.code);
  if (result.ok) redirect("/dashboard");
  if (result.reason === "expired") return { ok: false, message: "This verification code has expired. Request a new one." };
  if (result.reason === "used") return { ok: false, message: "This verification code was already used. Request a new one." };
  return { ok: false, message: "Invalid verification code." };
}

export async function resendVerificationCodeAction(_: VerifyEmailActionState, formData: FormData): Promise<VerifyEmailActionState> {
  const csrf = String(formData.get("csrfToken") ?? "");
  if (!(await validateCsrfToken(csrf))) return { ok: false, message: "Invalid request. Please refresh and try again." };
  const user = await getServerAuthUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  if (user.emailVerifiedAt) return { ok: true, message: "Email already verified." };

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, emailVerifiedAt: true } });
  if (!dbUser) return { ok: false, message: "Please sign in again." };
  if (dbUser.emailVerifiedAt) return { ok: true, message: "Email already verified." };

  enqueueEmailVerificationCodeJob({ userId: user.id, email: dbUser.email });
  return { ok: true, message: "A new verification code is being sent." };
}
