export const SUPPORTED_CURRENCIES = [
  "NGN",
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "ZAR",
  "GHS",
  "KES",
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];
export const DEFAULT_ARTWORK_CURRENCY: SupportedCurrency = "NGN";
const MINOR_UNIT_FACTORS: Record<SupportedCurrency, number> = { NGN: 100, USD: 100, EUR: 100, GBP: 100, CAD: 100, AUD: 100, ZAR: 100, GHS: 100, KES: 100 };

export function isSupportedCurrency(value: string): value is SupportedCurrency {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}
export function parseMajorAmountToMinor(amount: string, currency: SupportedCurrency): number | null {
  const trimmed = amount.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [wholePart, fractionPart = ""] = trimmed.split(".");
  const factor = MINOR_UNIT_FACTORS[currency];
  const whole = Number(wholePart);
  if (!Number.isSafeInteger(whole)) return null;
  const minor = whole * factor + Number((fractionPart + "00").slice(0, 2));
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;
  return minor;
}
export function formatMinorAmount(amountMinor: number, currency: SupportedCurrency): string {
  const factor = MINOR_UNIT_FACTORS[currency];
  const whole = Math.trunc(amountMinor / factor);
  const fraction = String(Math.abs(amountMinor % factor)).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function formatMinorAsCurrency(amountMinor: number, currency: SupportedCurrency): string {
  const major = amountMinor / MINOR_UNIT_FACTORS[currency];
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${formatMinorAmount(amountMinor, currency)}`;
  }
}
