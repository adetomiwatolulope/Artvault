import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { type ArtworkStatus } from "@prisma/client";
import {
  artworkDetailsSchema,
  normalizeArtworkPriceInput,
  normalizeDimensions,
  saveDraftSchema,
} from "@/modules/artworks/schemas/registration";
import {
  formatMinorAmount,
  isSupportedCurrency,
  type SupportedCurrency,
} from "@/lib/constants/currencies";
import { storePrivateBytes, deletePrivateBytes, statPrivateBytes, sha256Hex } from "@/lib/storage/private-storage";
import { createSignedFileUrl } from "@/lib/storage/signed-url";
import { computePerceptualHash, perceptualSimilarityScore } from "@/modules/artworks/services/perceptual-hash";
import { getRequestIpAddress } from "@/lib/security/request-ip";

export class ArtworkRegistrationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_CERT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
export const ALLOWED_CERT_TYPES = new Map<string, string>([
  ["application/pdf", "pdf"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);

const SIMILARITY_THRESHOLD = (() => {
  const raw = process.env.DUPLICATE_SIMILARITY_THRESHOLD;
  const n = raw ? Number(raw) : 0.97;
  return Number.isFinite(n) && n > 0 && n <= 1 ? n : 0.97;
})();

async function requireArtist(user: AuthenticatedUser) {
  if (user.role !== "ARTIST") throw new ArtworkRegistrationError("FORBIDDEN", "Only artist accounts can register artwork.");
  const profile = await prisma.artistProfile.findUnique({ where: { userId: user.id }, select: { id: true, fullName: true } });
  if (!profile) throw new ArtworkRegistrationError("PROFILE_MISSING", "Artist profile not found.");
  return profile;
}

async function assertCanCreateFirstArtwork(user: AuthenticatedUser, artistProfileId: string) {
  const existingCount = await prisma.artwork.count({ where: { artistProfileId } });
  if (existingCount === 0 && user.verificationStatus !== "PASSED") {
    throw new ArtworkRegistrationError("IDENTITY_VERIFICATION_REQUIRED", "Identity verification must pass before your first artwork registration.");
  }
}

async function assertCanSubmitFirstArtwork(user: AuthenticatedUser, artistProfileId: string) {
  const nonDraftCount = await prisma.artwork.count({
    where: { artistProfileId, status: { not: "DRAFT" } },
  });
  if (nonDraftCount === 0 && user.verificationStatus !== "PASSED") {
    throw new ArtworkRegistrationError("IDENTITY_VERIFICATION_REQUIRED", "Identity verification must pass before your first artwork registration.");
  }
}

async function getOwnedDraft(artworkId: string, artistProfileId: string) {
  const artwork = await prisma.artwork.findUnique({
    where: { id: artworkId },
    select: { id: true, artistProfileId: true, status: true, title: true, medium: true, dimensions: true, creationDate: true },
  });
  if (!artwork || artwork.artistProfileId !== artistProfileId) {
    throw new ArtworkRegistrationError("NOT_FOUND", "Artwork draft not found.");
  }
  if (artwork.status !== "DRAFT") {
    throw new ArtworkRegistrationError("NOT_DRAFT", "Only draft artworks can be edited.");
  }
  return artwork;
}

function parseCreationDate(value: string): Date {
  const d = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(d.getTime())) throw new ArtworkRegistrationError("INVALID_DATE", "Creation date is invalid.");
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (d > todayUtc) throw new ArtworkRegistrationError("INVALID_DATE", "Creation date cannot be in the future.");
  return d;
}

function getString(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

async function assertOwnedDraftForUpload(artworkId: string, user: AuthenticatedUser) {
  const profile = await requireArtist(user);
  await getOwnedDraft(artworkId, profile.id);
  return profile;
}

async function readValidatedFile(
  file: FormDataEntryValue | null,
  allowed: Map<string, string>,
  maxBytes: number,
  label: string
): Promise<{ bytes: Uint8Array; mimeType: string; ext: string; originalName: string }> {
  if (!(file instanceof File) || file.size === 0) {
    throw new ArtworkRegistrationError("FILE_REQUIRED", `${label} is required.`);
  }
  if (file.size > maxBytes) {
    throw new ArtworkRegistrationError("FILE_TOO_LARGE", `${label} exceeds the 10 MB size limit.`);
  }
  const ab = await file.arrayBuffer();
  const bytes = new Uint8Array(ab);
  if (bytes.byteLength === 0) throw new ArtworkRegistrationError("FILE_EMPTY", `${label} is empty.`);
  if (bytes.byteLength > maxBytes) {
    throw new ArtworkRegistrationError("FILE_TOO_LARGE", `${label} exceeds the 10 MB size limit.`);
  }

  // Detect format from actual file signature rather than trusting browser MIME type.
  const isJpeg = bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.byteLength >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp =
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  const isPdf = bytes.byteLength >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;

  const detectedMime = isJpeg
    ? "image/jpeg"
    : isPng
      ? "image/png"
      : isWebp
        ? "image/webp"
        : isPdf
          ? "application/pdf"
          : null;

  const declaredMime = file.type;
  if (declaredMime && !allowed.has(declaredMime)) {
    throw new ArtworkRegistrationError("UNSUPPORTED_FILE_TYPE", `${label} file type is not supported.`);
  }
  if (!detectedMime || !allowed.has(detectedMime)) {
    throw new ArtworkRegistrationError("INVALID_FILE_CONTENT", `${label} content does not match a supported file format.`);
  }
  if (declaredMime && declaredMime !== detectedMime) {
    throw new ArtworkRegistrationError("INVALID_FILE_CONTENT", `${label} content does not match the declared file type.`);
  }

  const ext = allowed.get(detectedMime)!;
  const originalName = file.name.slice(0, 120);
  return { bytes, mimeType: detectedMime, ext, originalName };
}

export async function getRegistrationContext(user: AuthenticatedUser) {
  const profile = await requireArtist(user);
  const nonDraftCount = await prisma.artwork.count({
    where: { artistProfileId: profile.id, status: { not: "DRAFT" } },
  });
  const isFirstRegistration = nonDraftCount === 0;
  return {
    artistProfileId: profile.id,
    artistName: profile.fullName,
    email: user.email,
    verificationStatus: user.verificationStatus,
    isFirstRegistration,
    canRegisterFirstArtwork: !(isFirstRegistration && user.verificationStatus !== "PASSED"),
  };
}

export type RegistrationDraftImageView = {
  id: string;
  originalName: string;
  createdAt: string;
  sizeBytes: number | null;
  previewUrl: string;
  hasPendingDuplicateFlag: boolean;
};

export type RegistrationDraftCertificateView = {
  id: string;
  originalName: string;
  uploadedAt: string;
  sizeBytes: number | null;
  previewUrl: string;
};

export type RegistrationDraftView = {
  id: string;
  title: string;
  medium: string;
  creationDate: string;
  width: string;
  height: string;
  dimensionUnit: "cm" | "in";
  priceAmount: string;
  priceCurrency: string;
  priceType: "" | "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE";
  status: ArtworkStatus;
  images: RegistrationDraftImageView[];
  certificate: RegistrationDraftCertificateView | null;
};

function splitDimensions(dimensions: string): { width: string; height: string; dimensionUnit: "cm" | "in" } {
  const m = dimensions.match(/^(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(cm|in)$/);
  if (!m) return { width: "", height: "", dimensionUnit: "cm" };
  return { width: m[1], height: m[2], dimensionUnit: m[3] as "cm" | "in" };
}

export async function getDraftForArtist(user: AuthenticatedUser, artworkId: string): Promise<RegistrationDraftView | null> {
  const profile = await requireArtist(user);
  const artwork = await prisma.artwork.findUnique({
    where: { id: artworkId },
    include: {
      images: {
        orderBy: { uploadedAt: "asc" },
        select: {
          id: true,
          uploadedAt: true,
          storageKey: true,
          duplicateFlags: {
            where: { reviewerVerdict: "PENDING" },
            select: { id: true },
            take: 1,
          },
        },
      },
      certificates: { orderBy: { uploadedAt: "asc" }, select: { id: true, uploadedAt: true, storageKey: true } },
    },
  });
  if (!artwork || artwork.artistProfileId !== profile.id) return null;
  if (artwork.status !== "DRAFT") return null;

  const dims = splitDimensions(artwork.dimensions);
  const images = await Promise.all(
    artwork.images.map(async (img, index) => {
      const stat = await statPrivateBytes(img.storageKey).catch(() => null);
      return {
        id: img.id,
        originalName: `Artwork photograph ${index + 1}`,
        createdAt: img.uploadedAt.toISOString(),
        sizeBytes: stat?.sizeBytes ?? null,
        previewUrl: createSignedFileUrl({
          userId: user.id,
          artworkId: artwork.id,
          kind: "image",
          fileId: img.id,
        }),
        hasPendingDuplicateFlag: img.duplicateFlags.length > 0,
      };
    })
  );

  const cert = artwork.certificates[0];
  let certificate: RegistrationDraftCertificateView | null = null;
  if (cert) {
    const stat = await statPrivateBytes(cert.storageKey).catch(() => null);
    certificate = {
      id: cert.id,
      originalName: "Supporting certificate",
      uploadedAt: cert.uploadedAt.toISOString(),
      sizeBytes: stat?.sizeBytes ?? null,
      previewUrl: createSignedFileUrl({
        userId: user.id,
        artworkId: artwork.id,
        kind: "certificate",
        fileId: cert.id,
      }),
    };
  }

  return {
    id: artwork.id,
    title: artwork.title === "__DRAFT__" ? "" : artwork.title,
    medium: artwork.medium === "__DRAFT__" ? "" : artwork.medium,
    creationDate: artwork.creationDate.getUTCFullYear() === 1970 ? "" : artwork.creationDate.toISOString().slice(0, 10),
    width: dims.width,
    height: dims.height,
    dimensionUnit: dims.dimensionUnit,
    priceAmount: artwork.priceAmountMinor !== null && artwork.priceCurrency && isSupportedCurrency(artwork.priceCurrency)
      ? formatMinorAmount(artwork.priceAmountMinor, artwork.priceCurrency as SupportedCurrency)
      : "",
    priceCurrency: artwork.priceCurrency && isSupportedCurrency(artwork.priceCurrency) ? artwork.priceCurrency : "",
    priceType: artwork.priceType ?? "",
    status: artwork.status,
    images,
    certificate,
  };
}

function draftFieldOrPlaceholder(value: string, placeholder: string): string {
  const t = value.trim();
  return t ? t : placeholder;
}

function parseDraftCreationDate(value: string): Date {
  const t = value.trim();
  if (!t) return new Date("1970-01-01T00:00:00.000Z");
  const d = new Date(t + "T00:00:00.000Z");
  if (Number.isNaN(d.getTime())) return new Date("1970-01-01T00:00:00.000Z");
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (d > todayUtc) return todayUtc;
  return d;
}

function parseDraftDimensions(width: string, height: string, unit: string): string {
  const w = width.trim();
  const h = height.trim();
  const u = unit === "in" ? "in" : "cm";
  const ok = (v: string) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0;
  if (ok(w) && ok(h)) return normalizeDimensions(w, h, u);
  return "0 × 0 cm";
}

export async function saveDraftArtwork(user: AuthenticatedUser, formData: FormData): Promise<{ artworkId: string }> {
  const profile = await requireArtist(user);
  const raw = {
    artworkId: getString(formData, "artworkId") || undefined,
    title: getString(formData, "title"),
    medium: getString(formData, "medium"),
    creationDate: getString(formData, "creationDate"),
    width: getString(formData, "width"),
    height: getString(formData, "height"),
    dimensionUnit: getString(formData, "dimensionUnit") || undefined,
    priceAmount: getString(formData, "priceAmount"),
    priceCurrency: getString(formData, "priceCurrency"),
    priceType: getString(formData, "priceType") || undefined,
  };
  const parsed = saveDraftSchema.safeParse(raw);
  if (!parsed.success) throw new ArtworkRegistrationError("INVALID_INPUT", "Please check the artwork details.");

  const data = parsed.data;
  const title = draftFieldOrPlaceholder(data.title ?? "", "__DRAFT__");
  const medium = draftFieldOrPlaceholder(data.medium ?? "", "__DRAFT__");
  const creationDate = parseDraftCreationDate(data.creationDate ?? "");
  const dimensions = parseDraftDimensions(data.width ?? "", data.height ?? "", data.dimensionUnit ?? "cm");
  const price = normalizeArtworkPriceInput(data);

  if (data.artworkId) {
    await getOwnedDraft(data.artworkId, profile.id);
    const updated = await prisma.artwork.update({
      where: { id: data.artworkId },
      data: { title, medium, creationDate, dimensions, priceAmountMinor: price.priceAmountMinor, priceCurrency: price.priceCurrency, priceType: price.priceType },
      select: { id: true },
    });
    return { artworkId: updated.id };
  }

  await assertCanCreateFirstArtwork(user, profile.id);

  const created = await prisma.artwork.create({
    data: {
      artistProfileId: profile.id,
      title,
      medium,
      creationDate,
      dimensions,
      status: "DRAFT",
      priceAmountMinor: price.priceAmountMinor,
      priceCurrency: price.priceCurrency,
      priceType: price.priceType,
    },
    select: { id: true },
  });
  return { artworkId: created.id };
}

export type UploadArtworkImageResult = {
  imageId: string;
  artworkId: string;
  sizeBytes: number;
  createdAt: string;
  previewUrl: string;
  hasPendingDuplicateFlag: boolean;
};

export async function uploadArtworkImage(user: AuthenticatedUser, formData: FormData): Promise<UploadArtworkImageResult> {
  const artworkId = getString(formData, "artworkId");
  if (!artworkId) throw new ArtworkRegistrationError("INVALID_INPUT", "Artwork draft is required.");
  const profile = await assertOwnedDraftForUpload(artworkId, user);
  const { bytes } = await readValidatedFile(formData.get("file"), ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, "Image");
  const cryptoHash = sha256Hex(bytes);
  const perceptualHash = computePerceptualHash(bytes);

  const stored = await storePrivateBytes(`artworks/${artworkId}/images`, bytes);
  try {
    const ipAddress = await getRequestIpAddress();
    const created = await prisma.$transaction(async (tx) => {
      const image = await tx.artworkImage.create({
        data: {
          artworkId,
          storageKey: stored.storageKey,
          cryptoHash,
          perceptualHash,
        },
        select: { id: true, uploadedAt: true },
      });

      let duplicateFlagCreated = false;
      // Compare against existing images by perceptual hash similarity.
      const candidates = await tx.artworkImage.findMany({
        where: { id: { not: image.id } },
        select: { id: true, perceptualHash: true },
      });
      for (const candidate of candidates) {
        const score = perceptualSimilarityScore(perceptualHash, candidate.perceptualHash);
        if (score >= SIMILARITY_THRESHOLD) {
          const existing = await tx.duplicateFlag.findFirst({
            where: {
              OR: [
                { artworkImageId: image.id, matchedImageId: candidate.id },
                { artworkImageId: candidate.id, matchedImageId: image.id },
              ],
            },
            select: { id: true },
          });
          if (!existing) {
            await tx.duplicateFlag.create({
              data: {
                artworkImageId: image.id,
                matchedImageId: candidate.id,
                similarityScore: score,
                reviewerVerdict: "PENDING",
              },
            });
            duplicateFlagCreated = true;
          }
        }
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "ARTWORK_IMAGE_UPLOADED",
          targetId: artworkId,
          ipAddress,
        },
      });

      return { image, duplicateFlagCreated };
    });
    void profile;
    const uploadedAt = created.image.uploadedAt ?? new Date();
    return {
      imageId: created.image.id,
      artworkId,
      sizeBytes: bytes.byteLength,
      createdAt: uploadedAt.toISOString(),
      previewUrl: createSignedFileUrl({
        userId: user.id,
        artworkId,
        kind: "image",
        fileId: created.image.id,
      }),
      hasPendingDuplicateFlag: created.duplicateFlagCreated,
    };
  } catch (e) {
    await deletePrivateBytes(stored.storageKey).catch(() => undefined);
    throw e;
  }
}

export async function removeArtworkImage(user: AuthenticatedUser, artworkId: string, imageId: string): Promise<void> {
  const profile = await assertOwnedDraftForUpload(artworkId, user);
  const image = await prisma.artworkImage.findUnique({ where: { id: imageId }, select: { id: true, artworkId: true, storageKey: true } });
  if (!image || image.artworkId !== artworkId) throw new ArtworkRegistrationError("NOT_FOUND", "Image not found.");
  const ipAddress = await getRequestIpAddress();
  await prisma.$transaction(async (tx) => {
    await tx.duplicateFlag.deleteMany({ where: { OR: [{ artworkImageId: imageId }, { matchedImageId: imageId }] } });
    await tx.artworkImage.delete({ where: { id: imageId } });
    await tx.auditLog.create({ data: { userId: user.id, action: "ARTWORK_IMAGE_REMOVED", targetId: artworkId, ipAddress } });
  });
  await deletePrivateBytes(image.storageKey).catch(() => undefined);
  void profile;
}

export type UploadCertificateResult = {
  certificateId: string;
  artworkId: string;
  sizeBytes: number;
  uploadedAt: string;
  previewUrl: string;
};

export async function uploadArtworkCertificate(user: AuthenticatedUser, formData: FormData): Promise<UploadCertificateResult> {
  const artworkId = getString(formData, "artworkId");
  if (!artworkId) throw new ArtworkRegistrationError("INVALID_INPUT", "Artwork draft is required.");
  await assertOwnedDraftForUpload(artworkId, user);
  const existing = await prisma.certificate.findFirst({ where: { artworkId }, select: { id: true } });
  if (existing) throw new ArtworkRegistrationError("CERTIFICATE_EXISTS", "Remove the existing certificate before uploading a new one.");

  const { bytes } = await readValidatedFile(formData.get("file"), ALLOWED_CERT_TYPES, MAX_CERT_BYTES, "Certificate");
  const fileHash = sha256Hex(bytes);
  const stored = await storePrivateBytes(`artworks/${artworkId}/certificates`, bytes);
  try {
    const ipAddress = await getRequestIpAddress();
    const created = await prisma.$transaction(async (tx) => {
      const cert = await tx.certificate.create({
        data: { artworkId, storageKey: stored.storageKey, fileHash },
        select: { id: true, uploadedAt: true },
      });
      await tx.auditLog.create({ data: { userId: user.id, action: "ARTWORK_CERTIFICATE_UPLOADED", targetId: artworkId, ipAddress } });
      return cert;
    });
    const uploadedAt = created.uploadedAt ?? new Date();
    return {
      certificateId: created.id,
      artworkId,
      sizeBytes: bytes.byteLength,
      uploadedAt: uploadedAt.toISOString(),
      previewUrl: createSignedFileUrl({
        userId: user.id,
        artworkId,
        kind: "certificate",
        fileId: created.id,
      }),
    };
  } catch (e) {
    await deletePrivateBytes(stored.storageKey).catch(() => undefined);
    throw e;
  }
}

export async function replaceArtworkCertificate(user: AuthenticatedUser, formData: FormData): Promise<UploadCertificateResult> {
  const artworkId = getString(formData, "artworkId");
  if (!artworkId) throw new ArtworkRegistrationError("INVALID_INPUT", "Artwork draft is required.");
  await assertOwnedDraftForUpload(artworkId, user);

  const { bytes } = await readValidatedFile(formData.get("file"), ALLOWED_CERT_TYPES, MAX_CERT_BYTES, "Certificate");
  const fileHash = sha256Hex(bytes);
  const stored = await storePrivateBytes(`artworks/${artworkId}/certificates`, bytes);

  let oldStorageKeys: string[] = [];
  try {
    const ipAddress = await getRequestIpAddress();
    const created = await prisma.$transaction(async (tx) => {
      const existingCerts = await tx.certificate.findMany({
        where: { artworkId },
        select: { id: true, storageKey: true },
      });
      oldStorageKeys = existingCerts.map((c) => c.storageKey);
      if (existingCerts.length > 0) {
        await tx.certificate.deleteMany({ where: { artworkId } });
      }
      const cert = await tx.certificate.create({
        data: { artworkId, storageKey: stored.storageKey, fileHash },
        select: { id: true, uploadedAt: true },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: existingCerts.length > 0 ? "ARTWORK_CERTIFICATE_REPLACED" : "ARTWORK_CERTIFICATE_UPLOADED",
          targetId: artworkId,
          ipAddress,
        },
      });
      return cert;
    });

    for (const oldKey of oldStorageKeys) {
      await deletePrivateBytes(oldKey).catch(() => undefined);
    }

    const uploadedAt = created.uploadedAt ?? new Date();
    return {
      certificateId: created.id,
      artworkId,
      sizeBytes: bytes.byteLength,
      uploadedAt: uploadedAt.toISOString(),
      previewUrl: createSignedFileUrl({
        userId: user.id,
        artworkId,
        kind: "certificate",
        fileId: created.id,
      }),
    };
  } catch (e) {
    await deletePrivateBytes(stored.storageKey).catch(() => undefined);
    throw e;
  }
}

