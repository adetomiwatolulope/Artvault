import "server-only";

export type BillingConfig = {
  /** Whether Phase 3 monetization / paid checkout has been authorized and enabled. */
  billingEnabled: boolean;
  subscriptionCurrency: "NGN";
  /** Configured Pro subscription price in kobo, or null when unconfigured. */
  proPriceKobo: number | null;
  /** Configured per-transfer fee in kobo, or null when unconfigured. */
  transferFeeKobo: number | null;
};

function readNonNegativeInt(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/**
 * Server-side billing configuration. Prices and fees are configurable via
 * environment variables and are NEVER hardcoded or read from the client.
 */
export function getBillingConfig(): BillingConfig {
  return {
    billingEnabled: process.env.BILLING_ENABLED === "true",
    subscriptionCurrency: "NGN",
    proPriceKobo: readNonNegativeInt(process.env.PRO_SUBSCRIPTION_PRICE_KOBO),
    transferFeeKobo: readNonNegativeInt(process.env.TRANSFER_FEE_KOBO),
  };
}
