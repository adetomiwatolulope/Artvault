import "server-only";

import type { ArtworkStatus, DuplicateFlagVerdict, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { createSignedFileUrl } from "@/lib/storage/signed-url";
import { getRequestIpAddress } from "@/lib/security/request-ip";
import { notifyArtworkVerification } from "@/modules/notifications/services/verification";
import { duplicateVerdictSchema, artworkIdSchema, type DuplicateVerdictInput } from "@/modules/verification/schemas/review";

export class ReviewError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ReviewError";
    this.code = code;
  }
}

const PAGE_SIZE = 100;

export type ReviewQueueTab = "pending" | "duplicate_flags";

export type ReviewQueueQuery = {
  tab?: ReviewQueueTab;
  q?: string;
};

export type ReviewQueueItem = {
  id: string;
  title: string;
  medium: string;
  dimensions: string;
  status: ArtworkStatus;
  submittedAt: Date;
  artistName: string;
  artistEmail: string;
  thumbnailUrl: string | null;
  pendingFlagCount: number;
  confirmedFlagCount: number;
};

export type ReviewQueueResult = {
  items: ReviewQueueItem[];
  total: number;
  tab: ReviewQueueTab;
  q: string;
  counts: {
    pending: number;
    duplicateFlags: number;
    verified: number;
  };
};

function requireReviewer(user: AuthenticatedUser): void {
  if (user.role !== "PLATFORM_REVIEWER") {
    throw new ReviewError("FORBIDDEN", "Only platform reviewer accounts can review verification submissions.");
  }
}

function normalizeTab(tab?: string): ReviewQueueTab {
  return tab === "duplicate_flags" ? "duplicate_flags" : "pending";
}

export async function getReviewQueue(
  user: AuthenticatedUser,
  query: ReviewQueueQuery
): Promise<ReviewQueueResult | { denied: true; reason: string }> {
  if (user.role !== "PLATFORM_REVIEWER") {
    return { denied: true, reason: "The verification queue is available to platform reviewer accounts only." };
  }

  const tab = normalizeTab(query.tab);
  const q = (query.q ?? "").trim().slice(0, 120);

  const base: Prisma.ArtworkWhereInput = { status: "PENDING_VERIFICATION" };
  const tabWhere: Prisma.ArtworkWhereInput =
    tab === "duplicate_flags"
      ? { AND: [base, { images: { some: { duplicateFlags: { some: { reviewerVerdict: "PENDING" } } } } }] }
      : base;

  const where: Prisma.ArtworkWhereInput = q
    ? {
        AND: [
          tabWhere,
          {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { id: { contains: q, mode: "insensitive" } },
              { artistProfile: { fullName: { contains: q, mode: "insensitive" } } },
              { artistProfile: { user: { email: { contains: q, mode: "insensitive" } } } },
            ],
          },
        ],
      }
    : tabWhere;

  const [rows, pending, duplicateFlags, verified] = await Promise.all([
    prisma.artwork.findMany({
      where,
      orderBy: { createdAt: "asc" },
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        medium: true,
        dimensions: true,
        status: true,
        createdAt: true,
        artistProfile: { select: { fullName: true, user: { select: { email: true } } } },
        images: {
          orderBy: { uploadedAt: "asc" },
          select: { id: true, duplicateFlags: { select: { reviewerVerdict: true } } },
        },
      },
    }),
    prisma.artwork.count({ where: base }),
    prisma.artwork.count({
      where: { AND: [base, { images: { some: { duplicateFlags: { some: { reviewerVerdict: "PENDING" } } } } }] },
    }),
    prisma.artwork.count({ where: { status: "VERIFIED" } }),
  ]);

  const ids = rows.map((row) => row.id);
  const submissions =
    ids.length > 0
      ? await prisma.auditLog.findMany({
          where: { targetId: { in: ids }, action: "ARTWORK_SUBMITTED_FOR_VERIFICATION" },
          orderBy: { createdAt: "desc" },
          select: { targetId: true, createdAt: true },
        })
      : [];
  const submittedAtById = new Map<string, Date>();
  for (const entry of submissions) {
    if (!submittedAtById.has(entry.targetId)) submittedAtById.set(entry.targetId, entry.createdAt);
  }

  const items: ReviewQueueItem[] = rows.map((row) => {
    const flags = row.images.flatMap((image) => image.duplicateFlags);
    const firstImage = row.images[0] ?? null;
    return {
      id: row.id,
      title: row.title,
      medium: row.medium,
      dimensions: row.dimensions,
      status: row.status,
      submittedAt: submittedAtById.get(row.id) ?? row.createdAt,
      artistName: row.artistProfile.fullName,
      artistEmail: row.artistProfile.user.email,
      thumbnailUrl: firstImage
        ? createSignedFileUrl({ userId: user.id, artworkId: row.id, kind: "image", fileId: firstImage.id })
        : null,
      pendingFlagCount: flags.filter((flag) => flag.reviewerVerdict === "PENDING").length,
      confirmedFlagCount: flags.filter((flag) => flag.reviewerVerdict === "CONFIRMED_MATCH").length,
    };
  });

  return {
    items,
    total: tab === "duplicate_flags" ? duplicateFlags : pending,
    tab,
    q,
    counts: { pending, duplicateFlags, verified },
  };
}

