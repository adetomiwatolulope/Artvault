import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { ArtworkStatus, Prisma, TransferStatus } from "@prisma/client";
import { initiateTransferSchema } from "@/modules/ownership/schemas";
import { createSignedFileUrl } from "@/lib/storage/signed-url";
import { getRequestIpAddress } from "@/lib/security/request-ip";
import { notifyTransferParticipants } from "@/modules/notifications/services/transfer";

export class TransferError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "TransferError";
    this.code = code;
  }
}

const ACTIVE_STATUSES = ["PENDING", "ACCEPTED_BY_CURRENT_OWNER", "ACCEPTED_BY_NEW_OWNER"] as const;
const ALL_TRANSFER_STATUSES = ["PENDING", "ACCEPTED_BY_CURRENT_OWNER", "ACCEPTED_BY_NEW_OWNER", "CONFIRMED", "FROZEN", "CANCELLED"] as const;

export type TransferTab = "all" | "sent" | "received" | "completed";
export type TransferSort = "newest" | "oldest";

export type TransferQuery = {
  tab?: TransferTab;
  q?: string;
  status?: TransferStatus | "ALL";
  sort?: TransferSort;
};

function requireTransferRole(user: AuthenticatedUser): void {
  if (user.role !== "ARTIST" && user.role !== "COLLECTOR") {
    throw new TransferError("FORBIDDEN", "Only artist and collector accounts can manage ownership transfers.");
  }
}

function isActiveStatus(status: string): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(status);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export type TransferListItem = {
  id: string;
  artworkId: string;
  artworkTitle: string;
  artworkMedium: string;
  artworkStatus: ArtworkStatus;
  thumbnailUrl: string | null;
  initiatorEmail: string;
  currentOwnerEmail: string | null;
  newOwnerEmail: string;
  status: TransferStatus;
  createdAt: Date;
  confirmedAt: Date | null;
  pendingAction: "current_owner" | "new_owner" | null;
};

export type TransferSummaryCounts = {
  pending: number;
  awaitingMyAcceptance: number;
  completed: number;
  frozen: number;
};

export type TransfersResult = {
  transfers: TransferListItem[];
  counts: TransferSummaryCounts;
  total: number;
};

const PAGE_SIZE = 50;

function normalizeTab(tab?: string): TransferTab {
  if (tab === "sent" || tab === "received" || tab === "completed") return tab;
  return "all";
}

function normalizeSort(sort?: string): TransferSort {
  return sort === "oldest" ? "oldest" : "newest";
}

function normalizeStatus(status?: string): TransferStatus | "ALL" {
  if (status && (ALL_TRANSFER_STATUSES as readonly string[]).includes(status)) {
    return status as TransferStatus;
  }
  return "ALL";
}

function buildScope(user: AuthenticatedUser) {
  return {
    OR: [
      { initiatorId: user.id },
      { newOwnerEmail: { equals: user.email, mode: "insensitive" as const } },
      { artwork: { ownershipRecords: { some: { ownerId: user.id } } } },
    ],
  };
}

function buildWhere(user: AuthenticatedUser, query: TransferQuery) {
  const tab = normalizeTab(query.tab);
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = normalizeStatus(query.status);

  let where: Prisma.TransferRequestWhereInput;

  if (tab === "sent") {
    where = { initiatorId: user.id };
  } else if (tab === "received") {
    where = { newOwnerEmail: { equals: user.email, mode: "insensitive" } };
  } else if (tab === "completed") {
    where = { AND: [buildScope(user), { status: "CONFIRMED" }] };
  } else {
    where = buildScope(user);
  }

  if (status !== "ALL") {
    where = { AND: [where, { status }] };
  }

  if (q) {
    where = {
      AND: [
        where,
        {
          OR: [
            { artwork: { title: { contains: q, mode: "insensitive" } } },
            { id: { contains: q, mode: "insensitive" } },
          ],
        },
      ],
    };
  }

  return where;
}

