import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";

export type OverviewData = {
  totalArtworks: number;
  verifiedArtworks: number;
  pendingVerificationArtworks: number;
  draftArtworks: number;
  disputedArtworks: number;
  transfersAsInitiator: number;
  transfersAsOwnerParticipant: number;
  unreadNotifications: number;
  recentArtworks: Array<{
    id: string;
    title: string;
    medium: string;
    dimensions: string;
    creationDate: Date;
    status: "DRAFT" | "PENDING_VERIFICATION" | "VERIFIED" | "DISPUTED";
    createdAt: Date;
  }>;
  recentNotifications: Array<{
    id: string;
    template: string;
    channel: "EMAIL" | "IN_APP";
    createdAt: Date;
    sentAt: Date | null;
  }>;
};

export async function getOverviewData(user: AuthenticatedUser): Promise<OverviewData> {
  const [unreadNotifications, recentNotifications] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, sentAt: null } }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, template: true, channel: true, createdAt: true, sentAt: true },
    }),
  ]);

  if (user.role === "ARTIST") {
    const artistProfile = await prisma.artistProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!artistProfile) {
      return {
        totalArtworks: 0, verifiedArtworks: 0, pendingVerificationArtworks: 0, draftArtworks: 0, disputedArtworks: 0,
        transfersAsInitiator: 0, transfersAsOwnerParticipant: 0, unreadNotifications, recentNotifications, recentArtworks: [],
      };
    }

    const [totalArtworks, verifiedArtworks, pendingVerificationArtworks, draftArtworks, disputedArtworks, transfersAsInitiator, recentArtworks] = await Promise.all([
      prisma.artwork.count({ where: { artistProfileId: artistProfile.id } }),
      prisma.artwork.count({ where: { artistProfileId: artistProfile.id, status: "VERIFIED" } }),
      prisma.artwork.count({ where: { artistProfileId: artistProfile.id, status: "PENDING_VERIFICATION" } }),
      prisma.artwork.count({ where: { artistProfileId: artistProfile.id, status: "DRAFT" } }),
      prisma.artwork.count({ where: { artistProfileId: artistProfile.id, status: "DISPUTED" } }),
      prisma.transferRequest.count({ where: { initiatorId: user.id } }),
      prisma.artwork.findMany({
        where: { artistProfileId: artistProfile.id },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: { id: true, title: true, medium: true, dimensions: true, creationDate: true, status: true, createdAt: true },
      }),
    ]);

    return {
      totalArtworks, verifiedArtworks, pendingVerificationArtworks, draftArtworks, disputedArtworks,
      transfersAsInitiator, transfersAsOwnerParticipant: 0, unreadNotifications, recentNotifications, recentArtworks,
    };
  }

  if (user.role === "COLLECTOR") {
    const [transfersAsInitiator, ownedCount] = await Promise.all([
      prisma.transferRequest.count({ where: { initiatorId: user.id } }),
      prisma.ownershipRecord.count({ where: { ownerId: user.id, endedAt: null } }),
    ]);
    return {
      totalArtworks: ownedCount, verifiedArtworks: 0, pendingVerificationArtworks: 0, draftArtworks: 0, disputedArtworks: 0,
      transfersAsInitiator, transfersAsOwnerParticipant: 0, unreadNotifications, recentNotifications, recentArtworks: [],
    };
  }

  // PLATFORM_REVIEWER / SUPER_ADMIN / GALLERY - minimal real counts
  const [pendingVerificationArtworks, disputedArtworks] = await Promise.all([
    prisma.artwork.count({ where: { status: "PENDING_VERIFICATION" } }),
    prisma.artwork.count({ where: { status: "DISPUTED" } }),
  ]);
  // SUPER_ADMIN has no artwork content access; do not show counts as actionable content beyond zero-safe system context.
  if (user.role === "SUPER_ADMIN") {
    return {
      totalArtworks: 0, verifiedArtworks: 0, pendingVerificationArtworks: 0, draftArtworks: 0, disputedArtworks: 0,
      transfersAsInitiator: 0, transfersAsOwnerParticipant: 0, unreadNotifications, recentNotifications, recentArtworks: [],
    };
  }
  return {
    totalArtworks: 0, verifiedArtworks: 0, pendingVerificationArtworks, draftArtworks: 0, disputedArtworks,
    transfersAsInitiator: 0, transfersAsOwnerParticipant: 0, unreadNotifications, recentNotifications, recentArtworks: [],
  };
}