export type ReviewDuplicateFlag = {
  id: string;
  similarityScore: number;
  verdict: DuplicateFlagVerdict;
  reviewedAt: Date | null;
  sourceImageId: string;
  matchedImageId: string;
  matchedArtworkId: string;
  matchedArtworkTitle: string;
  matchedArtistEmail: string;
};

export type ReviewDetail = {
  id: string;
  title: string;
  medium: string;
  dimensions: string;
  creationDate: Date;
  status: ArtworkStatus;
  createdAt: Date;
  submittedAt: Date | null;
  artistName: string;
  artistEmail: string;
  priceAmountMinor: number | null;
  priceCurrency: string | null;
  priceType: string | null;
  images: Array<{ id: string; url: string; uploadedAt: Date; cryptoHash: string; perceptualHash: string }>;
  certificates: Array<{ id: string; url: string; uploadedAt: Date; fileHash: string }>;
  provenance: Array<{ id: string; ownerEmail: string; startedAt: Date; endedAt: Date | null; possiblyOutdated: boolean }>;
  duplicateFlags: ReviewDuplicateFlag[];
  checks: {
    metadataComplete: boolean;
    imagePresent: boolean;
    duplicateCheckPassed: boolean;
    pendingFlagCount: number;
    confirmedFlagCount: number;
  };
  blockingReasons: string[];
  canApprove: boolean;
};

