import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { PaymentStatus, SubscriptionTier } from "@prisma/client";
import { getBillingConfig, type BillingConfig } from "@/modules/billing/config";

export type BillingSubscriptionView = {
  id: string;
  tier: SubscriptionTier;
  startedAt: Date;
  endsAt: Date | null;
};

export type BillingPaymentView = {
  id: string;
  amountKobo: number;
  paymentRef: string;
  status: PaymentStatus;
  createdAt: Date;
};

export type BillingData = {
  subscription: BillingSubscriptionView;
  payments: BillingPaymentView[];
  config: BillingConfig;
};

const BILLING_ROLES = new Set(["ARTIST", "GALLERY", "COLLECTOR"]);

/**
 * Idempotently returns the user's subscription, initializing a FREE tier
 * subscription when none exists. The unique `userId` constraint prevents
 * duplicate records under concurrent access.
 */
export async function getOrCreateSubscription(userId: string): Promise<BillingSubscriptionView> {
  return prisma.subscription.upsert({
    where: { userId },
    create: { userId, tier: "FREE" },
    update: {},
    select: { id: true, tier: true, startedAt: true, endsAt: true },
  });
}

export async function getBillingData(user: AuthenticatedUser): Promise<BillingData | { denied: true; reason: string }> {
  if (!BILLING_ROLES.has(user.role)) {
    return { denied: true, reason: "Plans and billing are not available for this account role." };
  }

  const [subscription, payments, config] = await Promise.all([
    getOrCreateSubscription(user.id),
    prisma.payment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, amountKobo: true, paymentRef: true, status: true, createdAt: true },
    }),
    getBillingConfig(),
  ]);

  return { subscription, payments, config };
}
