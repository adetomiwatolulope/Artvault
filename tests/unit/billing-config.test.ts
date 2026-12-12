import { afterEach, describe, expect, it } from "vitest";
import { getBillingConfig } from "@/modules/billing/config";

const KEYS = ["BILLING_ENABLED", "PRO_SUBSCRIPTION_PRICE_KOBO", "TRANSFER_FEE_KOBO"] as const;

function clearEnv() {
  for (const key of KEYS) delete process.env[key];
}

afterEach(clearEnv);

describe("getBillingConfig", () => {
  it("returns unconfigured defaults without fabricating prices", () => {
    clearEnv();
    const config = getBillingConfig();
    expect(config.billingEnabled).toBe(false);
    expect(config.proPriceKobo).toBeNull();
    expect(config.transferFeeKobo).toBeNull();
    expect(config.subscriptionCurrency).toBe("NGN");
  });

  it("parses configured integer kobo values", () => {
    process.env.PRO_SUBSCRIPTION_PRICE_KOBO = "500000";
    process.env.TRANSFER_FEE_KOBO = "2500";
    process.env.BILLING_ENABLED = "true";

    const config = getBillingConfig();
    expect(config.billingEnabled).toBe(true);
    expect(config.proPriceKobo).toBe(500000);
    expect(config.transferFeeKobo).toBe(2500);
  });

  it("rejects invalid or non-integer values", () => {
    process.env.PRO_SUBSCRIPTION_PRICE_KOBO = "12.50";
    process.env.TRANSFER_FEE_KOBO = "abc";

    const config = getBillingConfig();
    expect(config.proPriceKobo).toBeNull();
    expect(config.transferFeeKobo).toBeNull();
  });
});
