import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { getRequestIpAddress } from "@/lib/security/request-ip";
import { identityVerificationProvider } from "@/modules/verification/providers/identity-provider";

export class IdentityVerificationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "IdentityVerificationError";
    this.code = code;
  }
}

export type IdentityVerificationResult = {
  status: "PENDING" | "PASSED" | "FAILED";
  simulation: boolean;
};

/**
 * Runs the configured identity verification provider and records the resulting
 * status gate. Only artists need this gate for Phase 1 registration (PR-ART-001),
 * and the decision is never inferred from client input.
 */
export async function beginIdentityVerification(user: AuthenticatedUser): Promise<IdentityVerificationResult> {
  if (user.role !== "ARTIST") {
    throw new IdentityVerificationError("FORBIDDEN", "Identity verification is available to artist accounts only.");
  }

  if (user.verificationStatus === "PASSED") {
    return { status: "PASSED", simulation: identityVerificationProvider.simulation };
  }

  let outcome;
  try {
    outcome = await identityVerificationProvider.verify({ userId: user.id, email: user.email });
  } catch {
    throw new IdentityVerificationError("PROVIDER_UNAVAILABLE", "The identity verification provider is temporarily unavailable. Please try again.");
  }

  const ipAddress = await getRequestIpAddress();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { verificationStatus: outcome.status },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id,
        action: outcome.status === "PASSED" ? "IDENTITY_VERIFICATION_PASSED" : "IDENTITY_VERIFICATION_FAILED",
        targetId: user.id,
        ipAddress,
      },
    }),
  ]);

  return { status: outcome.status, simulation: identityVerificationProvider.simulation };
}
