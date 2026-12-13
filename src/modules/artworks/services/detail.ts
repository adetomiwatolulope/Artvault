import "server-only";

import type { ArtworkStatus, DuplicateFlagVerdict } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { createSignedFileUrl } from "@/lib/storage/signed-url";

const artworkIdSchema = z.string().uuid();

export type ArtworkDetailAddendum = {
  id: string;
  note: string;
  createdAt: Date;
};

export type ArtworkDetailFlag = {
  id: string;
  similarityScore: number;
  verdict: DuplicateFlagVerdict;
  reviewedAt: Date | null;
  matchedArtworkId: string;
  matchedArtworkTitle: string;
  matchedArtistEmail: string | null;
};

export type ArtworkDetail = {
  id: string;
  title: string;
  medium: string;
  dimensions: string;
  creationDate: Date;
  status: ArtworkStatus;
  createdAt: Date;
  priceAmountMinor: number | null;
  priceCurrency: string | null;
  priceType: string | null;
  artistName: string;
  artistEmail: string;
  images: Array<{ id: string; url: string; uploadedAt: Date }>;
  certificates: Array<{ id: string; url: string | null; uploadedAt: Date; fileHash: string }>;
  canViewCertificates: boolean;
  provenance: Array<{ id: string; ownerEmail: string; startedAt: Date; endedAt: Date | null; possiblyOutdated: boolean }>;
  addenda: ArtworkDetailAddendum[];
  canAddAddendum: boolean;
  duplicateFlags: ArtworkDetailFlag[];
  showReviewNotes: boolean;
};

export async function getArtworkDetail(
  user: AuthenticatedUser,
  artworkId: string
): Promise<ArtworkDetail | { denied: true; reason: string }> {
  if (user.role === "SUPER_ADMIN") {
    return { denied: true, reason: "Super Admin accounts do not have artwork content access." };
  }

  const idParsed = artworkIdSchema.safeParse(artworkId);
  if (!idParsed.success) {
    return { denied: true, reason: "Artwork record not found." };
  }

  const artwork = await prisma.artwork.findUnique({
    where: { id: idParsed.data },
    select: {
      id: true,
      title: true,
      medium: true,
      dimensions: true,
      creationDate: true,
      status: true,
      createdAt: true,
      priceAmountMinor: true,
      priceCurrency: true,
      priceType: true,
      artistProfile: { select: { id: true, userId: true, fullName: true, user: { select: { email: true } } } },
      images: {
        orderBy: { uploadedAt: "asc" },
        select: {
          id: true,
          uploadedAt: true,
          duplicateFlags: {
            select: {
              id: true,
              similarityScore: true,
              reviewerVerdict: true,
              reviewedAt: true,
              matchedImage: {
                select: {
                  artwork: {
                    select: {
                      id: true,
                      title: true,
                      artistProfile: { select: { user: { select: { email: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      certificates: { orderBy: { uploadedAt: "asc" }, select: { id: true, uploadedAt: true, fileHash: true } },
      ownershipRecords: {
        orderBy: { startedAt: "asc" },
        select: { id: true, startedAt: true, endedAt: true, possiblyOutdated: true, owner: { select: { email: true } } },
      },
      addenda: { orderBy: { createdAt: "asc" }, select: { id: true, note: true, createdAt: true } },
    },
  });

  if (!artwork) {
    return { denied: true, reason: "Artwork record not found." };
  }

  const isOwningArtist = user.role === "ARTIST" && artwork.artistProfile.userId === user.id;
  const isReviewer = user.role === "PLATFORM_REVIEWER";
  const isPublicProvenance = artwork.status === "VERIFIED" || artwork.status === "DISPUTED";

  let isCurrentOwner = false;
  if (!isOwningArtist && !isReviewer && isPublicProvenance) {
    const record = await prisma.ownershipRecord.findFirst({
      where: { artworkId: artwork.id, ownerId: user.id, endedAt: null },
      select: { id: true },
    });
    isCurrentOwner = Boolean(record);
  }

  const allowed = isOwningArtist || isReviewer || isPublicProvenance;
  if (!allowed) {
    return { denied: true, reason: "You do not have permission to view this artwork record." };
  }

  const canViewCertificates = isOwningArtist || isReviewer || isCurrentOwner;
  const canReviewNotes = isOwningArtist || isReviewer;

  const duplicateFlags: ArtworkDetailFlag[] = canReviewNotes
    ? artwork.images.flatMap((image) =>
        image.duplicateFlags.map((flag) => ({
          id: flag.id,
          similarityScore: flag.similarityScore,
          verdict: flag.reviewerVerdict,
          reviewedAt: flag.reviewedAt,
          matchedArtworkId: flag.matchedImage.artwork.id,
          matchedArtworkTitle: flag.matchedImage.artwork.title,
          matchedArtistEmail: isReviewer ? flag.matchedImage.artwork.artistProfile.user.email : null,
        }))
      )
    : [];

  return {
    id: artwork.id,
    title: artwork.title,
    medium: artwork.medium,
    dimensions: artwork.dimensions,
    creationDate: artwork.creationDate,
    status: artwork.status,
    createdAt: artwork.createdAt,
    priceAmountMinor: artwork.priceAmountMinor,
    priceCurrency: artwork.priceCurrency,
    priceType: artwork.priceType,
    artistName: artwork.artistProfile.fullName,
    artistEmail: artwork.artistProfile.user.email,
    images: artwork.images.map((image) => ({
      id: image.id,
      url: createSignedFileUrl({ userId: user.id, artworkId: artwork.id, kind: "image", fileId: image.id }),
      uploadedAt: image.uploadedAt,
    })),
    certificates: artwork.certificates.map((certificate) => ({
      id: certificate.id,
      url: canViewCertificates
        ? createSignedFileUrl({ userId: user.id, artworkId: artwork.id, kind: "certificate", fileId: certificate.id })
        : null,
      uploadedAt: certificate.uploadedAt,
      fileHash: certificate.fileHash,
    })),
    canViewCertificates,
    provenance: artwork.ownershipRecords.map((record) => ({
      id: record.id,
      ownerEmail: record.owner.email,
      startedAt: record.startedAt,
      endedAt: record.endedAt,
      possiblyOutdated: record.possiblyOutdated,
    })),
    addenda: artwork.addenda,
    canAddAddendum: isOwningArtist && (artwork.status === "VERIFIED" || artwork.status === "DISPUTED"),
    duplicateFlags,
    showReviewNotes: canReviewNotes,
  };
}