type TransferRow = {
  id: string;
  artworkId: string;
  newOwnerEmail: string;
  status: TransferStatus;
  createdAt: Date;
  confirmedAt: Date | null;
  initiator: { email: string };
  artwork: {
    id: string;
    title: string;
    medium: string;
    status: ArtworkStatus;
    artistProfile: { userId: string };
    images: { id: string }[];
    ownershipRecords: { ownerId: string; owner: { email: string } }[];
  };
};

async function mapTransferList(user: AuthenticatedUser, rows: TransferRow[]): Promise<TransferListItem[]> {
  return rows.map((row) => {
    const image = row.artwork.images[0] ?? null;
    const currentOwner = row.artwork.ownershipRecords[0] ?? null;
    const isOwningArtist = row.artwork.artistProfile?.userId === user.id;
    const isCurrentOwner = currentOwner?.ownerId === user.id;
    const canViewImage = user.role === "PLATFORM_REVIEWER" || isOwningArtist || isCurrentOwner;
    const thumbnailUrl =
      canViewImage && image ? createSignedFileUrl({ userId: user.id, artworkId: row.artworkId, kind: "image", fileId: image.id }) : null;

    let pendingAction: TransferListItem["pendingAction"] = null;
    if (isActiveStatus(row.status)) {
      const isNewOwner = user.email.toLowerCase() === row.newOwnerEmail.toLowerCase();
      if (isCurrentOwner && (row.status === "PENDING" || row.status === "ACCEPTED_BY_NEW_OWNER")) {
        pendingAction = "current_owner";
      } else if (isNewOwner && (row.status === "PENDING" || row.status === "ACCEPTED_BY_CURRENT_OWNER")) {
        pendingAction = "new_owner";
      }
    }

    return {
      id: row.id,
      artworkId: row.artworkId,
      artworkTitle: row.artwork.title,
      artworkMedium: row.artwork.medium,
      artworkStatus: row.artwork.status,
      thumbnailUrl,
      initiatorEmail: row.initiator.email,
      currentOwnerEmail: currentOwner?.owner?.email ?? null,
      newOwnerEmail: row.newOwnerEmail,
      status: row.status,
      createdAt: row.createdAt,
      confirmedAt: row.confirmedAt,
      pendingAction,
    };
  });
}

export async function getTransfersData(user: AuthenticatedUser, query: TransferQuery): Promise<TransfersResult | { denied: true; reason: string }> {
  if (user.role !== "ARTIST" && user.role !== "COLLECTOR") {
    return { denied: true, reason: "Ownership transfers are available to artist and collector accounts only." };
  }

  const scope = buildScope(user);
  const sort = normalizeSort(query.sort);
  const where = buildWhere(user, query);

  const select = {
    id: true,
    artworkId: true,
    newOwnerEmail: true,
    status: true,
    createdAt: true,
    confirmedAt: true,
    initiator: { select: { email: true } },
    artwork: {
      select: {
        id: true,
        title: true,
        medium: true,
        status: true,
        artistProfile: { select: { userId: true } },
        images: { orderBy: { uploadedAt: "asc" as const }, take: 1, select: { id: true } },
        ownershipRecords: { where: { endedAt: null }, take: 1, select: { ownerId: true, owner: { select: { email: true } } } },
      },
    },
  };

  const [rows, total, pending, awaitingCurrent, awaitingNew, completed, frozen] = await Promise.all([
    prisma.transferRequest.findMany({
      where,
      orderBy: { createdAt: sort === "newest" ? "desc" : "asc" },
      take: PAGE_SIZE,
      select,
    }),
    prisma.transferRequest.count({ where }),
    prisma.transferRequest.count({ where: { AND: [scope, { status: { in: [...ACTIVE_STATUSES] } }] } }),
    prisma.transferRequest.count({
      where: {
        AND: [
          scope,
          { newOwnerEmail: { equals: user.email, mode: "insensitive" } },
          { status: { in: ["PENDING", "ACCEPTED_BY_CURRENT_OWNER"] } },
        ],
      },
    }),
    prisma.transferRequest.count({
      where: {
        AND: [
          scope,
          { artwork: { ownershipRecords: { some: { ownerId: user.id, endedAt: null } } } },
          { status: { in: ["PENDING", "ACCEPTED_BY_NEW_OWNER"] } },
        ],
      },
    }),
    prisma.transferRequest.count({ where: { AND: [scope, { status: "CONFIRMED" }] } }),
    prisma.transferRequest.count({ where: { AND: [scope, { status: "FROZEN" }] } }),
  ]);

  return {
    transfers: await mapTransferList(user, rows),
    total,
    counts: {
      pending,
      awaitingMyAcceptance: awaitingCurrent + awaitingNew,
      completed,
      frozen,
    },
  };
}

