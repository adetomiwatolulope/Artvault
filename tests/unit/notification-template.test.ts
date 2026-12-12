import { describe, expect, it } from "vitest";
import {
  transferNotificationTemplate,
  TRANSFER_TEMPLATE_VERSION,
} from "@/modules/notifications/templates/transfer";
import { parseNotificationPayload, serializeNotificationPayload } from "@/modules/notifications/payload";

describe("transfer notification templates", () => {
  it("renders a stable key, version, and substituted body", () => {
    const rendered = transferNotificationTemplate({
      kind: "confirmed",
      artworkTitle: "Indigo Market, Dusk",
      initiatorEmail: "artist@example.com",
      newOwnerEmail: "collector@example.com",
    });

    expect(rendered.key).toBe("transfer-confirmed");
    expect(rendered.version).toBe(TRANSFER_TEMPLATE_VERSION);
    expect(rendered.title).toContain("confirmed");
    expect(rendered.body).toContain("Indigo Market, Dusk");
    expect(rendered.body).toContain("collector@example.com");
  });

  it("uses distinct keys for each event kind", () => {
    const kinds = ["initiated", "accepted_by_current_owner", "accepted_by_new_owner", "confirmed", "frozen", "cancelled"] as const;
    const keys = kinds.map((kind) =>
      transferNotificationTemplate({ kind, artworkTitle: "A", initiatorEmail: "i@e.com", newOwnerEmail: "n@e.com" }).key
    );
    expect(new Set(keys).size).toBe(kinds.length);
  });
});

describe("notification payload serialization", () => {
  it("round-trips a structured payload", () => {
    const payload = {
      key: "transfer-confirmed",
      version: TRANSFER_TEMPLATE_VERSION,
      title: "Ownership transfer confirmed",
      body: "The transfer is complete.",
      transferId: "tr-1",
    };
    const raw = serializeNotificationPayload(payload);
    expect(raw.startsWith("{")).toBe(true);
    expect(parseNotificationPayload(raw)).toEqual(payload);
  });

  it("rejects malformed or non-structured template strings", () => {
    expect(parseNotificationPayload("")).toBeNull();
    expect(parseNotificationPayload("Plain title without structure")).toBeNull();
    expect(parseNotificationPayload("{not json}")).toBeNull();
  });
});
