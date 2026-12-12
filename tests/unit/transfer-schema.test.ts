import { describe, expect, it } from "vitest";
import { initiateTransferSchema } from "@/modules/ownership/schemas";
import {
  transferNotificationTemplate,
  TRANSFER_TEMPLATE_VERSION,
} from "@/modules/notifications/templates/transfer";

describe("initiate transfer schema", () => {
  it("accepts a valid artwork and email", () => {
    const result = initiateTransferSchema.safeParse({
      artworkId: "c5f0b0a0-0000-4000-8000-000000000001",
      newOwnerEmail: "collector@example.com",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a missing artwork", () => {
    const result = initiateTransferSchema.safeParse({
      artworkId: "",
      newOwnerEmail: "collector@example.com",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email", () => {
    const result = initiateTransferSchema.safeParse({
      artworkId: "c5f0b0a0-0000-4000-8000-000000000001",
      newOwnerEmail: "not-an-email",
    });
    expect(result.success).toBe(false);
  });
});

describe("transfer notification templates", () => {
  it("renders a versioned, substituted notification for each event", () => {
    const base = {
      artworkTitle: "Indigo Market, Dusk",
      initiatorEmail: "artist@example.com",
      newOwnerEmail: "collector@example.com",
    };

    const confirmed = transferNotificationTemplate({ ...base, kind: "confirmed" });
    expect(confirmed.version).toBe(TRANSFER_TEMPLATE_VERSION);
    expect(confirmed.title).toContain("confirmed");
    expect(confirmed.body).toContain("Indigo Market, Dusk");
    expect(confirmed.body).toContain("collector@example.com");

    const frozen = transferNotificationTemplate({ ...base, kind: "frozen" });
    expect(frozen.body).toContain("frozen");
  });
});
