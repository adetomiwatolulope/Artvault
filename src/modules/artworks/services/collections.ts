import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { ArtworkStatus, Prisma } from "@prisma/client";

export const COLLECTION_STATUSES = ["DRAFT", "PENDING_VERIFICATION", "VERIFIED", "DISPUTED"] as const;
export type CollectionStatus = (typeof COLLECTION_STATUSES)[number];

export type CollectionSort = "recent" | "oldest" | "title_asc" | "title_desc";

export type CollectionQuery = {
  q?: string;
  status?: CollectionStatus | "ALL";
  sort?: CollectionSort;
  page?: number;
};

export type CollectionArtwork = {
  id: string;
  title: string;
  medium: string;
  dimensions: string;
  creationDate: Date;
  status: ArtworkStatus;
  createdAt: Date;
  imageCount: number;
};

export type CollectionResult = {
  artworks: CollectionArtwork[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: { all: number; draft: number; pending: number; verified: number; disputed: number };
};

const PAGE_SIZE = 12;

function normalizeSort(sort?: string): CollectionSort {
  if (sort === "oldest" || sort === "title_asc" || sort === "title_desc") return sort;
  return "recent";
}

function orderBy(sort: CollectionSort): Prisma.ArtworkOrderByWithRelationInput {
  switch (sort) {
    case "oldest": return { createdAt: "asc" };
    case "title_asc": return { title: "asc" };
    case "title_desc": return { title: "desc" };
    default: return { createdAt: "desc" };
  }
}

async function getArtistProfileId(userId: string): Promise<string | null> {
  const profile = await prisma.artistProfile.findUnique({ where: { userId }, select: { id: true } });
  return profile?.id ?? null;
}

export async function getCollectionsData(user: AuthenticatedUser, query: CollectionQuery): Promise<CollectionResult | { denied: true; reason: string }> {
  if (user.role === "SUPER_ADMIN") {
    return { denied: true, reason: "Super Admin accounts do not have artwork content access." };
  }

  let baseWhere: Prisma.ArtworkWhereInput;

  if (user.role === "ARTIST") {
    const artistProfileId = await getArtistProfileId(user.id);
    if (!artistProfileId) {
      return { artworks: [], total: 0, page: 1, pageSize: PAGE_SIZE, totalPages: 1, counts: { all: 0, draft: 0, pending: 0, verified: 0, disputed: 0 } };
    }
    baseWhere = { artistProfileId };
  } else if (user.role === "COLLECTOR") {
    baseWhere = {
      ownershipRecords: { some: { ownerId: user.id, endedAt: null } },
      status: { in: ["VERIFIED", "DISPUTED"] },
    };
  } else {
    // GALLERY and PLATFORM_REVIEWER do not have a personal artwork collection in current phase.
    return { denied: true, reason: user.role === "PLATFORM_REVIEWER" ? "Collections shows personal artwork records. Use verification workflows for review tasks." : "No personal artwork collection is available for this account role in the current phase." };
  }

  const q = (query.q ?? "").trim().slice(0, 120);
  const status = query.status && query.status !== "ALL" && COLLECTION_STATUSES.includes(query.status) ? query.status : "ALL";
  const sort = normalizeSort(query.sort);
  const requestedPage = Number.isFinite(query.page) && (query.page ?? 1) > 0 ? Math.floor(query.page as number) : 1;

  const where: Prisma.ArtworkWhereInput = { ...baseWhere };
  if (status !== "ALL") where.status = status;
  if (q) {
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
      {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { id: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  const countWhere = baseWhere;
  const [total, all, draft, pending, verified, disputed] = await Promise.all([
    prisma.artwork.count({ where }),
    prisma.artwork.count({ where: { ...countWhere } }),
    prisma.artwork.count({ where: { ...countWhere, status: "DRAFT" } }),
    prisma.artwork.count({ where: { ...countWhere, status: "PENDING_VERIFICATION" } }),
    prisma.artwork.count({ where: { ...countWhere, status: "VERIFIED" } }),
    prisma.artwork.count({ where: { ...countWhere, status: "DISPUTED" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const artworks = await prisma.artwork.findMany({
    where,
    orderBy: orderBy(sort),
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      title: true,
      medium: true,
      dimensions: true,
      creationDate: true,
      status: true,
      createdAt: true,
      _count: { select: { images: true } },
    },
  });

  return {
    artworks: artworks.map((a) => ({ ...a, imageCount: a._count.images })),
    total,
    page,
    pageSize: PAGE_SIZE,
    totalPages,
    counts: { all, draft, pending, verified, disputed },
  };
}