export type TransferableArtwork = {
  id: string;
  title: string;
  medium: string;
  status: ArtworkStatus;
  thumbnailUrl: string | null;
};

export async function getTransferableArtworks(user: AuthenticatedUser): Promise<TransferableArtwork[]> {
  if (user.role !== "ARTIST" && user.role !== "COLLECTOR") return [];

  const records = await prisma.ownershipRecord.findMany({
    where: { ownerId: user.id, endedAt: null, artwork: { status: { in: ["VERIFIED", "DISPUTED"] } } },
    select: {
      artwork: {
        select: {
          id: true,
          title: true,
          medium: true,
          status: true,
          images: { orderBy: { uploadedAt: "asc" as const }, take: 1, select: { id: true } },
        },
      },
    },
    orderBy: { startedAt: "desc" },
  });

  return records.map((r) => {
    const image = r.artwork.images[0] ?? null;
    return {
      id: r.artwork.id,
      title: r.artwork.title,
      medium: r.artwork.medium,
      status: r.artwork.status,
      thumbnailUrl: image ? createSignedFileUrl({ userId: user.id, artworkId: r.artwork.id, kind: "image", fileId: image.id }) : null,
    };
  });
}

export async function initiateTransfer(
  user: AuthenticatedUser,
  input: { artworkId: string; newOwnerEmail: string }
): Promise<{ transferId: string; status: TransferStatus }> {
  requireTransferRole(user);

  const parsed = initiateTransferSchema.safeParse(input);
  if (!parsed.success) {
    throw new TransferError("INVALID_INPUT", "Please check the artwork and new owner details.");
  }

  const artworkId = parsed.data.artworkId;
  const newOwnerEmail = normalizeEmail(parsed.data.newOwnerEmail);

  const recipient = await prisma.user.findFirst({
    where: { email: { equals: newOwnerEmail, mode: "insensitive" } },
    select: { id: true, email: true, role: true },
  });
  if (!recipient) {
    throw new TransferError("INVALID_RECIPIENT", "No eligible ArtVault account matches this email address.");
  }
  if (recipient.role !== "ARTIST" && recipient.role !== "COLLECTOR") {
    throw new TransferError("INVALID_RECIPIENT", "The intended new owner must be an artist or collector account.");
  }
  if (recipient.id === user.id) {
    throw new TransferError("SELF_TRANSFER", "You cannot transfer an artwork to yourself.");
  }

  const artwork = await prisma.artwork.findFirst({
    where: { id: artworkId },
    select: {
      id: true,
      title: true,
      status: true,
      ownershipRecords: { where: { endedAt: null }, take: 1, select: { id: true, ownerId: true } },
    },
  });
  if (!artwork) throw new TransferError("NOT_FOUND", "Artwork not found.");
  if (artwork.status !== "VERIFIED" && artwork.status !== "DISPUTED") {
    throw new TransferError("NOT_ELIGIBLE", "Only verified or disputed artworks can be transferred.");
  }
  const currentOwnerRecord = artwork.ownershipRecords[0];
  if (!currentOwnerRecord || currentOwnerRecord.ownerId !== user.id) {
    throw new TransferError("NOT_OWNER", "Only the current registered owner can initiate a transfer.");
  }

  const ipAddress = await getRequestIpAddress();

  const result = await prisma.$transaction(async (tx) => {
    const active = await tx.transferRequest.findMany({
      where: { artworkId, status: { in: [...ACTIVE_STATUSES] } },
      select: { id: true, newOwnerEmail: true },
    });

    const duplicate = active.some((t) => t.newOwnerEmail.toLowerCase() === newOwnerEmail);
    if (duplicate) {
      throw new TransferError("DUPLICATE_PENDING", "A transfer request to this recipient is already pending.");
    }

    // PR-OWN-003: a second claim on an artwork with a pending claim freezes both.
    const conflicting = active.filter((t) => t.newOwnerEmail.toLowerCase() !== newOwnerEmail);
    const isConflict = conflicting.length > 0;

    if (isConflict) {
      await tx.transferRequest.updateMany({
        where: { id: { in: conflicting.map((c) => c.id) } },
        data: { status: "FROZEN" },
      });
    }

    const created = await tx.transferRequest.create({
      data: {
        artworkId,
        initiatorId: user.id,
        newOwnerEmail: recipient.email,
        status: isConflict ? "FROZEN" : "PENDING",
        feeAmountKobo: 0, // Phase 1: no transfer fee. Fees are a Phase 3 billing concern.
      },
      select: { id: true, status: true },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: isConflict ? "TRANSFER_REQUEST_FROZEN" : "TRANSFER_REQUEST_INITIATED",
        targetId: created.id,
        ipAddress,
      },
    });

    return created;
  });

  await notifyTransferParticipants({
    kind: result.status === "FROZEN" ? "frozen" : "initiated",
    artworkTitle: artwork.title,
    initiatorId: user.id,
    initiatorEmail: user.email,
    newOwnerId: recipient.id,
    newOwnerEmail: recipient.email,
    transferId: result.id,
  });

  return { transferId: result.id, status: result.status };
}

