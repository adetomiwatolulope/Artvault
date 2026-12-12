import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { computePerceptualHash } from "@/modules/artworks/services/perceptual-hash";
import { sha256Hex } from "@/lib/storage/private-storage";

const mockTx = {
  artwork: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  artworkImage: {
    create: vi.fn(),
    findMany: vi.fn(),
    delete: vi.fn(),
  },
  duplicateFlag: {
    findFirst: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  certificate: {
    findMany: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
  ownershipRecord: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
};

const mockPrisma = {
  artistProfile: {
    findUnique: vi.fn(),
  },
  artwork: {
    count: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  artworkImage: {
    findUnique: vi.fn(),
  },
  certificate: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
  },
  $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
};

const mockStorePrivateBytes = vi.fn();
const mockDeletePrivateBytes = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/lib/storage/private-storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage/private-storage")>();
  return {
    ...actual,
    storePrivateBytes: (...args: unknown[]) => mockStorePrivateBytes(...args),
    deletePrivateBytes: (...args: unknown[]) => mockDeletePrivateBytes(...args),
  };
});

vi.mock("@/lib/security/request-ip", () => ({
  getRequestIpAddress: vi.fn(async () => "127.0.0.1"),
}));

const {
  ArtworkRegistrationError,
  saveDraftArtwork,
  uploadArtworkImage,
  uploadArtworkCertificate,
  replaceArtworkCertificate,
  submitArtworkForVerification,
} = await import("@/modules/artworks/services/registration");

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

function makeJpegFile(seed = 1): File {
  const bytes = new Uint8Array(128);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xe0;
  for (let i = 4; i < bytes.length; i++) {
    bytes[i] = (i * seed + 7) % 256;
  }
  return new File([bytes], "painting.jpg", { type: "image/jpeg" });
}

function makePdfFile(): File {
  const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
  return new File([bytes], "certificate.pdf", { type: "application/pdf" });
}

