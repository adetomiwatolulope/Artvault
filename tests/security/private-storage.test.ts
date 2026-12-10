import { afterAll, describe, expect, it } from "vitest";
import {
  deletePrivateBytes,
  readPrivateBytes,
  sha256Hex,
  storePrivateBytes,
} from "@/lib/storage/private-storage";

describe("private-storage security", () => {
  const createdKeys: string[] = [];

  afterAll(async () => {
    for (const key of createdKeys) {
      await deletePrivateBytes(key).catch(() => undefined);
    }
  });

  it("stores bytes under an opaque key and preserves SHA-256 integrity", async () => {
    const payload = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    const stored = await storePrivateBytes("artworks/test-artwork-id/images", payload);
    createdKeys.push(stored.storageKey);

    expect(stored.storageKey).toMatch(/^artworks\/test-artwork-id\/images\/[0-9a-f-]+$/);
    expect(stored.storageKey).not.toMatch(/^https?:\/\//);
    expect(stored.sizeBytes).toBe(payload.byteLength);
    expect(stored.sha256Hex).toBe(sha256Hex(payload));

    const loaded = await readPrivateBytes(stored.storageKey);
    expect(Buffer.from(loaded)).toEqual(Buffer.from(payload));
    expect(sha256Hex(loaded)).toBe(stored.sha256Hex);
  });

  it("deletes stored objects idempotently", async () => {
    const payload = new Uint8Array([10, 20, 30, 40]);
    const stored = await storePrivateBytes("artworks/test-delete/images", payload);

    await deletePrivateBytes(stored.storageKey);
    await expect(deletePrivateBytes(stored.storageKey)).resolves.toBeUndefined();
    await expect(readPrivateBytes(stored.storageKey)).rejects.toThrow();
  });

  it("rejects path traversal and unsafe storage keys", async () => {
    await expect(readPrivateBytes("../.env")).rejects.toThrow("INVALID_STORAGE_KEY");
    await expect(readPrivateBytes("artworks/../../package.json")).rejects.toThrow("INVALID_STORAGE_KEY");
    await expect(deletePrivateBytes("artworks/bad key with spaces")).rejects.toThrow("INVALID_STORAGE_KEY");
  });
});