type TransferWithContext = {
  id: string;
  artworkId: string;
  initiatorId: string;
  newOwnerEmail: string;
  status: TransferStatus;
  artwork: { title: string };
  currentOwnerId: string | null;
};

async function loadTransferWithContext(transferId: string): Promise<TransferWithContext> {
  const transfer = await prisma.transferRequest.findUnique({
    where: { id: transferId },
    select: {
      id: true,
      artworkId: true,
      initiatorId: true,
      newOwnerEmail: true,
      status: true,
      artwork: {
        select: {
          title: true,
          ownershipRecords: { where: { endedAt: null }, take: 1, select: { ownerId: true } },
        },
      },
    },
  });
  if (!transfer) throw new TransferError("NOT_FOUND", "Transfer request not found.");
  return {
    id: transfer.id,
    artworkId: transfer.artworkId,
    initiatorId: transfer.initiatorId,
    newOwnerEmail: transfer.newOwnerEmail,
    status: transfer.status,
    artwork: { title: transfer.artwork.title },
    currentOwnerId: transfer.artwork.ownershipRecords[0]?.ownerId ?? null,
  };
}

export async function acceptTransfer(user: AuthenticatedUser, transferId: string): Promise<{ status: TransferStatus }> {
  requireTransferRole(user);

  const transfer = await loadTransferWithContext(transferId);

  if (transfer.status === "FROZEN") {
    throw new TransferError("FROZEN", "This transfer is frozen pending review and cannot be accepted.");
  }
  if (transfer.status === "CANCELLED") {
    throw new TransferError("CANCELLED", "This transfer request has been cancelled.");
  }
  if (transfer.status === "CONFIRMED") {
    throw new TransferError("ALREADY_CONFIRMED", "This transfer has already been confirmed.");
  }

  const isCurrentOwner = transfer.currentOwnerId === user.id;
  const isNewOwner = user.email.toLowerCase() === transfer.newOwnerEmail.toLowerCase();

  if (!isCurrentOwner && !isNewOwner) {
    throw new TransferError("FORBIDDEN", "You are not a party to this transfer request.");
  }

  const alreadyAcceptedByMe =
    (isCurrentOwner && transfer.status === "ACCEPTED_BY_CURRENT_OWNER") ||
    (isNewOwner && transfer.status === "ACCEPTED_BY_NEW_OWNER");

  if (alreadyAcceptedByMe) {
    return { status: transfer.status };
  }

  // The other party has already accepted → finalize.
  const canFinalize =
    (isCurrentOwner && transfer.status === "ACCEPTED_BY_NEW_OWNER") ||
    (isNewOwner && transfer.status === "ACCEPTED_BY_CURRENT_OWNER");

  if (canFinalize) {
    return finalizeTransfer(user, transfer);
  }

  // Otherwise record this party's acceptance.
  const nextStatus = isCurrentOwner ? "ACCEPTED_BY_CURRENT_OWNER" : "ACCEPTED_BY_NEW_OWNER";

  const ipAddress = await getRequestIpAddress();
  const updated = await prisma.transferRequest.updateMany({
    where: { id: transfer.id, status: "PENDING" },
    data: { status: nextStatus },
  });
  if (updated.count !== 1) {
    throw new TransferError("TRANSFER_STATE_CHANGED", "The transfer state changed. Please refresh and try again.");
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: nextStatus === "ACCEPTED_BY_CURRENT_OWNER" ? "TRANSFER_ACCEPTED_BY_CURRENT_OWNER" : "TRANSFER_ACCEPTED_BY_NEW_OWNER",
      targetId: transfer.id,
      ipAddress,
    },
  });

  const newOwner = await prisma.user.findFirst({
    where: { email: { equals: transfer.newOwnerEmail, mode: "insensitive" } },
    select: { id: true, email: true },
  });

  await notifyTransferParticipants({
    kind: nextStatus === "ACCEPTED_BY_CURRENT_OWNER" ? "accepted_by_current_owner" : "accepted_by_new_owner",
    artworkTitle: transfer.artwork.title,
    initiatorId: transfer.initiatorId,
    initiatorEmail: (await prisma.user.findUnique({ where: { id: transfer.initiatorId }, select: { email: true } }))?.email ?? transfer.initiatorId,
    newOwnerId: newOwner?.id ?? null,
    newOwnerEmail: transfer.newOwnerEmail,
    transferId: transfer.id,
  });

  return { status: nextStatus as TransferStatus };
}

