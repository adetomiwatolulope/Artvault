import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";

const ARTWORK_ID = "11111111-1111-4111-8111-111111111111";
const FLAG_ID = "22222222-2222-4222-8222-222222222222";

const mockTx = {
  artwork: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
};

const mockPrisma = {
  artwork: {
    findMany: vi.fn(),
    count: vi.fn(),
    findUnique: vi.fn(),
  },
  auditLog: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  duplicateFlag: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
};

const mockNotifyVerification = vi.fn();

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/storage/signed-url", () => ({
  createSignedFileUrl: vi.fn(() => "signed://test-url"),
}));
vi.mock("@/modules/notifications/services/verification", () => ({
  notifyArtworkVerification: (...args: unknown[]) => mockNotifyVerification(...args),
}));
vi.mock("@/lib/security/request-ip", () => ({
  getRequestIpAddress: vi.fn(async () => "127.0.0.1"),
}));

const { ReviewError, getReviewQueue, approveArtwork, resolveDuplicateFlag } = await import(
  "@/modules/verification/services/review"
);

function makeReviewer(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "reviewer-1",
    email: "reviewer@artvault.local",
    role: "PLATFORM_REVIEWER",
    verificationStatus: "PENDING",
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeArtist(): AuthenticatedUser {
  return {
    id: "artist-user-1",
    email: "artist@artvault.local",
    role: "ARTIST",
    verificationStatus: "PASSED",
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

describe("verification review domain", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNotifyVerification.mockResolvedValue(undefined);
    mockPrisma.auditLog.create.mockResolvedValue({ id: "audit-1" });
    mockTx.auditLog.create.mockResolvedValue({ id: "audit-tx-1" });
  });

  it("denies the review queue to non-reviewer roles (PR-VER-003, PR-ADM-001)", async () => {
    const res = await getReviewQueue(makeArtist(), { tab: "pending" });
    expect(res).toMatchObject({ denied: true });
    expect(mockPrisma.artwork.findMany).not.toHaveBeenCalled();
  });

  it("lists pending submissions with timestamps, counts, and signed thumbnails", async () => {
    mockPrisma.artwork.findMany.mockResolvedValue([
      {
        id: ARTWORK_ID,
        title: "Ancestral Masks",
        medium: "Acrylic",
        dimensions: "80 × 60 cm",
        status: "PENDING_VERIFICATION",
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
        artistProfile: { fullName: "Ada Okafor", user: { email: "artist@artvault.local" } },
        images: [{ id: "img-1", duplicateFlags: [{ reviewerVerdict: "PENDING" }, { reviewerVerdict: "FALSE_POSITIVE" }] }],
      },
    ]);
    mockPrisma.artwork.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1).mockResolvedValueOnce(4);
    mockPrisma.auditLog.findMany.mockResolvedValue([
      { targetId: ARTWORK_ID, createdAt: new Date("2026-02-02T00:00:00.000Z") },
    ]);

    const res = await getReviewQueue(makeReviewer(), { tab: "duplicate_flags", q: "ancestral" });
    expect("denied" in res).toBe(false);
    if ("denied" in res) return;

    expect(res.counts).toEqual({ pending: 1, duplicateFlags: 1, verified: 4 });
    expect(res.items[0]).toMatchObject({
      id: ARTWORK_ID,
      thumbnailUrl: "signed://test-url",
      pendingFlagCount: 1,
      confirmedFlagCount: 0,
      artistEmail: "artist@artvault.local",
    });
    expect(res.items[0].submittedAt).toEqual(new Date("2026-02-02T00:00:00.000Z"));
  });

  it("blocks approval while duplicate flags are pending and never changes status", async () => {
    mockTx.artwork.findUnique.mockResolvedValue({
      id: ARTWORK_ID,
      title: "Ancestral Masks",
      status: "PENDING_VERIFICATION",
      medium: "Acrylic",
      dimensions: "80 × 60 cm",
      creationDate: new Date("2025-01-01T00:00:00.000Z"),
      artistProfile: { userId: "artist-user-1" },
      images: [{ id: "img-1", duplicateFlags: [{ reviewerVerdict: "PENDING" }] }],
    });

    await expect(approveArtwork(makeReviewer(), ARTWORK_ID)).rejects.toMatchObject({
      code: "DUPLICATE_REVIEW_PENDING",
    });
    expect(mockTx.artwork.updateMany).not.toHaveBeenCalled();
    expect(mockTx.auditLog.create).not.toHaveBeenCalled();
  });

  it("allows only a reviewer to approve and records the decision atomically", async () => {
    mockTx.artwork.findUnique.mockResolvedValue({
      id: ARTWORK_ID,
      title: "Lagos at Dusk",
      status: "PENDING_VERIFICATION",
      medium: "Oil on canvas",
      dimensions: "120 × 90 cm",
      creationDate: new Date("2024-01-01T00:00:00.000Z"),
      artistProfile: { userId: "artist-user-1" },
      images: [{ id: "img-1", duplicateFlags: [{ reviewerVerdict: "FALSE_POSITIVE" }] }],
    });
    mockTx.artwork.updateMany.mockResolvedValue({ count: 1 });

    await expect(approveArtwork(makeArtist(), ARTWORK_ID)).rejects.toBeInstanceOf(ReviewError);

    const res = await approveArtwork(makeReviewer(), ARTWORK_ID);
    expect(res).toEqual({ artworkId: ARTWORK_ID, title: "Lagos at Dusk", status: "VERIFIED" });
    expect(mockTx.artwork.updateMany).toHaveBeenCalledWith({
      where: { id: ARTWORK_ID, status: "PENDING_VERIFICATION" },
      data: { status: "VERIFIED" },
    });
    expect(mockTx.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: "reviewer-1",
        action: "ARTWORK_VERIFICATION_APPROVED",
        targetId: ARTWORK_ID,
        ipAddress: "127.0.0.1",
      },
    });
    expect(mockNotifyVerification).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "approved", artworkId: ARTWORK_ID, recipientId: "artist-user-1" })
    );
  });

  it("records reviewer verdicts once and notifies only on confirmed matches", async () => {
    mockPrisma.duplicateFlag.findUnique.mockResolvedValue({
      id: FLAG_ID,
      reviewerVerdict: "PENDING",
      artworkImage: {
        artwork: {
          id: ARTWORK_ID,
          title: "Ancestral Masks",
          artistProfile: { userId: "artist-user-1" },
        },
      },
    });
    mockPrisma.duplicateFlag.updateMany.mockResolvedValue({ count: 1 });

    const res = await resolveDuplicateFlag(makeReviewer(), { flagId: FLAG_ID, verdict: "FALSE_POSITIVE" });
    expect(res).toEqual({ artworkId: ARTWORK_ID, verdict: "FALSE_POSITIVE" });
    expect(mockPrisma.duplicateFlag.updateMany).toHaveBeenCalledWith({
      where: { id: FLAG_ID, reviewerVerdict: "PENDING" },
      data: expect.objectContaining({ reviewerVerdict: "FALSE_POSITIVE", reviewedById: "reviewer-1" }),
    });
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "DUPLICATE_FLAG_FALSE_POSITIVE", targetId: ARTWORK_ID }),
    });
    expect(mockNotifyVerification).not.toHaveBeenCalled();

    vi.clearAllMocks();
    mockPrisma.duplicateFlag.findUnique.mockResolvedValue({
      id: FLAG_ID,
      reviewerVerdict: "PENDING",
      artworkImage: {
        artwork: {
          id: ARTWORK_ID,
          title: "Ancestral Masks",
          artistProfile: { userId: "artist-user-1" },
        },
      },
    });
    mockPrisma.duplicateFlag.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.auditLog.create.mockResolvedValue({ id: "audit-2" });
    mockNotifyVerification.mockResolvedValue(undefined);

    await resolveDuplicateFlag(makeReviewer(), { flagId: FLAG_ID, verdict: "CONFIRMED_MATCH" });
    expect(mockNotifyVerification).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "duplicate_confirmed", artworkId: ARTWORK_ID, recipientId: "artist-user-1" })
    );
  });

  it("does not review an already-resolved duplicate flag", async () => {
    mockPrisma.duplicateFlag.findUnique.mockResolvedValue({
      id: FLAG_ID,
      reviewerVerdict: "FALSE_POSITIVE",
      artworkImage: { artwork: { id: ARTWORK_ID, title: "Ancestral Masks", artistProfile: { userId: "artist-user-1" } } },
    });

    await expect(
      resolveDuplicateFlag(makeReviewer(), { flagId: FLAG_ID, verdict: "CONFIRMED_MATCH" })
    ).rejects.toMatchObject({ code: "ALREADY_REVIEWED" });
    expect(mockPrisma.duplicateFlag.updateMany).not.toHaveBeenCalled();
  });
});
