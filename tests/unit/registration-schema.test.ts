import { describe, expect, it } from "vitest";
import {
  artworkDetailsSchema,
  normalizeDimensions,
  parseDimensions,
  saveDraftSchema,
} from "@/modules/artworks/schemas/registration";

describe("artwork registration schemas", () => {
  it("accepts complete valid artwork details", () => {
    const result = artworkDetailsSchema.safeParse({
      title: "Indigo Market, Dusk",
      medium: "Oil on linen",
      creationDate: "2024-06-15",
      width: "120",
      height: "100",
      dimensionUnit: "cm",
    });

    expect(result.success).toBe(true);
  });

  it("rejects missing required fields and future dates", () => {
    const missing = artworkDetailsSchema.safeParse({
      title: "",
      medium: "Oil on linen",
      creationDate: "2024-06-15",
      width: "0",
      height: "100",
      dimensionUnit: "cm",
    });
    expect(missing.success).toBe(false);

    const futureDate = artworkDetailsSchema.safeParse({
      title: "Future Work",
      medium: "Acrylic",
      creationDate: "2099-01-01",
      width: "50",
      height: "40",
      dimensionUnit: "in",
    });
    expect(futureDate.success).toBe(false);
  });

  it("normalizes and parses dimensions cleanly", () => {
    expect(normalizeDimensions("120.00", "100.50", "cm")).toBe("120 × 100.5 cm");
    expect(normalizeDimensions("24", "36", "in")).toBe("24 × 36 in");
    expect(parseDimensions("120 × 100.5 cm")).toEqual({
      width: "120",
      height: "100.5",
      dimensionUnit: "cm",
    });
    expect(parseDimensions("invalid")).toBeNull();
  });

  it("validates partial draft saves and UUID artworkId", () => {
    expect(saveDraftSchema.safeParse({ title: "Draft Title" }).success).toBe(true);
    expect(saveDraftSchema.safeParse({ artworkId: "not-a-uuid" }).success).toBe(false);
  });
});