export async function getReviewDetail(
  user: AuthenticatedUser,
  artworkId: string
): Promise<ReviewDetail | { denied: true; reason: string }> {
  if (user.role !== "PLATFORM_REVIEWER") {
    return { denied: true, reason: "Review details are available to platform reviewer accounts only." };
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
      artistProfile: { select: { fullName: true, user: { select: { email: true } } } },
      images: {
        orderBy: { uploadedAt: "asc" },
        select: {
          id: true,
          uploadedAt: true,
          cryptoHash: true,
          perceptualHash: true,
          duplicateFlags: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              similarityScore: true,
              reviewerVerdict: true,
              reviewedAt: true,
              matchedImage: {
                select: {
                  id: true,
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
      certificates: {
        orderBy: { uploadedAt: "asc" },
        select: { id: true, uploadedAt: true, fileHash: true },
      },
      ownershipRecords: {
        orderBy: { startedAt: "asc" },
        select: { id: true, startedAt: true, endedAt: true, possiblyOutdated: true, owner: { select: { email: true } } },
      },
    },
  });

  if (!artwork) {
    return { denied: true, reason: "Artwork record not found." };
  }

  const submission = await prisma.auditLog.findFirst({
    where: { targetId: artwork.id, action: "ARTWORK_SUBMITTED_FOR_VERIFICATION" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  const duplicateFlags: ReviewDuplicateFlag[] = artwork.images.flatMap((image) =>
    image.duplicateFlags.map((flag) => ({
      id: flag.id,
      similarityScore: flag.similarityScore,
      verdict: flag.reviewerVerdict,
      reviewedAt: flag.reviewedAt,
      sourceImageId: image.id,
      matchedImageId: flag.matchedImage.id,
      matchedArtworkId: flag.matchedImage.artwork.id,
      matchedArtworkTitle: flag.matchedImage.artwork.title,
      matchedArtistEmail: flag.matchedImage.artwork.artistProfile.user.email,
    }))
  );

  const pendingFlagCount = duplicateFlags.filter((flag) => flag.verdict === "PENDING").length;
  const confirmedFlagCount = duplicateFlags.filter((flag) => flag.verdict === "CONFIRMED_MATCH").length;

  const metadataComplete =
    artwork.title.trim().length > 0 &&
    artwork.medium.trim().length > 0 &&
    artwork.dimensions.trim().length > 0 &&
    !Number.isNaN(artwork.creationDate.getTime());
  const imagePresent = artwork.images.length > 0;
  const duplicateCheckPassed = pendingFlagCount === 0 && confirmedFlagCount === 0;

  const blockingReasons: string[] = [];
  if (!metadataComplete) blockingReasons.push("Required artwork metadata is incomplete.");
  if (!imagePresent) blockingReasons.push("At least one artwork image is required.");
  if (pendingFlagCount > 0) blockingReasons.push(`Resolve ${pendingFlagCount} pending duplicate flag(s) before approval.`);
  if (confirmedFlagCount > 0) blockingReasons.push(`${confirmedFlagCount} confirmed duplicate match(es) block verification.`);
  if (artwork.status !== "PENDING_VERIFICATION") blockingReasons.push("This artwork is not awaiting verification.");

  return {
    id: artwork.id,
    title: artwork.title,
    medium: artwork.medium,
    dimensions: artwork.dimensions,
    creationDate: artwork.creationDate,
    status: artwork.status,
    createdAt: artwork.createdAt,
    submittedAt: submission?.createdAt ?? null,
    artistName: artwork.artistProfile.fullName,
    artistEmail: artwork.artistProfile.user.email,
    priceAmountMinor: artwork.priceAmountMinor,
    priceCurrency: artwork.priceCurrency,
    priceType: artwork.priceType,
    images: artwork.images.map((image) => ({
      id: image.id,
      url: createSignedFileUrl({ userId: user.id, artworkId: artwork.id, kind: "image", fileId: image.id }),
      uploadedAt: image.uploadedAt,
      cryptoHash: image.cryptoHash,
      perceptualHash: image.perceptualHash,
    })),
    certificates: artwork.certificates.map((certificate) => ({
      id: certificate.id,
      url: createSignedFileUrl({ userId: user.id, artworkId: artwork.id, kind: "certificate", fileId: certificate.id }),
      uploadedAt: certificate.uploadedAt,
      fileHash: certificate.fileHash,
    })),
    provenance: artwork.ownershipRecords.map((record) => ({
      id: record.id,
      ownerEmail: record.owner.email,
      startedAt: record.startedAt,
      endedAt: record.endedAt,
      possiblyOutdated: record.possiblyOutdated,
    })),
    duplicateFlags,
    checks: { metadataComplete, imagePresent, duplicateCheckPassed, pendingFlagCount, confirmedFlagCount },
    blockingReasons,
    canApprove: blockingReasons.length === 0,
  };
}

export async function resolveDuplicateFlag(
  user: AuthenticatedUser,
  input: DuplicateVerdictInput
): Promise<{ artworkId: string; verdict: DuplicateFlagVerdict }> {
  requireReviewer(user);

  const parsed = duplicateVerdictSchema.safeParse(input);
  if (!parsed.success) {
    throw new ReviewError("INVALID_INPUT", "Choose a valid reviewer verdict.");
  }
  const { flagId, verdict } = parsed.data;

  const flag = await prisma.duplicateFlag.findUnique({
    where: { id: flagId },
    select: {
      id: true,
      reviewerVerdict: true,
      artworkImage: {
        select: {
          artwork: {
            select: {
              id: true,
              title: true,
              artistProfile: { select: { userId: true } },
            },
          },
        },
      },
    },
  });
  if (!flag) throw new ReviewError("NOT_FOUND", "Duplicate flag not found.");
  if (flag.reviewerVerdict !== "PENDING") {
    throw new ReviewError("ALREADY_REVIEWED", "This duplicate flag already has a reviewer verdict.");
  }

  const artwork = flag.artworkImage.artwork;
  const ipAddress = await getRequestIpAddress();
  const reviewedAt = new Date();

  const updated = await prisma.duplicateFlag.updateMany({
    where: { id: flagId, reviewerVerdict: "PENDING" },
    data: { reviewerVerdict: verdict, reviewedById: user.id, reviewedAt },
  });
  if (updated.count !== 1) {
    throw new ReviewError("ALREADY_REVIEWED", "This duplicate flag already has a reviewer verdict.");
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: verdict === "CONFIRMED_MATCH" ? "DUPLICATE_FLAG_CONFIRMED_MATCH" : "DUPLICATE_FLAG_FALSE_POSITIVE",
      targetId: artwork.id,
      ipAddress,
    },
  });

  if (verdict === "CONFIRMED_MATCH") {
    try {
      await notifyArtworkVerification({
        kind: "duplicate_confirmed",
        artworkId: artwork.id,
        artworkTitle: artwork.title,
        recipientId: artwork.artistProfile.userId,
      });
    } catch (error) {
      console.error("Failed to notify artist about confirmed duplicate flag", error);
    }
  }

  return { artworkId: artwork.id, verdict };
}

export async function approveArtwork(
  user: AuthenticatedUser,
  artworkId: string
): Promise<{ artworkId: string; title: string; status: "VERIFIED" }> {
  requireReviewer(user);

  const idParsed = artworkIdSchema.safeParse(artworkId);
  if (!idParsed.success) throw new ReviewError("INVALID_INPUT", "Artwork record is required.");

  const ipAddress = await getRequestIpAddress();

  const result = await prisma.$transaction(async (tx) => {
    const artwork = await tx.artwork.findUnique({
      where: { id: idParsed.data },
      select: {
        id: true,
        title: true,
        status: true,
        medium: true,
        dimensions: true,
        creationDate: true,
        artistProfile: { select: { userId: true } },
        images: { select: { id: true, duplicateFlags: { select: { reviewerVerdict: true } } } },
      },
    });
    if (!artwork) throw new ReviewError("NOT_FOUND", "Artwork record not found.");
    if (artwork.status !== "PENDING_VERIFICATION") {
      throw new ReviewError("NOT_PENDING", "This artwork is not awaiting verification.");
    }

    const flags = artwork.images.flatMap((image) => image.duplicateFlags);
    const pendingFlags = flags.filter((flag) => flag.reviewerVerdict === "PENDING").length;
    const confirmedFlags = flags.filter((flag) => flag.reviewerVerdict === "CONFIRMED_MATCH").length;

    if (
      artwork.title.trim().length === 0 ||
      artwork.medium.trim().length === 0 ||
      artwork.dimensions.trim().length === 0 ||
      Number.isNaN(artwork.creationDate.getTime())
    ) {
      throw new ReviewError("METADATA_INCOMPLETE", "Required artwork metadata is incomplete.");
    }
    if (artwork.images.length === 0) {
      throw new ReviewError("IMAGE_REQUIRED", "At least one artwork image is required.");
    }
    if (pendingFlags > 0) {
      throw new ReviewError("DUPLICATE_REVIEW_PENDING", "Resolve all pending duplicate flags before approval.");
    }
    if (confirmedFlags > 0) {
      throw new ReviewError("DUPLICATE_MATCH_CONFIRMED", "Confirmed duplicate matches block verification.");
    }

    const updated = await tx.artwork.updateMany({
      where: { id: artwork.id, status: "PENDING_VERIFICATION" },
      data: { status: "VERIFIED" },
    });
    if (updated.count !== 1) {
      throw new ReviewError("STATE_CHANGED", "The artwork state changed. Please refresh and try again.");
    }

    await tx.auditLog.create({
      data: { userId: user.id, action: "ARTWORK_VERIFICATION_APPROVED", targetId: artwork.id, ipAddress },
    });

    return { artworkId: artwork.id, title: artwork.title, artistUserId: artwork.artistProfile.userId };
  });

  try {
    await notifyArtworkVerification({
      kind: "approved",
      artworkId: result.artworkId,
      artworkTitle: result.title,
      recipientId: result.artistUserId,
    });
  } catch (error) {
    console.error("Failed to notify artist about artwork verification", error);
  }

  return { artworkId: result.artworkId, title: result.title, status: "VERIFIED" };
}