export async function removeArtworkCertificate(user: AuthenticatedUser, artworkId: string, certificateId: string): Promise<void> {
  await assertOwnedDraftForUpload(artworkId, user);
  const cert = await prisma.certificate.findUnique({ where: { id: certificateId }, select: { id: true, artworkId: true, storageKey: true } });
  if (!cert || cert.artworkId !== artworkId) throw new ArtworkRegistrationError("NOT_FOUND", "Certificate not found.");
  const ipAddress = await getRequestIpAddress();
  await prisma.$transaction(async (tx) => {
    await tx.certificate.delete({ where: { id: certificateId } });
    await tx.auditLog.create({ data: { userId: user.id, action: "ARTWORK_CERTIFICATE_REMOVED", targetId: artworkId, ipAddress } });
  });
  await deletePrivateBytes(cert.storageKey).catch(() => undefined);
}

export type SubmitArtworkResult = { artworkId: string; title: string; status: "PENDING_VERIFICATION"; submittedAt: string };

export async function submitArtworkForVerification(user: AuthenticatedUser, formData: FormData): Promise<SubmitArtworkResult> {
  const profile = await requireArtist(user);
  const artworkId = getString(formData, "artworkId");
  if (!artworkId) throw new ArtworkRegistrationError("INVALID_INPUT", "Artwork draft is required.");
  const submissionConfirmed = getString(formData, "submissionConfirmed") === "true";
  if (!submissionConfirmed) {
    throw new ArtworkRegistrationError("INVALID_INPUT", "Please confirm the submission declaration before submitting.");
  }

  const raw = {
    title: getString(formData, "title"),
    medium: getString(formData, "medium"),
    creationDate: getString(formData, "creationDate"),
    width: getString(formData, "width"),
    height: getString(formData, "height"),
    dimensionUnit: getString(formData, "dimensionUnit"),
    priceAmount: getString(formData, "priceAmount"),
    priceCurrency: getString(formData, "priceCurrency"),
    priceType: getString(formData, "priceType") || undefined,
  };
  const parsed = artworkDetailsSchema.safeParse(raw);
  if (!parsed.success) throw new ArtworkRegistrationError("INVALID_INPUT", "Please complete all required artwork details before submitting.");
  const details = parsed.data;
  const creationDate = parseCreationDate(details.creationDate);
  const dimensions = normalizeDimensions(details.width, details.height, details.dimensionUnit);
  const price = normalizeArtworkPriceInput(details);

  await assertCanSubmitFirstArtwork(user, profile.id);

  const ipAddress = await getRequestIpAddress();
  const result = await prisma.$transaction(async (tx) => {
    const artwork = await tx.artwork.findUnique({
      where: { id: artworkId },
      select: { id: true, artistProfileId: true, status: true, _count: { select: { images: true } } },
    });
    if (!artwork || artwork.artistProfileId !== profile.id) throw new ArtworkRegistrationError("NOT_FOUND", "Artwork draft not found.");
    if (artwork.status !== "DRAFT") throw new ArtworkRegistrationError("NOT_DRAFT", "This artwork has already been submitted.");
    if (artwork._count.images < 1) throw new ArtworkRegistrationError("IMAGE_REQUIRED", "At least one artwork image is required before submission.");

    const updated = await tx.artwork.update({
      where: { id: artworkId },
      data: {
        title: details.title,
        medium: details.medium,
        creationDate,
        dimensions,
        priceAmountMinor: price.priceAmountMinor,
        priceCurrency: price.priceCurrency,
        priceType: price.priceType,
        status: "PENDING_VERIFICATION",
      },
      select: { id: true, title: true, status: true },
    });

    const existingOwner = await tx.ownershipRecord.findFirst({
      where: { artworkId },
      select: { id: true },
    });
    if (!existingOwner) {
      await tx.ownershipRecord.create({
        data: {
          artworkId,
          ownerId: user.id,
          endedAt: null,
        },
      });
    }

    await tx.auditLog.create({
      data: { userId: user.id, action: "ARTWORK_SUBMITTED_FOR_VERIFICATION", targetId: artworkId, ipAddress },
    });

    return updated;
  });

  return { artworkId: result.id, title: result.title, status: "PENDING_VERIFICATION", submittedAt: new Date().toISOString() };
}
