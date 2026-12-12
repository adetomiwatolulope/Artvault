import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { readPrivateBytes, sha256Hex } from "@/lib/storage/private-storage";
import { type PrivateFileKind, verifySignedFileToken } from "@/lib/storage/signed-url";
import { getRequestIpAddress } from "@/lib/security/request-ip";

export class PrivateFileAccessError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function detectAllowedMimeType(bytes: Uint8Array): { mimeType: string; ext: string } | null {
  if (bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }
  if (bytes.byteLength >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mimeType: "image/png", ext: "png" };
  }
  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", ext: "webp" };
  }
  if (bytes.byteLength >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { mimeType: "application/pdf", ext: "pdf" };
  }
  return null;
}

export async function getAuthorizedPrivateFile(params: {
  user: AuthenticatedUser;
  artworkId: string;
  fileId: string;
  kind: PrivateFileKind;
  exp: number;
  sig: string;
}): Promise<{ bytes: Uint8Array; mimeType: string; filename: string }> {
  const { user, artworkId, fileId, kind, exp, sig } = params;

  if (user.role === "SUPER_ADMIN") {
    throw new PrivateFileAccessError(403, "FORBIDDEN", "Super Admin accounts cannot access artwork content.");
  }

  const tokenValid = verifySignedFileToken({
    userId: user.id,
    artworkId,
    kind,
    fileId,
    exp,
    sig,
  });
  if (!tokenValid) {
    throw new PrivateFileAccessError(403, "INVALID_OR_EXPIRED_URL", "File access token is invalid or expired.");
  }

  const artwork = await prisma.artwork.findUnique({
    where: { id: artworkId },
    select: {
      id: true,
      status: true,
      artistProfile: { select: { userId: true } },
    },
  });
  if (!artwork) {
    throw new PrivateFileAccessError(404, "NOT_FOUND", "Artwork not found.");
  }

  const isOwningArtist = user.role === "ARTIST" && artwork.artistProfile.userId === user.id;
  const isReviewer = user.role === "PLATFORM_REVIEWER";
  const isPublicProvenance = artwork.status === "VERIFIED" || artwork.status === "DISPUTED";

  let isCurrentOwner = false;
  if (!isOwningArtist && !isReviewer && isPublicProvenance) {
    const ownerRecord = await prisma.ownershipRecord.findFirst({
      where: { artworkId, ownerId: user.id, endedAt: null },
      select: { id: true },
    });
    isCurrentOwner = Boolean(ownerRecord);
  }

  if (kind === "image") {
    // Public provenance (PR-OWN-002): images of VERIFIED/DISPUTED artworks are
    // viewable by any authenticated user through a signed, short-lived URL.
    if (!isOwningArtist && !isReviewer && !isCurrentOwner && !isPublicProvenance) {
      throw new PrivateFileAccessError(403, "FORBIDDEN", "You do not have permission to access this file.");
    }
  } else {
    // Certificates remain restricted to the owning artist, reviewers, and the current owner.
    if (!isOwningArtist && !isReviewer && !isCurrentOwner) {
      throw new PrivateFileAccessError(403, "FORBIDDEN", "You do not have permission to access this file.");
    }
  }

  let storageKey: string;
  let expectedHash: string;

  if (kind === "image") {
    const image = await prisma.artworkImage.findUnique({
      where: { id: fileId },
      select: { id: true, artworkId: true, storageKey: true, cryptoHash: true },
    });
    if (!image || image.artworkId !== artworkId) {
      throw new PrivateFileAccessError(404, "NOT_FOUND", "Artwork image not found.");
    }
    storageKey = image.storageKey;
    expectedHash = image.cryptoHash;
  } else {
    const cert = await prisma.certificate.findUnique({
      where: { id: fileId },
      select: { id: true, artworkId: true, storageKey: true, fileHash: true },
    });
    if (!cert || cert.artworkId !== artworkId) {
      throw new PrivateFileAccessError(404, "NOT_FOUND", "Certificate not found.");
    }
    storageKey = cert.storageKey;
    expectedHash = cert.fileHash;
  }

  const bytes = await readPrivateBytes(storageKey);
  const actualHash = sha256Hex(bytes);
  if (actualHash !== expectedHash) {
    console.error("Private file integrity mismatch", { artworkId, fileId, kind });
    throw new PrivateFileAccessError(500, "INTEGRITY_MISMATCH", "File integrity verification failed.");
  }

  const detected = detectAllowedMimeType(bytes);
  if (!detected) {
    throw new PrivateFileAccessError(500, "UNRECOGNIZED_FILE", "Stored file format could not be verified.");
  }

  const ipAddress = await getRequestIpAddress();
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: kind === "image" ? "ARTWORK_IMAGE_ACCESSED" : "ARTWORK_CERTIFICATE_ACCESSED",
      targetId: artworkId,
      ipAddress,
    },
  });

  const filename =
    kind === "image"
      ? `artwork-${fileId.slice(0, 8)}.${detected.ext}`
      : `certificate-${fileId.slice(0, 8)}.${detected.ext}`;

  return { bytes, mimeType: detected.mimeType, filename };
}
