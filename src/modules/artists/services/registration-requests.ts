import "server-only";

import type { RegistrationRequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { getRequestIpAddress } from "@/lib/security/request-ip";
import { notifyConsentParticipants } from "@/modules/notifications/services/consent";
import {
  consentResponseSchema,
  registrationRequestSchema,
  type ConsentResponseInput,
  type RegistrationRequestInput,
} from "@/modules/artists/schemas/registration-requests";

export class RegistrationRequestError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "RegistrationRequestError";
    this.code = code;
  }
}

export type ConsentRequestItem = {
  id: string;
  artistName: string;
  artistEmail: string;
  galleryName: string;
  proposedTitle: string;
  proposedMedium: string;
  proposedDimensions: string;
  proposedCreationDate: Date;
  status: RegistrationRequestStatus;
  createdAt: Date;
  respondedAt: Date | null;
  resultingArtworkId: string | null;
  resultingArtworkStatus: string | null;
};

export type ConsentRequestsData = {
  items: ConsentRequestItem[];
  counts: { pending: number; accepted: number; declined: number };
};

function parseProposedDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new RegistrationRequestError("INVALID_INPUT", "Proposed creation date is invalid.");
  }
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (date > todayUtc) {
    throw new RegistrationRequestError("INVALID_INPUT", "Proposed creation date cannot be in the future.");
  }
  return date;
}

export async function getConsentRequests(
  user: AuthenticatedUser
): Promise<ConsentRequestsData | { denied: true; reason: string }> {
  if (user.role !== "ARTIST" && user.role !== "GALLERY") {
    return { denied: true, reason: "Consent requests are available to artist and gallery accounts only." };
  }

  const where =
    user.role === "ARTIST"
      ? { artistProfile: { userId: user.id } }
      : { galleryProfile: { userId: user.id } };

  const rows = await prisma.registrationRequest.findMany({
    where,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      proposedTitle: true,
      proposedMedium: true,
      proposedDimensions: true,
      proposedCreationDate: true,
      status: true,
      createdAt: true,
      respondedAt: true,
      artistProfile: { select: { fullName: true, user: { select: { email: true } } } },
      galleryProfile: { select: { name: true } },
      resultingArtwork: { select: { id: true, status: true } },
    },
  });

  const items: ConsentRequestItem[] = rows.map((row) => ({
    id: row.id,
    artistName: row.artistProfile.fullName,
    artistEmail: row.artistProfile.user.email,
    galleryName: row.galleryProfile.name,
    proposedTitle: row.proposedTitle,
    proposedMedium: row.proposedMedium,
    proposedDimensions: row.proposedDimensions,
    proposedCreationDate: row.proposedCreationDate,
    status: row.status,
    createdAt: row.createdAt,
    respondedAt: row.respondedAt,
    resultingArtworkId: row.resultingArtwork?.id ?? null,
    resultingArtworkStatus: row.resultingArtwork?.status ?? null,
  }));

  return {
    items,
    counts: {
      pending: items.filter((item) => item.status === "PENDING").length,
      accepted: items.filter((item) => item.status === "ACCEPTED").length,
      declined: items.filter((item) => item.status === "DECLINED").length,
    },
  };
}

