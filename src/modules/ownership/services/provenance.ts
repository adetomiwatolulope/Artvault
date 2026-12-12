import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { ArtworkStatus } from "@prisma/client";
import { createSignedFileUrl } from "@/lib/storage/signed-url";

export class ProvenanceError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ProvenanceError";
    this.code = code;
  }
}

export const PROVENANCE_HISTORY_PAGE_SIZE = 20;

function requireProvenanceRole(user: AuthenticatedUser): void {
  if (user.role === "SUPER_ADMIN") {
    throw new ProvenanceError("FORBIDDEN", "Super Admin accounts do not have artwork content access.");
  }
}

function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return "Registered account";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  const domainHead = domain.slice(0, dot > 0 ? dot : undefined);
  const tld = dot > 0 ? domain.slice(dot) : "";
  const localMask = local[0] + "•••";
  const domainMask = domainHead ? domainHead[0] + "•••" : "•••";
  return `${localMask}@${domainMask}${tld}`;
}

type UserNameSeed = {
  id: string;
  email: string;
  role: string;
  artistProfile: { fullName: string } | null;
  galleryProfile: { name: string } | null;
};

function displayNameFromSeed(seed: UserNameSeed): string {
  if (seed.role === "ARTIST" && seed.artistProfile?.fullName) return seed.artistProfile.fullName;
  if (seed.role === "GALLERY" && seed.galleryProfile?.name) return seed.galleryProfile.name;
  return maskEmail(seed.email);
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

async function resolveNameMap(userIds: string[], emails: string[]): Promise<Map<string, string>> {
  const [byId, byEmail] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: unique(userIds) } },
      select: { id: true, email: true, role: true, artistProfile: { select: { fullName: true } }, galleryProfile: { select: { name: true } } },
    }),
    prisma.user.findMany({
      where: { email: { in: unique(emails.map((e) => e.toLowerCase())) } },
      select: { id: true, email: true, role: true, artistProfile: { select: { fullName: true } }, galleryProfile: { select: { name: true } } },
    }),
  ]);

  const map = new Map<string, string>();
  for (const u of [...byId, ...byEmail]) {
    const name = displayNameFromSeed(u as UserNameSeed);
    map.set(u.id, name);
    map.set(u.email.toLowerCase(), name);
  }
  return map;
}

export type ProvenanceSearchResult = {
  id: string;
  title: string;
  medium: string;
  creationDate: Date;
  status: ArtworkStatus;
  thumbnailUrl: string | null;
};