describe("artwork registration domain rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.artistProfile.findUnique.mockResolvedValue({
      id: "artist-profile-1",
      fullName: "Yewande Adeyemi",
    });
    mockStorePrivateBytes.mockResolvedValue({
      storageKey: "artworks/artwork-1/images/obj-1",
      sizeBytes: 128,
      sha256Hex: "abc",
    });
    mockDeletePrivateBytes.mockResolvedValue(undefined);
    mockTx.auditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("blocks non-ARTIST roles from registering artwork (PR-ADM-001, PR-ART-002)", async () => {
    const roles: AuthenticatedUser["role"][] = [
      "GALLERY",
      "COLLECTOR",
      "PLATFORM_REVIEWER",
      "SUPER_ADMIN",
    ];

    for (const role of roles) {
      const form = new FormData();
      form.set("title", "Unauthorized Work");
      await expect(saveDraftArtwork(makeUser({ role }), form)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
  });

  it("enforces identity verification gate before first registration (PR-ART-001)", async () => {
    mockPrisma.artwork.count.mockResolvedValue(0);
    const pendingArtist = makeUser({ verificationStatus: "PENDING" });

    const draftForm = new FormData();
    draftForm.set("title", "First Painting");

    await expect(saveDraftArtwork(pendingArtist, draftForm)).rejects.toMatchObject({
      code: "IDENTITY_VERIFICATION_REQUIRED",
    });

    // Even if a draft row existed, submitting the first artwork still requires PASSED verification.
    const submitForm = new FormData();
    submitForm.set("artworkId", "11111111-1111-4111-8111-111111111111");
    submitForm.set("title", "First Painting");
    submitForm.set("medium", "Oil on canvas");
    submitForm.set("creationDate", "2024-05-01");
    submitForm.set("width", "100");
    submitForm.set("height", "80");
    submitForm.set("dimensionUnit", "cm");
    submitForm.set("submissionConfirmed", "true");

    await expect(submitArtworkForVerification(pendingArtist, submitForm)).rejects.toMatchObject({
      code: "IDENTITY_VERIFICATION_REQUIRED",
    });
  });

  it("allows subsequent registrations after first non-draft artwork exists", async () => {
    mockPrisma.artwork.count.mockResolvedValue(1);
    mockPrisma.artwork.create.mockResolvedValue({ id: "artwork-2" });

    const artist = makeUser({ verificationStatus: "PENDING" });
    const form = new FormData();
    form.set("title", "Second Painting");

    await expect(saveDraftArtwork(artist, form)).resolves.toEqual({ artworkId: "artwork-2" });
  });

  it("rejects modifying or submitting another artist's draft or a non-draft artwork", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "artwork-other",
      artistProfileId: "another-artist-profile",
      status: "DRAFT",
      title: "Other",
      medium: "Oil",
      dimensions: "10 × 10 cm",
      creationDate: new Date("2024-01-01"),
    });

    const form = new FormData();
    form.set("artworkId", "11111111-1111-4111-8111-111111111111");
    form.set("title", "Hijack");

    await expect(saveDraftArtwork(makeUser(), form)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      artistProfileId: "artist-profile-1",
      status: "VERIFIED",
      title: "Verified Work",
      medium: "Oil",
      dimensions: "10 × 10 cm",
      creationDate: new Date("2024-01-01"),
    });

    await expect(saveDraftArtwork(makeUser(), form)).rejects.toMatchObject({
      code: "NOT_DRAFT",
    });
  });

  it("validates image signatures and rejects spoofed MIME types", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      title: "__DRAFT__",
      medium: "__DRAFT__",
      dimensions: "0 × 0 cm",
      creationDate: new Date("1970-01-01"),
    });

    const spoofed = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "fake.jpg", {
      type: "image/jpeg",
    });
    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("file", spoofed);

    await expect(uploadArtworkImage(makeUser(), form)).rejects.toBeInstanceOf(ArtworkRegistrationError);
    await expect(uploadArtworkImage(makeUser(), form)).rejects.toMatchObject({
      code: "INVALID_FILE_CONTENT",
    });
    expect(mockStorePrivateBytes).not.toHaveBeenCalled();
  });

  it("hashes uploaded images, creates PENDING duplicate flags on match, and never auto-verifies (PR-ART-004, PR-AI-001, PR-AI-002, PR-AI-003)", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      title: "__DRAFT__",
      medium: "__DRAFT__",
      dimensions: "0 × 0 cm",
      creationDate: new Date("1970-01-01"),
    });

    const file = makeJpegFile(3);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const expectedCrypto = sha256Hex(bytes);
    const expectedPerceptual = computePerceptualHash(bytes);

    mockTx.artworkImage.create.mockResolvedValue({ id: "img-new" });
    mockTx.artworkImage.findMany.mockResolvedValue([
      { id: "img-existing", perceptualHash: expectedPerceptual },
    ]);
    mockTx.duplicateFlag.findFirst.mockResolvedValue(null);
    mockTx.duplicateFlag.create.mockResolvedValue({ id: "flag-1" });

    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("file", file);

    const res = await uploadArtworkImage(makeUser(), form);
    expect(res).toMatchObject({ imageId: "img-new", artworkId: "artwork-1", hasPendingDuplicateFlag: true, sizeBytes: bytes.byteLength });
    expect(typeof res.previewUrl).toBe("string");

    expect(mockTx.artworkImage.create).toHaveBeenCalledWith({
      data: {
        artworkId: "artwork-1",
        storageKey: "artworks/artwork-1/images/obj-1",
        cryptoHash: expectedCrypto,
        perceptualHash: expectedPerceptual,
      },
      select: { id: true, uploadedAt: true },
    });

    expect(mockTx.duplicateFlag.create).toHaveBeenCalledWith({
      data: {
        artworkImageId: "img-new",
        matchedImageId: "img-existing",
        similarityScore: 1,
        reviewerVerdict: "PENDING",
      },
    });
    expect(mockTx.artwork.update).not.toHaveBeenCalled();
  });

  it("cleans up stored file if image DB transaction fails", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      title: "__DRAFT__",
      medium: "__DRAFT__",
      dimensions: "0 × 0 cm",
      creationDate: new Date("1970-01-01"),
    });
    mockPrisma.$transaction.mockRejectedValueOnce(new Error("DB write failed"));

    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("file", makeJpegFile(5));

    await expect(uploadArtworkImage(makeUser(), form)).rejects.toThrow("DB write failed");
    expect(mockDeletePrivateBytes).toHaveBeenCalledWith("artworks/artwork-1/images/obj-1");
  });

  it("stores optional certificates privately with SHA-256 hash", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      title: "__DRAFT__",
      medium: "__DRAFT__",
      dimensions: "0 × 0 cm",
      creationDate: new Date("1970-01-01"),
    });
    mockPrisma.certificate.findFirst.mockResolvedValue(null);
    mockStorePrivateBytes.mockResolvedValue({
      storageKey: "artworks/artwork-1/certificates/cert-obj-1",
      sizeBytes: 8,
      sha256Hex: "cert-sha",
    });
    mockTx.certificate.create.mockResolvedValue({ id: "cert-1" });

    const pdf = makePdfFile();
    const expectedHash = sha256Hex(new Uint8Array(await pdf.arrayBuffer()));
    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("file", pdf);

    const res = await uploadArtworkCertificate(makeUser(), form);
    expect(res).toMatchObject({ certificateId: "cert-1", artworkId: "artwork-1", sizeBytes: 8 });
    expect(typeof res.previewUrl).toBe("string");
    expect(mockTx.certificate.create).toHaveBeenCalledWith({
      data: {
        artworkId: "artwork-1",
        storageKey: "artworks/artwork-1/certificates/cert-obj-1",
        fileHash: expectedHash,
      },
      select: { id: true, uploadedAt: true },
    });
  });

  it("requires at least one image before moving out of DRAFT (PR-ART-003)", async () => {
    mockPrisma.artwork.count.mockResolvedValue(1);
    mockTx.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      _count: { images: 0 },
    });

    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("title", "Indigo Market");
    form.set("medium", "Oil on linen");
    form.set("creationDate", "2024-06-15");
    form.set("width", "120");
    form.set("height", "100");
    form.set("dimensionUnit", "cm");
    form.set("submissionConfirmed", "true");

    await expect(submitArtworkForVerification(makeUser(), form)).rejects.toMatchObject({
      code: "IMAGE_REQUIRED",
    });
  });

  it("submits valid artwork as PENDING_VERIFICATION, records initial OwnershipRecord and AuditLog", async () => {
    mockPrisma.artwork.count.mockResolvedValue(0);
    mockTx.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      _count: { images: 1 },
    });
    mockTx.artwork.update.mockResolvedValue({
      id: "artwork-1",
      title: "Indigo Market",
      status: "PENDING_VERIFICATION",
    });
    mockTx.ownershipRecord.findFirst.mockResolvedValue(null);
    mockTx.ownershipRecord.create.mockResolvedValue({ id: "own-1" });

    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("title", "Indigo Market");
    form.set("medium", "Oil on linen");
    form.set("creationDate", "2024-06-15");
    form.set("width", "120");
    form.set("height", "100");
    form.set("dimensionUnit", "cm");
    form.set("submissionConfirmed", "true");

    const res = await submitArtworkForVerification(makeUser(), form);
    expect(res.status).toBe("PENDING_VERIFICATION");
    expect(res.artworkId).toBe("artwork-1");
    expect(mockTx.ownershipRecord.create).toHaveBeenCalledWith({
      data: {
        artworkId: "artwork-1",
        ownerId: "user-artist-1",
        endedAt: null,
      },
    });
    expect(mockTx.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: "user-artist-1",
        action: "ARTWORK_SUBMITTED_FOR_VERIFICATION",
        targetId: "artwork-1",
        ipAddress: "127.0.0.1",
      },
    });
  });

  it("requires declaration confirmation before submission", async () => {
    mockPrisma.artwork.count.mockResolvedValue(1);
    mockTx.artwork.findUnique.mockResolvedValue({ id: "artwork-1", artistProfileId: "artist-profile-1", status: "DRAFT", _count: { images: 1 } });
    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("title", "Indigo Market");
    form.set("medium", "Oil on linen");
    form.set("creationDate", "2024-06-15");
    form.set("width", "120");
    form.set("height", "100");
    form.set("dimensionUnit", "cm");
    await expect(submitArtworkForVerification(makeUser(), form)).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(mockTx.artwork.update).not.toHaveBeenCalled();
  });

  it("replaces an existing certificate atomically and deletes old object after commit", async () => {
    mockPrisma.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      title: "__DRAFT__",
      medium: "__DRAFT__",
      dimensions: "0 × 0 cm",
      creationDate: new Date("1970-01-01"),
    });
    mockStorePrivateBytes.mockResolvedValue({
      storageKey: "artworks/artwork-1/certificates/cert-new",
      sizeBytes: 8,
      sha256Hex: "new-hash",
    });
    mockTx.certificate.findMany.mockResolvedValue([
      { id: "cert-old", storageKey: "artworks/artwork-1/certificates/cert-old" },
    ]);
    mockTx.certificate.create.mockResolvedValue({ id: "cert-new", uploadedAt: new Date("2026-01-01") });

    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("file", makePdfFile());

    const res = await replaceArtworkCertificate(makeUser(), form);
    expect(res.certificateId).toBe("cert-new");
    expect(mockTx.certificate.deleteMany).toHaveBeenCalledWith({ where: { artworkId: "artwork-1" } });
    expect(mockDeletePrivateBytes).toHaveBeenCalledWith("artworks/artwork-1/certificates/cert-old");
  });

  it("persists optional pricing in integer minor units on submission", async () => {
    mockPrisma.artwork.count.mockResolvedValue(1);
    mockTx.artwork.findUnique.mockResolvedValue({
      id: "artwork-1",
      artistProfileId: "artist-profile-1",
      status: "DRAFT",
      _count: { images: 1 },
    });
    mockTx.artwork.update.mockResolvedValue({
      id: "artwork-1",
      title: "Priced Artwork",
      status: "PENDING_VERIFICATION",
    });
    mockTx.ownershipRecord.findFirst.mockResolvedValue({ id: "own-1" });

    const form = new FormData();
    form.set("artworkId", "artwork-1");
    form.set("title", "Priced Artwork");
    form.set("medium", "Oil on linen");
    form.set("creationDate", "2024-06-15");
    form.set("width", "120");
    form.set("height", "100");
    form.set("dimensionUnit", "cm");
    form.set("priceType", "ASKING_PRICE");
    form.set("priceCurrency", "NGN");
    form.set("priceAmount", "250000.50");
    form.set("submissionConfirmed", "true");

    await submitArtworkForVerification(makeUser(), form);
    expect(mockTx.artwork.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          priceAmountMinor: 25000050,
          priceCurrency: "NGN",
          priceType: "ASKING_PRICE",
        }),
      })
    );
  });
});