export async function createRegistrationRequest(
  user: AuthenticatedUser,
  input: RegistrationRequestInput
): Promise<{ requestId: string; artistName: string }> {
  if (user.role !== "GALLERY") {
    throw new RegistrationRequestError("FORBIDDEN", "Only gallery accounts can submit registration requests.");
  }

  const parsed = registrationRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new RegistrationRequestError("INVALID_INPUT", "Please complete all proposed artwork details.");
  }

  const galleryProfile = await prisma.galleryProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, name: true, userId: true },
  });
  if (!galleryProfile) {
    throw new RegistrationRequestError("PROFILE_MISSING", "Gallery profile not found.");
  }

  const artistEmail = parsed.data.artistEmail.trim().toLowerCase();
  const artist = await prisma.user.findFirst({
    where: { email: { equals: artistEmail, mode: "insensitive" }, role: "ARTIST" },
    select: {
      id: true,
      email: true,
      artistProfile: { select: { id: true, fullName: true } },
    },
  });
  if (!artist?.artistProfile) {
    throw new RegistrationRequestError("ARTIST_NOT_FOUND", "No artist account matches this email address.");
  }

  const proposedCreationDate = parseProposedDate(parsed.data.proposedCreationDate);

  const duplicate = await prisma.registrationRequest.findFirst({
    where: {
      galleryProfileId: galleryProfile.id,
      artistProfileId: artist.artistProfile.id,
      status: "PENDING",
      proposedTitle: { equals: parsed.data.proposedTitle, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new RegistrationRequestError("DUPLICATE_REQUEST", "A matching consent request is already pending.");
  }

  const ipAddress = await getRequestIpAddress();
  const request = await prisma.$transaction(async (tx) => {
    const created = await tx.registrationRequest.create({
      data: {
        galleryProfileId: galleryProfile.id,
        artistProfileId: artist.artistProfile!.id,
        proposedTitle: parsed.data.proposedTitle,
        proposedMedium: parsed.data.proposedMedium,
        proposedDimensions: parsed.data.proposedDimensions,
        proposedCreationDate,
        status: "PENDING",
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "REGISTRATION_REQUEST_CREATED",
        targetId: created.id,
        ipAddress,
      },
    });

    return created;
  });

  await notifyConsentParticipants({
    kind: "requested",
    artistName: artist.artistProfile.fullName,
    galleryName: galleryProfile.name,
    artworkTitle: parsed.data.proposedTitle,
    artistUserId: artist.id,
    galleryUserId: galleryProfile.userId,
    consentRequestId: request.id,
  });

  return { requestId: request.id, artistName: artist.artistProfile.fullName };
}

export async function acceptRegistrationRequest(
  user: AuthenticatedUser,
  input: ConsentResponseInput
): Promise<{ requestId: string; artworkId: string }> {
  if (user.role !== "ARTIST") {
    throw new RegistrationRequestError("FORBIDDEN", "Only the named artist can grant consent.");
  }

  const parsed = consentResponseSchema.safeParse(input);
  if (!parsed.success) {
    throw new RegistrationRequestError("INVALID_INPUT", "A valid consent request is required.");
  }

  const artistProfile = await prisma.artistProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, fullName: true },
  });
  if (!artistProfile) {
    throw new RegistrationRequestError("PROFILE_MISSING", "Artist profile not found.");
  }

  const ipAddress = await getRequestIpAddress();
  const respondedAt = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const request = await tx.registrationRequest.findUnique({
      where: { id: parsed.data.requestId },
      select: {
        id: true,
        artistProfileId: true,
        galleryProfileId: true,
        proposedTitle: true,
        proposedMedium: true,
        proposedDimensions: true,
        proposedCreationDate: true,
        status: true,
        artistProfile: { select: { fullName: true } },
        galleryProfile: { select: { name: true } },
      },
    });
    if (!request || request.artistProfileId !== artistProfile.id) {
      throw new RegistrationRequestError("NOT_FOUND", "Consent request not found.");
    }
    if (request.status !== "PENDING") {
      throw new RegistrationRequestError("NOT_PENDING", "This consent request has already been answered.");
    }

    const existingArtworkCount = await tx.artwork.count({ where: { artistProfileId: artistProfile.id } });
    if (existingArtworkCount === 0 && user.verificationStatus !== "PASSED") {
      throw new RegistrationRequestError(
        "IDENTITY_VERIFICATION_REQUIRED",
        "Identity verification must pass before your first artwork registration."
      );
    }

    const guarded = await tx.registrationRequest.updateMany({
      where: { id: request.id, status: "PENDING" },
      data: { status: "ACCEPTED", respondedAt },
    });
    if (guarded.count !== 1) {
      throw new RegistrationRequestError("STATE_CHANGED", "This consent request changed. Please refresh and try again.");
    }

    const artwork = await tx.artwork.create({
      data: {
        artistProfileId: artistProfile.id,
        registrationRequestId: request.id,
        title: request.proposedTitle,
        medium: request.proposedMedium,
        dimensions: request.proposedDimensions,
        creationDate: request.proposedCreationDate,
        status: "DRAFT",
      },
      select: { id: true },
    });

    await tx.consentGrant.create({
      data: {
        registrationRequestId: request.id,
        artistProfileId: artistProfile.id,
        galleryProfileId: request.galleryProfileId,
        accepted: true,
        createdAt: respondedAt,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "REGISTRATION_REQUEST_ACCEPTED",
        targetId: request.id,
        ipAddress,
      },
    });

    const galleryUser = await tx.galleryProfile.findUnique({
      where: { id: request.galleryProfileId },
      select: { userId: true },
    });

    return {
      artworkId: artwork.id,
      artistName: request.artistProfile.fullName,
      galleryName: request.galleryProfile.name,
      galleryUserId: galleryUser?.userId ?? null,
      artworkTitle: request.proposedTitle,
    };
  });

  if (result.galleryUserId) {
    await notifyConsentParticipants({
      kind: "accepted",
      artistName: result.artistName,
      galleryName: result.galleryName,
      artworkTitle: result.artworkTitle,
      artistUserId: user.id,
      galleryUserId: result.galleryUserId,
      consentRequestId: parsed.data.requestId,
    });
  }

  return { requestId: parsed.data.requestId, artworkId: result.artworkId };
}