export async function searchProvenanceArtworks(user: AuthenticatedUser, query: { q: string }): Promise<ProvenanceSearchResult[]> {
  requireProvenanceRole(user);

  const q = query.q.trim().slice(0, 120);
  if (!q) return [];

  const rows = await prisma.artwork.findMany({
    where: {
      status: { in: ["VERIFIED", "DISPUTED"] },
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { id: { contains: q, mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      title: true,
      medium: true,
      creationDate: true,
      status: true,
      images: { orderBy: { uploadedAt: "asc" as const }, take: 1, select: { id: true } },
    },
  });

  return rows.map((r) => {
    const image = r.images[0] ?? null;
    return {
      id: r.id,
      title: r.title,
      medium: r.medium,
      creationDate: r.creationDate,
      status: r.status,
      thumbnailUrl: image ? createSignedFileUrl({ userId: user.id, artworkId: r.id, kind: "image", fileId: image.id }) : null,
    };
  });
}

export type ProvenanceOwnershipEntry = {
  id: string;
  displayName: string;
  startedAt: Date;
  endedAt: Date | null;
  possiblyOutdated: boolean;
  current: boolean;
};

export type ProvenanceTransferEntry = {
  id: string;
  previousOwner: string;
  newOwner: string;
  confirmedAt: Date;
};

export type ProvenanceDuplicateEntry = {
  verdict: "PENDING" | "CONFIRMED_MATCH" | "FALSE_POSITIVE";
  reviewedAt: Date | null;
};

export type ProvenanceDetail = {
  artwork: {
    id: string;
    title: string;
    medium: string;
    dimensions: string;
    creationDate: Date;
    createdAt: Date;
    status: ArtworkStatus;
    thumbnailUrl: string | null;
  };
  currentOwnership: { displayName: string; startedAt: Date; possiblyOutdated: boolean } | null;
  currentOwnerUserId: string | null;
  ownershipHistory: ProvenanceOwnershipEntry[];
  ownershipTotal: number;
  ownershipPage: number;
  ownershipPageSize: number;
  ownershipTotalPages: number;
  transfers: ProvenanceTransferEntry[];
  duplicateFlags: ProvenanceDuplicateEntry[];
};

export async function getProvenanceDetail(
  user: AuthenticatedUser,
  artworkId: string,
  historyPage: number
): Promise<ProvenanceDetail | { denied: true; reason: string }> {
  try {
    requireProvenanceRole(user);
  } catch (e) {
    if (e instanceof ProvenanceError) return { denied: true, reason: e.message };
    throw e;
  }

  const artwork = await prisma.artwork.findUnique({
    where: { id: artworkId },
    select: {
      id: true,
      title: true,
      medium: true,
      dimensions: true,
      creationDate: true,
      createdAt: true,
      status: true,
      images: { orderBy: { uploadedAt: "asc" as const }, take: 1, select: { id: true } },
    },
  });

  if (!artwork || (artwork.status !== "VERIFIED" && artwork.status !== "DISPUTED")) {
    return { denied: true, reason: "This artwork is not available for public provenance viewing." };
  }

  const page = Number.isFinite(historyPage) && historyPage > 0 ? Math.floor(historyPage) : 1;
  const pageSize = PROVENANCE_HISTORY_PAGE_SIZE;

  const [ownershipTotal, ownershipPage, transfers, duplicateFlags] = await Promise.all([
    prisma.ownershipRecord.count({ where: { artworkId } }),
    prisma.ownershipRecord.findMany({
      where: { artworkId },
      orderBy: { startedAt: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, ownerId: true, startedAt: true, endedAt: true, possiblyOutdated: true },
    }),
    prisma.transferRequest.findMany({
      where: { artworkId, status: "CONFIRMED" },
      orderBy: { confirmedAt: "asc" },
      select: { id: true, initiatorId: true, newOwnerEmail: true, confirmedAt: true },
    }),
    prisma.duplicateFlag.findMany({
      where: {
        OR: [{ artworkImage: { artworkId } }, { matchedImage: { artworkId } }],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { reviewerVerdict: true, reviewedAt: true },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(ownershipTotal / pageSize));
  const currentPage = Math.min(page, totalPages);

  const ownerIds = ownershipPage.map((r) => r.ownerId);
  const initiatorIds = transfers.map((t) => t.initiatorId);
  const newOwnerEmails = transfers.map((t) => t.newOwnerEmail);

  const nameMap = await resolveNameMap([...ownerIds, ...initiatorIds], newOwnerEmails);

  const nameFor = (userId: string, email: string): string =>
    nameMap.get(userId) ?? nameMap.get(email.toLowerCase()) ?? maskEmail(email);

  const currentRecord = ownershipPage.find((r) => r.endedAt === null) ?? null;

  return {
    artwork: {
      id: artwork.id,
      title: artwork.title,
      medium: artwork.medium,
      dimensions: artwork.dimensions,
      creationDate: artwork.creationDate,
      createdAt: artwork.createdAt,
      status: artwork.status,
      thumbnailUrl: artwork.images[0]
        ? createSignedFileUrl({ userId: user.id, artworkId: artwork.id, kind: "image", fileId: artwork.images[0].id })
        : null,
    },
    currentOwnership: currentRecord
      ? {
          displayName: nameMap.get(currentRecord.ownerId) ?? "Registered account",
          startedAt: currentRecord.startedAt,
          possiblyOutdated: currentRecord.possiblyOutdated,
        }
      : null,
    currentOwnerUserId: currentRecord?.ownerId ?? null,
    ownershipHistory: ownershipPage.map((r) => ({
      id: r.id,
      displayName: nameMap.get(r.ownerId) ?? "Registered account",
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      possiblyOutdated: r.possiblyOutdated,
      current: r.endedAt === null,
    })),
    ownershipTotal,
    ownershipPage: currentPage,
    ownershipPageSize: pageSize,
    ownershipTotalPages: totalPages,
    transfers: transfers
      .filter((t): t is typeof t & { confirmedAt: Date } => t.confirmedAt !== null)
      .map((t) => ({
        id: t.id,
        previousOwner: nameFor(t.initiatorId, ""),
        newOwner: nameMap.get(t.newOwnerEmail.toLowerCase()) ?? maskEmail(t.newOwnerEmail),
        confirmedAt: t.confirmedAt,
      })),
    duplicateFlags: duplicateFlags.map((f) => ({
      verdict: f.reviewerVerdict,
      reviewedAt: f.reviewedAt,
    })),
  };
}