async function finalizeTransfer(
  user: AuthenticatedUser,
  transfer: TransferWithContext
): Promise<{ status: TransferStatus }> {
  const isCurrentOwner = transfer.currentOwnerId === user.id;

  const expectedStatus = isCurrentOwner ? "ACCEPTED_BY_NEW_OWNER" : "ACCEPTED_BY_CURRENT_OWNER";

  const newOwner = await prisma.user.findFirst({
    where: { email: { equals: transfer.newOwnerEmail, mode: "insensitive" } },
    select: { id: true, email: true },
  });
  if (!newOwner) {
    throw new TransferError("INVALID_RECIPIENT", "The intended new owner account could not be resolved.");
  }

  const ipAddress = await getRequestIpAddress();
  const confirmedAt = new Date();

  await prisma.$transaction(async (tx) => {
    const guard = await tx.transferRequest.updateMany({
      where: { id: transfer.id, status: expectedStatus },
      data: { status: "CONFIRMED", confirmedAt },
    });
    if (guard.count !== 1) {
      throw new TransferError("TRANSFER_STATE_CHANGED", "The transfer state changed. Please refresh and try again.");
    }

    await tx.ownershipRecord.updateMany({
      where: { artworkId: transfer.artworkId, endedAt: null },
      data: { endedAt: confirmedAt },
    });

    await tx.ownershipRecord.create({
      data: {
        artworkId: transfer.artworkId,
        ownerId: newOwner.id,
        endedAt: null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "TRANSFER_CONFIRMED",
        targetId: transfer.id,
        ipAddress,
      },
    });
  });

  await notifyTransferParticipants({
    kind: "confirmed",
    artworkTitle: transfer.artwork.title,
    initiatorId: transfer.initiatorId,
    initiatorEmail: (await prisma.user.findUnique({ where: { id: transfer.initiatorId }, select: { email: true } }))?.email ?? transfer.initiatorId,
    newOwnerId: newOwner.id,
    newOwnerEmail: transfer.newOwnerEmail,
    transferId: transfer.id,
  });

  return { status: "CONFIRMED" };
}

