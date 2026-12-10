import "server-only";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const STORAGE_ROOT = path.join(process.cwd(), ".artvault-private-storage");

export type StoredFile = {
  storageKey: string;
  sizeBytes: number;
  sha256Hex: string;
};

function assertSafeStorageKey(storageKey: string): void {
  if (!/^[a-zA-Z0-9/_-]+$/.test(storageKey) || storageKey.includes("..")) {
    throw new Error("INVALID_STORAGE_KEY");
  }
}

function resolveStoragePath(storageKey: string): string {
  assertSafeStorageKey(storageKey);
  const full = path.resolve(STORAGE_ROOT, storageKey);
  const root = path.resolve(STORAGE_ROOT);
  if (!full.startsWith(root + path.sep)) throw new Error("INVALID_STORAGE_KEY");
  return full;
}

export async function storePrivateBytes(prefix: string, bytes: Uint8Array): Promise<StoredFile> {
  const safePrefix = prefix
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/\.{2,}/g, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
  const id = crypto.randomUUID();
  const storageKey = safePrefix ? `${safePrefix}/${id}` : id;
  const full = resolveStoragePath(storageKey);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes, { flag: "wx" });
  const sha256Hex = crypto.createHash("sha256").update(bytes).digest("hex");
  return { storageKey, sizeBytes: bytes.byteLength, sha256Hex };
}

export async function readPrivateBytes(storageKey: string): Promise<Uint8Array> {
  const full = resolveStoragePath(storageKey);
  const buf = await fs.readFile(full);
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

export async function deletePrivateBytes(storageKey: string): Promise<void> {
  const full = resolveStoragePath(storageKey);
  await fs.unlink(full).catch((e: unknown) => {
    if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "ENOENT") return;
    throw e;
  });
}

export async function statPrivateBytes(storageKey: string): Promise<{ sizeBytes: number } | null> {
  const full = resolveStoragePath(storageKey);
  try {
    const st = await fs.stat(full);
    return { sizeBytes: st.size };
  } catch (e: unknown) {
    if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "ENOENT") {
      return null;
    }
    throw e;
  }
}

export function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}
