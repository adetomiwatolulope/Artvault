import { z } from "zod";
import { isSupportedCurrency, parseMajorAmountToMinor, type SupportedCurrency } from "@/lib/constants/currencies";

export const ARTWORK_TITLE_MAX = 200;
export const ARTWORK_MEDIUM_MAX = 120;
export const DIMENSION_MAX = 100;
export const ARTWORK_PRICE_MAX = 30;

const requiredTrimmed = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalTrimmed = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

const priceFields = {
  priceAmount: z.string().trim().max(ARTWORK_PRICE_MAX).optional().or(z.literal("")),
  priceCurrency: z.string().trim().optional().or(z.literal("")),
  priceType: z.enum(["ASKING_PRICE", "ESTIMATED_VALUE", "NOT_FOR_SALE"]).optional().or(z.literal("")),
};

function refinePricing(v: { priceAmount?: string; priceCurrency?: string; priceType?: string }, ctx: z.RefinementCtx, requireCompleteWhenTyped: boolean) {
  const amount = (v.priceAmount ?? "").trim();
  const currency = (v.priceCurrency ?? "").trim();
  const type = (v.priceType ?? "").trim();
  if (type === "NOT_FOR_SALE") {
    if (amount) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["priceAmount"], message: "Remove the price amount when the artwork is not for sale." });
    return;
  }
  if (!amount && !currency && !type) return;
  if (amount || type === "ASKING_PRICE" || type === "ESTIMATED_VALUE") {
    if (type !== "ASKING_PRICE" && type !== "ESTIMATED_VALUE") ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["priceType"], message: "Select a price type." });
    if (!currency || !isSupportedCurrency(currency)) { ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["priceCurrency"], message: "Select a supported currency." }); return; }
    if (!amount) {
      if (requireCompleteWhenTyped) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["priceAmount"], message: "Enter an artwork price." });
      return;
    }
    if (parseMajorAmountToMinor(amount, currency as SupportedCurrency) === null) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["priceAmount"], message: "Enter a valid positive amount (up to 2 decimal places)." });
  }
}

export const artworkDetailsSchema = z.object({
  title: requiredTrimmed("Artwork title", ARTWORK_TITLE_MAX),
  medium: requiredTrimmed("Medium", ARTWORK_MEDIUM_MAX),
  creationDate: z.string().trim().min(1, "Creation date is required").refine((v) => {
    const d = new Date(v + "T00:00:00.000Z");
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    return d <= todayUtc;
  }, "Enter a valid creation date that is not in the future"),
  width: requiredTrimmed("Width", DIMENSION_MAX).refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, "Enter a valid width"),
  height: requiredTrimmed("Height", DIMENSION_MAX).refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, "Enter a valid height"),
  dimensionUnit: z.enum(["cm", "in"], { message: "Select a unit" }),
  ...priceFields,
}).superRefine((v, ctx) => refinePricing(v, ctx, true));

export type ArtworkDetailsInput = z.infer<typeof artworkDetailsSchema>;

export function normalizeDimensions(width: string, height: string, unit: "cm" | "in"): string {
  const clean = (v: string) => {
    const n = Number(v);
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "");
  };
  const unitLabel = unit === "cm" ? "cm" : "in";
  return `${clean(width)} × ${clean(height)} ${unitLabel}`;
}

export function parseDimensions(value: string): { width: string; height: string; dimensionUnit: "cm" | "in" } | null {
  const m = value.trim().match(/^(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(cm|in)$/);
  if (!m) return null;
  return { width: m[1], height: m[2], dimensionUnit: m[3] as "cm" | "in" };
}

export const saveDraftSchema = z.object({
  artworkId: z.string().uuid().optional(),
  title: optionalTrimmed(ARTWORK_TITLE_MAX),
  medium: optionalTrimmed(ARTWORK_MEDIUM_MAX),
  creationDate: z.string().trim().max(20).optional().or(z.literal("")),
  width: z.string().trim().max(DIMENSION_MAX).optional().or(z.literal("")),
  height: z.string().trim().max(DIMENSION_MAX).optional().or(z.literal("")),
  dimensionUnit: z.enum(["cm", "in"]).optional().or(z.literal("")),
  ...priceFields,
}).superRefine((v, ctx) => refinePricing(v, ctx, false));

export type SaveDraftInput = z.infer<typeof saveDraftSchema>;

export type NormalizedArtworkPrice = { priceAmountMinor: number | null; priceCurrency: string | null; priceType: "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE" | null; };
export function normalizeArtworkPriceInput(input: { priceAmount?: string; priceCurrency?: string; priceType?: string }): NormalizedArtworkPrice {
  const type = (input.priceType ?? "").trim();
  const amount = (input.priceAmount ?? "").trim();
  const currencyRaw = (input.priceCurrency ?? "").trim();
  if (type === "NOT_FOR_SALE") return { priceAmountMinor: null, priceCurrency: null, priceType: "NOT_FOR_SALE" };
  if (!amount) {
    if (type === "ASKING_PRICE" || type === "ESTIMATED_VALUE") return { priceAmountMinor: null, priceCurrency: isSupportedCurrency(currencyRaw) ? currencyRaw : null, priceType: type };
    return { priceAmountMinor: null, priceCurrency: null, priceType: null };
  }
  if (!isSupportedCurrency(currencyRaw) || (type !== "ASKING_PRICE" && type !== "ESTIMATED_VALUE")) return { priceAmountMinor: null, priceCurrency: null, priceType: null };
  const minor = parseMajorAmountToMinor(amount, currencyRaw);
  if (minor === null) return { priceAmountMinor: null, priceCurrency: null, priceType: null };
  return { priceAmountMinor: minor, priceCurrency: currencyRaw, priceType: type };
}
