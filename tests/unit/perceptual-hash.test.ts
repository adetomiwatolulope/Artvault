import { describe, expect, it } from "vitest";
import {
  computePerceptualHash,
  hammingDistanceHex,
  perceptualSimilarityScore,
} from "@/modules/artworks/services/perceptual-hash";

describe("perceptual-hash", () => {
  it("computes a deterministic 16-char hex hash", () => {
    const sample = new Uint8Array(256).map((_, i) => (i * 17) % 256);
    const hashA = computePerceptualHash(sample);
    const hashB = computePerceptualHash(sample);

    expect(hashA).toMatch(/^[0-9a-f]{16}$/);
    expect(hashA).toBe(hashB);
  });

  it("handles empty bytes safely", () => {
    expect(computePerceptualHash(new Uint8Array())).toBe("0".repeat(16));
  });

  it("scores identical hashes as 1 and hamming distance 0", () => {
    const bytes = new Uint8Array(128).map((_, i) => (i * 31) % 256);
    const hash = computePerceptualHash(bytes);

    expect(hammingDistanceHex(hash, hash)).toBe(0);
    expect(perceptualSimilarityScore(hash, hash)).toBe(1);
  });

  it("returns lower similarity for distinct byte patterns", () => {
    const ascending = new Uint8Array(256).map((_, i) => i % 256);
    const descending = new Uint8Array(256).map((_, i) => 255 - (i % 256));

    const hashA = computePerceptualHash(ascending);
    const hashB = computePerceptualHash(descending);
    const score = perceptualSimilarityScore(hashA, hashB);

    expect(hammingDistanceHex(hashA, hashB)).toBeGreaterThan(0);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThan(1);
  });
});
