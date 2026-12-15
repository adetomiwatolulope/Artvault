import "server-only";

import crypto from "node:crypto";

export type PrivateFileKind = "image" | "certificate";

const DEFAULT_TTL_SECONDS = 120;

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set");
  }
  return secret;
}

function buildPayload(params: {
  userId: string;
  artworkId: string;
  kind: PrivateFileKind;
  fileId: string;
  exp: number;
}): string {
  return `${params.userId}:${params.artworkId}:${params.kind}:${params.fileId}:${params.exp}`;
}

function signPayload(payload: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("base64url");
}

export function createSignedFileUrl(params: {
  userId: string;
  artworkId: string;
  kind: PrivateFileKind;
  fileId: string;
  ttlSeconds?: number;
}): string {
  const ttl = params.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload = buildPayload({
    userId: params.userId,
    artworkId: params.artworkId,
    kind: params.kind,
    fileId: params.fileId,
    exp,
  });
  const sig = signPayload(payload);
  return `/api/artworks/${encodeURIComponent(params.artworkId)}/files/${encodeURIComponent(params.fileId)}?kind=${params.kind}&exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

export function verifySignedFileToken(params: {
  userId: string;
  artworkId: string;
  kind: PrivateFileKind;
  fileId: string;
  exp: number;
  sig: string;
  nowSeconds?: number;
}): boolean {
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(params.exp) || params.exp < now) return false;
  if (!params.sig) return false;
  const expected = signPayload(
    buildPayload({
      userId: params.userId,
      artworkId: params.artworkId,
      kind: params.kind,
      fileId: params.fileId,
      exp: params.exp,
    })
  );
  const a = Buffer.from(expected);
  const b = Buffer.from(params.sig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
