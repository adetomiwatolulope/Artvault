import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";

const ARTWORK_ID = "33333333-3333-4333-8333-333333333333";

const mockTx = {
  artworkAddendum: { create: vi.fn() },
  auditLog: { create: vi.fn() },
};

const mockPrisma = {
  artistProfile: { findUnique: vi.fn() },
  artwork: { findUnique: vi.fn() },
  $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
};

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/security/request-ip", () => ({
  getRequestIpAddress: vi.fn(async () => "127.0.0.1"),
}));

const { ArtworkAddendumError, addArtworkAddendum } = await import(
  "@/modules/artworks/services/addenda"
);

function makeArtist(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "artist-user-1",
    email: "artist@artvault.local",
    role: "ARTIST",
    verificationStatus: "PASSED",
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("verified artwork addenda (PR-ART-005)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.artistProfile.findUnique.mockResolvedValue({ id: "artist-profile-1" });
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: ARTWORK_ID,
      artistProfileId: "artist-profile-1",
      status: "VERIFIED",
    });
    mockTx.artworkAddendum.create.mockResolvedValue({ id: "addendum-1" });
    mockTx.auditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("blocks non-artist roles", async () => {
    await expect(
      addArtworkAddendum(makeArtist({ role: "PLATFORM_REVIEWER" }), { artworkId: ARTWORK_ID, note: "A valid clarification note." })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("blocks artists who do not own the verified artwork", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: ARTWORK_ID,
      artistProfileId: "another-artist",
      status: "VERIFIED",
    });

    await expect(
      addArtworkAddendum(makeArtist(), { artworkId: ARTWORK_ID, note: "A valid clarification note." })
    ).rejects.toBeInstanceOf(ArtworkAddendumError);
  });

  it("rejects short notes and artworks that are not verified or disputed", async () => {
    await expect(
      addArtworkAddendum(makeArtist(), { artworkId: ARTWORK_ID, note: "too short" })
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });

    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: ARTWORK_ID,
      artistProfileId: "artist-profile-1",
      status: "PENDING_VERIFICATION",
    });
    await expect(
      addArtworkAddendum(makeArtist(), { artworkId: ARTWORK_ID, note: "A valid clarification note." })
    ).rejects.toMatchObject({ code: "NOT_ELIGIBLE" });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("appends the addendum and audit entry without editing the verified record", async () => {
    const note = "Clarification: the canvas was re-stretched in 2025; the painted surface is unchanged.";
    const res = await addArtworkAddendum(makeArtist(), { artworkId: ARTWORK_ID, note });

    expect(res).toEqual({ addendumId: "addendum-1", artworkId: ARTWORK_ID });
    expect(mockTx.artworkAddendum.create).toHaveBeenCalledWith({
      data: { artworkId: ARTWORK_ID, note },
      select: { id: true },
    });
    expect(mockTx.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: "artist-user-1",
        action: "ARTWORK_ADDENDUM_ADDED",
        targetId: ARTWORK_ID,
        ipAddress: "127.0.0.1",
      },
    });
  });
});
