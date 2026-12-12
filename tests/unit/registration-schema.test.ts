import { describe, expect, it } from "vitest";
import {
  artworkDetailsSchema,
  normalizeArtworkPriceInput,
  normalizeDimensions,
  parseDimensions,
  saveDraftSchema,
} from "@/modules/artworks/schemas/registration";
import { formatMinorAmount, parseMajorAmountToMinor } from "@/lib/constants/currencies";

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

  it("validates optional artwork pricing and normalizes to integer minor units", () => {
    expect(
      artworkDetailsSchema.safeParse({
        title: "Priced Work",
        medium: "Oil on linen",
        creationDate: "2024-06-15",
        width: "80",
        height: "60",
        dimensionUnit: "cm",
        priceType: "ASKING_PRICE",
        priceCurrency: "NGN",
        priceAmount: "250000.50",
      }).success
    ).toBe(true);

    expect(
      artworkDetailsSchema.safeParse({
        title: "Not For Sale Work",
        medium: "Oil on linen",
        creationDate: "2024-06-15",
        width: "80",
        height: "60",
        dimensionUnit: "cm",
        priceType: "NOT_FOR_SALE",
        priceCurrency: "",
        priceAmount: "",
      }).success
    ).toBe(true);

    // Rejects amount when NOT_FOR_SALE
    expect(
      artworkDetailsSchema.safeParse({
        title: "Invalid NFS",
        medium: "Oil on linen",
        creationDate: "2024-06-15",
        width: "80",
        height: "60",
        dimensionUnit: "cm",
        priceType: "NOT_FOR_SALE",
        priceCurrency: "USD",
        priceAmount: "100",
      }).success
    ).toBe(false);

    // Rejects > 2 decimal places or unsupported currency
    expect(parseMajorAmountToMinor("10.123", "USD")).toBeNull();
    expect(parseMajorAmountToMinor("0", "NGN")).toBeNull();
    expect(parseMajorAmountToMinor("1250.75", "NGN")).toBe(125075);
    expect(formatMinorAmount(125075, "NGN")).toBe("1250.75");

    expect(
      normalizeArtworkPriceInput({
        priceType: "ESTIMATED_VALUE",
        priceCurrency: "USD",
        priceAmount: "1500.25",
      })
    ).toEqual({
      priceAmountMinor: 150025,
      priceCurrency: "USD",
      priceType: "ESTIMATED_VALUE",
    });
  });
});
