import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";

const mockPrisma = {
  artwork: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  },
  ownershipRecord: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  transferRequest: {
    findMany: vi.fn(),
  },
  duplicateFlag: {
    findMany: vi.fn(),
  },
  user: {
    findMany: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/storage/signed-url", () => ({
  createSignedFileUrl: vi.fn(() => "/api/artworks/x/files/y?kind=image&exp=1&sig=s"),
}));

const { searchProvenanceArtworks, getProvenanceDetail, ProvenanceError } = await import("@/modules/ownership/services/provenance");

const collectorUser: AuthenticatedUser = {
  id: "u-collector",
  email: "collector@example.com",
  role: "COLLECTOR",
  verificationStatus: "PASSED",
  emailVerifiedAt: new Date(),
};
const adminUser: AuthenticatedUser = {
  id: "u-admin",
  email: "admin@example.com",
  role: "SUPER_ADMIN",
  verificationStatus: "PASSED",
  emailVerifiedAt: new Date(),
};

const artistSeed = { id: "u-artist", email: "artist@example.com", role: "ARTIST", artistProfile: { fullName: "Adebayo Okafor" }, galleryProfile: null };
const collectorSeed = { id: "u-collector", email: "collector@example.com", role: "COLLECTOR", artistProfile: null, galleryProfile: null };

function resetMocks() {
  vi.clearAllMocks();
  mockPrisma.artwork.findMany.mockResolvedValue([]);
  mockPrisma.user.findMany.mockResolvedValue([]);
  mockPrisma.ownershipRecord.count.mockResolvedValue(1);
  mockPrisma.ownershipRecord.findMany.mockResolvedValue([]);
  mockPrisma.transferRequest.findMany.mockResolvedValue([]);
  mockPrisma.duplicateFlag.findMany.mockResolvedValue([]);
}

beforeEach(resetMocks);

describe("searchProvenanceArtworks", () => {
  it("restricts search to VERIFIED and DISPUTED artworks", async () => {
    mockPrisma.artwork.findMany.mockResolvedValue([]);
    await searchProvenanceArtworks(collectorUser, { q: "Indigo" });

    expect(mockPrisma.artwork.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ["VERIFIED", "DISPUTED"] },
          OR: expect.arrayContaining([{ title: { contains: "Indigo", mode: "insensitive" } }]),
        }),
      })
    );
  });

  it("returns mapped results with a signed thumbnail URL", async () => {
    mockPrisma.artwork.findMany.mockResolvedValue([
      {
        id: "art1",
        title: "Indigo Market",
        medium: "Oil on linen",
        creationDate: new Date("2024-01-01T00:00:00Z"),
        status: "VERIFIED",
        images: [{ id: "img1" }],
      },
    ]);

    const results = await searchProvenanceArtworks(collectorUser, { q: "Indigo" });
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("VERIFIED");
    expect(results[0].thumbnailUrl).toContain("/api/artworks/");
  });

  it("denies SUPER_ADMIN", async () => {
    await expect(searchProvenanceArtworks(adminUser, { q: "Indigo" })).rejects.toBeInstanceOf(ProvenanceError);
  });
});

describe("getProvenanceDetail", () => {
  it("denies SUPER_ADMIN", async () => {
    const result = await getProvenanceDetail(adminUser, "art1", 1);
    expect(result).toEqual({ denied: true, reason: expect.stringContaining("Super Admin") });
  });

  it("hides non-VERIFIED/DISPUTED artwork from provenance", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({ id: "art1", status: "DRAFT" });
    const result = await getProvenanceDetail(collectorUser, "art1", 1);
    expect(result).toHaveProperty("denied", true);
  });

  it("returns chronological ownership history with the current owner and masked names", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "art1",
      title: "Indigo Market",
      medium: "Oil on linen",
      dimensions: "120 × 100 cm",
      creationDate: new Date("2024-01-01T00:00:00Z"),
      createdAt: new Date("2024-02-01T00:00:00Z"),
      status: "VERIFIED",
      images: [{ id: "img1" }],
    });
    mockPrisma.ownershipRecord.count.mockResolvedValue(2);
    mockPrisma.ownershipRecord.findMany.mockResolvedValue([
      { id: "own1", ownerId: "u-artist", startedAt: new Date("2024-02-01T00:00:00Z"), endedAt: new Date("2024-05-01T00:00:00Z"), possiblyOutdated: false },
      { id: "own2", ownerId: "u-collector", startedAt: new Date("2024-05-01T00:00:00Z"), endedAt: null, possiblyOutdated: true },
    ]);
    mockPrisma.user.findMany.mockResolvedValue([artistSeed, collectorSeed]);

    const detail = await getProvenanceDetail(collectorUser, "art1", 1);

    if ("denied" in detail) throw new Error("expected detail");
    expect(detail.ownershipHistory).toHaveLength(2);
    expect(detail.ownershipHistory[0].current).toBe(false);
    expect(detail.ownershipHistory[1].current).toBe(true);
    expect(detail.ownershipHistory[0].displayName).toBe("Adebayo Okafor");
    // Collector has no profile name → masked email.
    expect(detail.ownershipHistory[1].displayName).toContain("•••");
    expect(detail.currentOwnership?.possiblyOutdated).toBe(true);
    expect(detail.currentOwnerUserId).toBe("u-collector");

    expect(mockPrisma.ownershipRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { startedAt: "asc" } })
    );
  });

  it("only returns CONFIRMED transfers and maps duplicate verdicts", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "art1",
      title: "Indigo Market",
      medium: "Oil",
      dimensions: "120 × 100 cm",
      creationDate: new Date("2024-01-01T00:00:00Z"),
      createdAt: new Date("2024-02-01T00:00:00Z"),
      status: "VERIFIED",
      images: [],
    });
    mockPrisma.transferRequest.findMany.mockResolvedValue([
      { id: "tr1", initiatorId: "u-artist", newOwnerEmail: "collector@example.com", confirmedAt: new Date("2024-05-01T00:00:00Z") },
    ]);
    mockPrisma.duplicateFlag.findMany.mockResolvedValue([
      { reviewerVerdict: "PENDING", reviewedAt: null },
      { reviewerVerdict: "CONFIRMED_MATCH", reviewedAt: new Date("2024-06-01T00:00:00Z") },
    ]);
    mockPrisma.user.findMany.mockResolvedValue([artistSeed, collectorSeed]);

    const detail = await getProvenanceDetail(collectorUser, "art1", 1);
    if ("denied" in detail) throw new Error("expected detail");

    expect(mockPrisma.transferRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ status: "CONFIRMED" }) })
    );
    expect(detail.transfers).toHaveLength(1);
    expect(detail.duplicateFlags).toHaveLength(2);
    expect(detail.duplicateFlags[0].verdict).toBe("PENDING");
  });
});