export async function cancelTransfer(user: AuthenticatedUser, transferId: string): Promise<{ status: TransferStatus }> {
  requireTransferRole(user);

  const transfer = await loadTransferWithContext(transferId);

  if (transfer.initiatorId !== user.id) {
    throw new TransferError("FORBIDDEN", "Only the initiating party can cancel this transfer request.");
  }
  if (!isActiveStatus(transfer.status)) {
    throw new TransferError("NOT_ACTIONABLE", "This transfer can no longer be cancelled.");
  }

  const ipAddress = await getRequestIpAddress();
  const updated = await prisma.transferRequest.updateMany({
    where: { id: transfer.id, status: { in: [...ACTIVE_STATUSES] } },
    data: { status: "CANCELLED" },
  });
  if (updated.count !== 1) {
    throw new TransferError("TRANSFER_STATE_CHANGED", "The transfer state changed. Please refresh and try again.");
  }

  await prisma.auditLog.create({
    data: { userId: user.id, action: "TRANSFER_CANCELLED", targetId: transfer.id, ipAddress },
  });

  const newOwner = await prisma.user.findFirst({
    where: { email: { equals: transfer.newOwnerEmail, mode: "insensitive" } },
    select: { id: true },
  });

  await notifyTransferParticipants({
    kind: "cancelled",
    artworkTitle: transfer.artwork.title,
    initiatorId: transfer.initiatorId,
    initiatorEmail: user.email,
    newOwnerId: newOwner?.id ?? null,
    newOwnerEmail: transfer.newOwnerEmail,
    transferId: transfer.id,
  });

  return { status: "CANCELLED" };
}

export async function markOwnershipPossiblyOutdated(user: AuthenticatedUser, ownershipRecordId: string): Promise<void> {
  requireTransferRole(user);

  const record = await prisma.ownershipRecord.findUnique({
    where: { id: ownershipRecordId },
    select: { id: true, ownerId: true, endedAt: true, possiblyOutdated: true },
  });
  if (!record) throw new TransferError("NOT_FOUND", "Ownership record not found.");
  if (record.ownerId !== user.id) {
    throw new TransferError("FORBIDDEN", "Only the current owner can mark their ownership record as possibly outdated.");
  }
  if (record.endedAt !== null) {
    throw new TransferError("NOT_ACTIONABLE", "This ownership record is no longer active.");
  }
  if (record.possiblyOutdated) {
    return;
  }

  const ipAddress = await getRequestIpAddress();
  await prisma.$transaction([
    prisma.ownershipRecord.update({
      where: { id: ownershipRecordId },
      data: { possiblyOutdated: true },
    }),
    prisma.auditLog.create({
      data: { userId: user.id, action: "OWNERSHIP_MARKED_POSSIBLY_OUTDATED", targetId: ownershipRecordId, ipAddress },
    }),
  ]);

  return;
}

