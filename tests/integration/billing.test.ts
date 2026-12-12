import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";

const mockPrisma = {
  subscription: { upsert: vi.fn() },
  payment: { findMany: vi.fn() },
};

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

const { getBillingData } = await import("@/modules/billing/services/billing");

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "user-1",
    email: "artist@example.com",
    role: "ARTIST",
    verificationStatus: "PASSED",
    emailVerifiedAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.PRO_SUBSCRIPTION_PRICE_KOBO;
  delete process.env.TRANSFER_FEE_KOBO;
  delete process.env.BILLING_ENABLED;
  mockPrisma.subscription.upsert.mockResolvedValue({
    id: "sub-1",
    tier: "FREE",
    startedAt: new Date("2026-01-01T00:00:00Z"),
    endsAt: null,
  });
  mockPrisma.payment.findMany.mockResolvedValue([]);
});

describe("getBillingData", () => {
  it("returns the user's subscription, payments, and unconfigured pricing", async () => {
    const data = await getBillingData(makeUser());
    if ("denied" in data) throw new Error("expected data");

    expect(data.subscription.tier).toBe("FREE");
    expect(data.payments).toEqual([]);
    expect(data.config.proPriceKobo).toBeNull();
    expect(data.config.transferFeeKobo).toBeNull();
  });

  it("initializes a FREE subscription idempotently via upsert", async () => {
    await getBillingData(makeUser());
    expect(mockPrisma.subscription.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        create: { userId: "user-1", tier: "FREE" },
        update: {},
      })
    );
  });

  it("denies reviewer and super admin roles", async () => {
    for (const role of ["PLATFORM_REVIEWER", "SUPER_ADMIN"] as const) {
      const result = await getBillingData(makeUser({ role }));
      expect(result).toHaveProperty("denied", true);
    }
  });

  it("loads payments for the authenticated user only", async () => {
    mockPrisma.payment.findMany.mockResolvedValue([
      { id: "pay-1", amountKobo: 500000, paymentRef: "ref-1", status: "PAID", createdAt: new Date("2026-02-01T00:00:00Z") },
    ]);
    const data = await getBillingData(makeUser());
    if ("denied" in data) throw new Error("expected data");

    expect(data.payments).toHaveLength(1);
    expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" } })
    );
  });
});