export async function declineRegistrationRequest(
  user: AuthenticatedUser,
  input: ConsentResponseInput
): Promise<{ requestId: string }> {
  if (user.role !== "ARTIST") {
    throw new RegistrationRequestError("FORBIDDEN", "Only the named artist can respond to consent.");
  }

  const parsed = consentResponseSchema.safeParse(input);
  if (!parsed.success) {
    throw new RegistrationRequestError("INVALID_INPUT", "A valid consent request is required.");
  }

  const artistProfile = await prisma.artistProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, fullName: true },
  });
  if (!artistProfile) {
    throw new RegistrationRequestError("PROFILE_MISSING", "Artist profile not found.");
  }

  const ipAddress = await getRequestIpAddress();
  const respondedAt = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const request = await tx.registrationRequest.findUnique({
      where: { id: parsed.data.requestId },
      select: {
        id: true,
        artistProfileId: true,
        galleryProfileId: true,
        proposedTitle: true,
        status: true,
        artistProfile: { select: { fullName: true } },
        galleryProfile: { select: { name: true, userId: true } },
      },
    });
    if (!request || request.artistProfileId !== artistProfile.id) {
      throw new RegistrationRequestError("NOT_FOUND", "Consent request not found.");
    }
    if (request.status !== "PENDING") {
      throw new RegistrationRequestError("NOT_PENDING", "This consent request has already been answered.");
    }

    const guarded = await tx.registrationRequest.updateMany({
      where: { id: request.id, status: "PENDING" },
      data: { status: "DECLINED", respondedAt },
    });
    if (guarded.count !== 1) {
      throw new RegistrationRequestError("STATE_CHANGED", "This consent request changed. Please refresh and try again.");
    }

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "REGISTRATION_REQUEST_DECLINED",
        targetId: request.id,
        ipAddress,
      },
    });

    return {
      artistName: request.artistProfile.fullName,
      galleryName: request.galleryProfile.name,
      galleryUserId: request.galleryProfile.userId,
      artworkTitle: request.proposedTitle,
    };
  });

  await notifyConsentParticipants({
    kind: "declined",
    artistName: result.artistName,
    galleryName: result.galleryName,
    artworkTitle: result.artworkTitle,
    artistUserId: user.id,
    galleryUserId: result.galleryUserId,
    consentRequestId: parsed.data.requestId,
  });

  return { requestId: parsed.data.requestId };
}
