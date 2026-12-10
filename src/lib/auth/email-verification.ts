import "server-only";

import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const CODE_TTL_MINUTES = 30;

function hashCode(code: string) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

function normalizeCode(code: string) {
  return code.trim().toUpperCase();
}

export function generateVerificationCode() {
  // Uses crypto.randomBytes(32) as required; derives a human-enterable code.
  return crypto.randomBytes(32).toString("hex").slice(0, 8).toUpperCase();
}

export async function createEmailVerificationCode(userId: string) {
  const code = generateVerificationCode();
  const tokenHash = hashCode(code);
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

  // Invalidate previous unused codes for this user.
  await prisma.emailVerificationToken.updateMany({
    where: { userId, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  await prisma.emailVerificationToken.create({
    data: { userId, tokenHash, expiresAt },
  });

  return { code, expiresAt };
}

export async function consumeEmailVerificationCode(userId: string, code: string) {
  const tokenHash = hashCode(normalizeCode(code));
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const record = await tx.emailVerificationToken.findFirst({
      where: { userId, tokenHash },
      select: { id: true, userId: true, expiresAt: true, consumedAt: true },
      orderBy: { createdAt: "desc" },
    });

    if (!record) return { ok: false as const, reason: "invalid" as const };
    if (record.consumedAt) return { ok: false as const, reason: "used" as const };
    if (record.expiresAt <= now) return { ok: false as const, reason: "expired" as const };

    await tx.emailVerificationToken.update({
      where: { id: record.id },
      data: { consumedAt: now },
    });

    await tx.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: now },
    });

    // Consume any other outstanding codes for this user.
    await tx.emailVerificationToken.updateMany({
      where: { userId: record.userId, consumedAt: null },
      data: { consumedAt: now },
    });

    return { ok: true as const };
  });
}