export type TransferDetail = {
  id: string;
  artworkId: string;
  artworkTitle: string;
  artworkMedium: string;
  artworkDimensions: string;
  artworkStatus: ArtworkStatus;
  thumbnailUrl: string | null;
  initiatorEmail: string;
  currentOwnerEmail: string | null;
  currentOwnerId: string | null;
  activeOwnershipRecordId: string | null;
  newOwnerEmail: string;
  status: TransferStatus;
  createdAt: Date;
  confirmedAt: Date | null;
  acceptance: { currentOwner: boolean; newOwner: boolean };
  provenance: Array<{
    id: string;
    ownerEmail: string;
    startedAt: Date;
    endedAt: Date | null;
    possiblyOutdated: boolean;
  }>;
};

export async function getTransferDetail(user: AuthenticatedUser, transferId: string): Promise<TransferDetail | { denied: true; reason: string }> {
  if (user.role !== "ARTIST" && user.role !== "COLLECTOR") {
    return { denied: true, reason: "Ownership transfers are available to artist and collector accounts only." };
  }

  const transfer = await prisma.transferRequest.findUnique({
    where: { id: transferId },
    select: {
      id: true,
      artworkId: true,
      newOwnerEmail: true,
      status: true,
      createdAt: true,
      confirmedAt: true,
      initiator: { select: { id: true, email: true } },
      artwork: {
        select: {
          id: true,
          title: true,
          medium: true,
          dimensions: true,
          status: true,
          artistProfile: { select: { userId: true } },
          images: { orderBy: { uploadedAt: "asc" as const }, take: 1, select: { id: true } },
          ownershipRecords: {
            orderBy: { startedAt: "asc" },
            select: { id: true, ownerId: true, owner: { select: { email: true } }, startedAt: true, endedAt: true, possiblyOutdated: true },
          },
        },
      },
    },
  });

  if (!transfer) {
    return { denied: true, reason: "Transfer request not found." };
  }

  const isInitiator = transfer.initiator.id === user.id;
  const isNewOwner = user.email.toLowerCase() === transfer.newOwnerEmail.toLowerCase();
  const isOwnerParticipant = transfer.artwork.ownershipRecords.some((r) => r.ownerId === user.id);

  if (!isInitiator && !isNewOwner && !isOwnerParticipant) {
    return { denied: true, reason: "You are not authorized to view this transfer request." };
  }

  const active = transfer.artwork.ownershipRecords.find((r) => r.endedAt === null) ?? null;
  const isOwningArtist = transfer.artwork.artistProfile.userId === user.id;
  const canViewImage = isOwningArtist || active?.ownerId === user.id;
  const image = transfer.artwork.images[0] ?? null;

  const acceptance = {
    currentOwner:
      transfer.status === "ACCEPTED_BY_CURRENT_OWNER" ||
      transfer.status === "CONFIRMED",
    newOwner:
      transfer.status === "ACCEPTED_BY_NEW_OWNER" ||
      transfer.status === "CONFIRMED",
  };

  return {
    id: transfer.id,
    artworkId: transfer.artworkId,
    artworkTitle: transfer.artwork.title,
    artworkMedium: transfer.artwork.medium,
    artworkDimensions: transfer.artwork.dimensions,
    artworkStatus: transfer.artwork.status,
    thumbnailUrl: canViewImage && image ? createSignedFileUrl({ userId: user.id, artworkId: transfer.artworkId, kind: "image", fileId: image.id }) : null,
    initiatorEmail: transfer.initiator.email,
    currentOwnerEmail: active?.owner.email ?? null,
    currentOwnerId: active?.ownerId ?? null,
    activeOwnershipRecordId: active?.id ?? null,
    newOwnerEmail: transfer.newOwnerEmail,
    status: transfer.status,
    createdAt: transfer.createdAt,
    confirmedAt: transfer.confirmedAt,
    acceptance,
    provenance: transfer.artwork.ownershipRecords.map((r) => ({
      id: r.id,
      ownerEmail: r.owner.email,
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      possiblyOutdated: r.possiblyOutdated,
    })),
  };
}
