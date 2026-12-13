import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { getRequestIpAddress } from "@/lib/security/request-ip";
import { artworkAddendumSchema } from "@/modules/artworks/schemas/addendum";

export class ArtworkAddendumError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ArtworkAddendumError";
    this.code = code;
  }
}

const artworkIdSchema = z.string().uuid();

/**
 * Verified artwork records are immutable (PR-ART-005). The owning artist adds a
 * linked clarification instead of editing core fields; the original record and
 * provenance stay intact.
 */
export async function addArtworkAddendum(
  user: AuthenticatedUser,
  input: { artworkId: string; note: string }
): Promise<{ addendumId: string; artworkId: string }> {
  if (user.role !== "ARTIST") {
    throw new ArtworkAddendumError("FORBIDDEN", "Only the owning artist can add a correction to a verified artwork.");
  }

  const idParsed = artworkIdSchema.safeParse(input.artworkId);
  if (!idParsed.success) throw new ArtworkAddendumError("INVALID_INPUT", "Artwork record is required.");

  const parsed = artworkAddendumSchema.safeParse({ note: input.note });
  if (!parsed.success) {
    throw new ArtworkAddendumError("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Addendum note is invalid.");
  }

  const profile = await prisma.artistProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!profile) throw new ArtworkAddendumError("FORBIDDEN", "Artist profile not found.");

  const artwork = await prisma.artwork.findUnique({
    where: { id: idParsed.data },
    select: { id: true, artistProfileId: true, status: true },
  });
  if (!artwork) throw new ArtworkAddendumError("NOT_FOUND", "Artwork record not found.");
  if (artwork.artistProfileId !== profile.id) {
    throw new ArtworkAddendumError("FORBIDDEN", "Only the owning artist can add a correction to this artwork.");
  }
  if (artwork.status !== "VERIFIED" && artwork.status !== "DISPUTED") {
    throw new ArtworkAddendumError("NOT_ELIGIBLE", "Addenda apply to verified or disputed artwork records only.");
  }

  const ipAddress = await getRequestIpAddress();

  const addendum = await prisma.$transaction(async (tx) => {
    const created = await tx.artworkAddendum.create({
      data: { artworkId: artwork.id, note: parsed.data.note },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: { userId: user.id, action: "ARTWORK_ADDENDUM_ADDED", targetId: artwork.id, ipAddress },
    });
    return created;
  });

  return { addendumId: addendum.id, artworkId: artwork.id };
}
