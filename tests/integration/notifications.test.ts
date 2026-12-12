import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";

const mockPrisma = {
  notification: {
    findMany: vi.fn(),
    count: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

const { getNotifications } = await import("@/modules/notifications/services/notifications");

const user: AuthenticatedUser = {
  id: "user-1",
  email: "artist@example.com",
  role: "ARTIST",
  verificationStatus: "PASSED",
  emailVerifiedAt: new Date(),
};

function structuredTemplate() {
  return JSON.stringify({
    key: "transfer-confirmed",
    version: "transfer-v1",
    title: "Ownership transfer confirmed",
    body: "The transfer is complete.",
    transferId: "tr-1",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockPrisma.notification.findMany.mockResolvedValue([]);
  mockPrisma.notification.count.mockResolvedValue(0);
});

describe("getNotifications", () => {
  it("retrieves only the authenticated user's notifications", async () => {
    await getNotifications(user, { channel: "ALL", page: 1 });

    expect(mockPrisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" } })
    );
  });

  it("applies channel filtering", async () => {
    await getNotifications(user, { channel: "IN_APP", page: 1 });

    expect(mockPrisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1", channel: "IN_APP" } })
    );
  });

  it("renders structured templates into a display view with an action link", async () => {
    mockPrisma.notification.findMany.mockResolvedValue([
      { id: "n-1", template: structuredTemplate(), channel: "IN_APP", createdAt: new Date("2026-03-01T00:00:00Z"), sentAt: null },
    ]);

    const result = await getNotifications(user, { channel: "ALL", page: 1 });

    expect(result.notifications).toHaveLength(1);
    expect(result.notifications[0].title).toBe("Ownership transfer confirmed");
    expect(result.notifications[0].body).toContain("complete");
    expect(result.notifications[0].key).toBe("transfer-confirmed");
    expect(result.notifications[0].actionHref).toBe("/transfers/tr-1");
  });

  it("falls back to raw template text for unstructured records", async () => {
    mockPrisma.notification.findMany.mockResolvedValue([
      { id: "n-1", template: "Legacy plain notification", channel: "IN_APP", createdAt: new Date(), sentAt: null },
    ]);

    const result = await getNotifications(user, { channel: "ALL", page: 1 });

    expect(result.notifications[0].title).toBe("Legacy plain notification");
    expect(result.notifications[0].body).toBeNull();
    expect(result.notifications[0].actionHref).toBeNull();
  });
});
