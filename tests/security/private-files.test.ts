import { beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { createSignedFileUrl, verifySignedFileToken } from "@/lib/storage/signed-url";

const mockReadPrivateBytes = vi.fn();
const mockPrisma = {
  artwork: { findUnique: vi.fn() },
  ownershipRecord: { findFirst: vi.fn() },
  artworkImage: { findUnique: vi.fn() },
  certificate: { findUnique: vi.fn() },
  auditLog: { create: vi.fn() },
};

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/storage/private-storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage/private-storage")>();
  return {
    ...actual,
    readPrivateBytes: (...args: unknown[]) => mockReadPrivateBytes(...args),
  };
});
vi.mock("@/lib/security/request-ip", () => ({
  getRequestIpAddress: vi.fn(async () => "10.0.0.5"),
}));

const { getAuthorizedPrivateFile, PrivateFileAccessError } = await import(
  "@/modules/artworks/services/private-files"
);

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "user-artist-1",
    email: "artist@example.com",
    role: "ARTIST",
    verificationStatus: "PASSED",
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function parseSignedParams(url: string) {
  const parsed = new URL(url, "http://localhost");
  return {
    kind: parsed.searchParams.get("kind") as "image" | "certificate",
    exp: Number(parsed.searchParams.get("exp")),
    sig: parsed.searchParams.get("sig") ?? "",
  };
}

describe("signed URLs and private file access", () => {
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const jpegHash = crypto.createHash("sha256").update(jpegBytes).digest("hex");

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.auditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("verifies valid signed tokens and rejects expired or tampered tokens", () => {
    const signedUrl = createSignedFileUrl({
      userId: "user-1",
      artworkId: "art-1",
      kind: "image",
      fileId: "img-1",
      ttlSeconds: 60,
    });
    const { kind, exp, sig } = parseSignedParams(signedUrl);

    expect(
      verifySignedFileToken({ userId: "user-1", artworkId: "art-1", kind, fileId: "img-1", exp, sig })
    ).toBe(true);

    // Wrong user
    expect(
      verifySignedFileToken({ userId: "user-2", artworkId: "art-1", kind, fileId: "img-1", exp, sig })
    ).toBe(false);

    // Expired
    expect(
      verifySignedFileToken({
        userId: "user-1",
        artworkId: "art-1",
        kind,
        fileId: "img-1",
        exp,
        sig,
        nowSeconds: exp + 10,
      })
    ).toBe(false);
  });

  it("blocks SUPER_ADMIN and unauthorized users from private artwork files (PR-ADM-001)", async () => {
    const url = createSignedFileUrl({
      userId: "super-admin-1",
      artworkId: "art-1",
      kind: "image",
      fileId: "img-1",
    });
    const { kind, exp, sig } = parseSignedParams(url);

    await expect(
      getAuthorizedPrivateFile({
        user: makeUser({ id: "super-admin-1", role: "SUPER_ADMIN" }),
        artworkId: "art-1",
        fileId: "img-1",
        kind,
        exp,
        sig,
      })
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    // Collector cannot access DRAFT artwork image
    const collectorUrl = createSignedFileUrl({
      userId: "collector-1",
      artworkId: "art-1",
      kind: "image",
      fileId: "img-1",
    });
    const cParams = parseSignedParams(collectorUrl);
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "art-1",
      status: "DRAFT",
      artistProfile: { userId: "user-artist-1" },
    });

    await expect(
      getAuthorizedPrivateFile({
        user: makeUser({ id: "collector-1", role: "COLLECTOR" }),
        artworkId: "art-1",
        fileId: "img-1",
        ...cParams,
      })
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  it("detects file tampering via SHA-256 mismatch and audits authorized access", async () => {
    const url = createSignedFileUrl({
      userId: "user-artist-1",
      artworkId: "art-1",
      kind: "image",
      fileId: "img-1",
    });
    const params = parseSignedParams(url);

    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "art-1",
      status: "DRAFT",
      artistProfile: { userId: "user-artist-1" },
    });
    mockPrisma.artworkImage.findUnique.mockResolvedValue({
      id: "img-1",
      artworkId: "art-1",
      storageKey: "artworks/art-1/images/obj-1",
      cryptoHash: jpegHash,
    });

    // Tampered bytes
    mockReadPrivateBytes.mockResolvedValueOnce(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]));
    await expect(
      getAuthorizedPrivateFile({
        user: makeUser(),
        artworkId: "art-1",
        fileId: "img-1",
        ...params,
      })
    ).rejects.toBeInstanceOf(PrivateFileAccessError);

    // Intact bytes succeed and create AuditLog entry
    mockReadPrivateBytes.mockResolvedValueOnce(jpegBytes);
    const file = await getAuthorizedPrivateFile({
      user: makeUser(),
      artworkId: "art-1",
      fileId: "img-1",
      ...params,
    });
    expect(file.mimeType).toBe("image/jpeg");
    expect(Buffer.from(file.bytes)).toEqual(Buffer.from(jpegBytes));
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: "user-artist-1",
        action: "ARTWORK_IMAGE_ACCESSED",
        targetId: "art-1",
        ipAddress: "10.0.0.5",
      },
    });
  });

  it("allows authenticated users to view VERIFIED artwork images (public provenance) but keeps certificates restricted", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "art-1",
      status: "VERIFIED",
      artistProfile: { userId: "user-artist-1" },
    });
    mockPrisma.ownershipRecord.findFirst.mockResolvedValue(null);
    mockPrisma.artworkImage.findUnique.mockResolvedValue({
      id: "img-1",
      artworkId: "art-1",
      storageKey: "artworks/art-1/images/obj-1",
      cryptoHash: jpegHash,
    });
    mockReadPrivateBytes.mockResolvedValue(jpegBytes);

    const imageUrl = createSignedFileUrl({ userId: "buyer-1", artworkId: "art-1", kind: "image", fileId: "img-1" });
    const imgParams = parseSignedParams(imageUrl);
    const file = await getAuthorizedPrivateFile({
      user: makeUser({ id: "buyer-1", role: "COLLECTOR", email: "buyer@example.com" }),
      artworkId: "art-1",
      fileId: "img-1",
      ...imgParams,
    });
    expect(file.mimeType).toBe("image/jpeg");

    // Certificate for the same artwork remains restricted to non-owners.
    mockPrisma.certificate.findUnique.mockResolvedValue({
      id: "cert-1",
      artworkId: "art-1",
      storageKey: "artworks/art-1/certs/obj-1",
      fileHash: jpegHash,
    });
    const certUrl = createSignedFileUrl({ userId: "buyer-1", artworkId: "art-1", kind: "certificate", fileId: "cert-1" });
    const certParams = parseSignedParams(certUrl);
    await expect(
      getAuthorizedPrivateFile({
        user: makeUser({ id: "buyer-1", role: "COLLECTOR", email: "buyer@example.com" }),
        artworkId: "art-1",
        fileId: "cert-1",
        ...certParams,
      })
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
