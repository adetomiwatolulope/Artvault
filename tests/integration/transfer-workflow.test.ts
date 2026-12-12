import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/auth/session";

const mockTx = {
  transferRequest: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  ownershipRecord: {
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
};

const mockPrisma = {
  user: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
  },
  artwork: {
    findFirst: vi.fn(),
  },
  transferRequest: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  ownershipRecord: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(async (arg: unknown) => {
    if (typeof arg === "function") return (arg as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
    if (Array.isArray(arg)) return Promise.all(arg);
    throw new Error("unexpected transaction arg");
  }),
};

const notifyTransferParticipants = vi.fn(async (args: unknown) => args);

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/security/request-ip", () => ({ getRequestIpAddress: vi.fn(async () => "127.0.0.1") }));
vi.mock("@/modules/notifications/services/transfer", () => ({
  notifyTransferParticipants: (args: unknown) => notifyTransferParticipants(args),
}));

const {
  TransferError,
  initiateTransfer,
  acceptTransfer,
  cancelTransfer,
  markOwnershipPossiblyOutdated,
} = await import("@/modules/ownership/services/transfers");

const artistUser: AuthenticatedUser = {
  id: "u-artist",
  email: "artist@example.com",
  role: "ARTIST",
  verificationStatus: "PASSED",
  emailVerifiedAt: new Date(),
};
const collectorUser: AuthenticatedUser = {
  id: "u-collector",
  email: "collector@example.com",
  role: "COLLECTOR",
  verificationStatus: "PASSED",
  emailVerifiedAt: new Date(),
};
const galleryUser: AuthenticatedUser = {
  id: "u-gallery",
  email: "gallery@example.com",
  role: "GALLERY",
  verificationStatus: "PASSED",
  emailVerifiedAt: new Date(),
};

const recipient = { id: "u-collector", email: "collector@example.com", role: "COLLECTOR" as const };
const artwork = {
  id: "art1",
  title: "Indigo Market, Dusk",
  status: "VERIFIED" as const,
  ownershipRecords: [{ id: "own1", ownerId: "u-artist" }],
};

function resetMocks() {
  vi.clearAllMocks();
  mockPrisma.user.findFirst.mockResolvedValue(recipient);
  mockPrisma.user.findUnique.mockResolvedValue({ email: "artist@example.com" });
  mockPrisma.artwork.findFirst.mockResolvedValue(artwork);
  mockTx.transferRequest.findMany.mockResolvedValue([]);
  mockTx.transferRequest.create.mockResolvedValue({ id: "tr1", status: "PENDING" });
  mockTx.transferRequest.updateMany.mockResolvedValue({ count: 1 });
  mockTx.auditLog.create.mockResolvedValue({});
  mockPrisma.transferRequest.updateMany.mockResolvedValue({ count: 1 });
}

beforeEach(resetMocks);

describe("initiateTransfer", () => {
  it("creates a PENDING request for an eligible current owner", async () => {
    const result = await initiateTransfer(artistUser, {
      artworkId: "art1",
      newOwnerEmail: "Collector@Example.com",
    });

    expect(result.status).toBe("PENDING");
    expect(mockTx.transferRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          artworkId: "art1",
          initiatorId: "u-artist",
          newOwnerEmail: "collector@example.com",
          status: "PENDING",
          feeAmountKobo: 0,
        }),
      })
    );
    expect(notifyTransferParticipants).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "initiated" })
    );
  });

  it("rejects a non-owner", async () => {
    mockPrisma.artwork.findFirst.mockResolvedValue({
      ...artwork,
      ownershipRecords: [{ id: "own1", ownerId: "someone-else" }],
    });
    await expect(initiateTransfer(artistUser, { artworkId: "art1", newOwnerEmail: "collector@example.com" })).rejects.toMatchObject({
      code: "NOT_OWNER",
    });
  });

  it("rejects self-transfer", async () => {
    mockPrisma.user.findFirst.mockResolvedValue({ id: "u-artist", email: "artist@example.com", role: "ARTIST" });
    await expect(initiateTransfer(artistUser, { artworkId: "art1", newOwnerEmail: "artist@example.com" })).rejects.toMatchObject({
      code: "SELF_TRANSFER",
    });
  });

  it("rejects a GALLERY initiator", async () => {
    await expect(initiateTransfer(galleryUser, { artworkId: "art1", newOwnerEmail: "collector@example.com" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects an unresolvable recipient", async () => {
    mockPrisma.user.findFirst.mockResolvedValue(null);
    await expect(initiateTransfer(artistUser, { artworkId: "art1", newOwnerEmail: "nobody@example.com" })).rejects.toMatchObject({
      code: "INVALID_RECIPIENT",
    });
  });

  it("rejects a duplicate pending request to the same recipient", async () => {
    mockTx.transferRequest.findMany.mockResolvedValue([{ id: "existing", newOwnerEmail: "collector@example.com" }]);
    await expect(initiateTransfer(artistUser, { artworkId: "art1", newOwnerEmail: "collector@example.com" })).rejects.toMatchObject({
      code: "DUPLICATE_PENDING",
    });
  });

  it("freezes a conflicting claim (PR-OWN-003)", async () => {
    mockTx.transferRequest.findMany.mockResolvedValue([{ id: "existing", newOwnerEmail: "other@example.com" }]);
    mockTx.transferRequest.create.mockResolvedValue({ id: "tr2", status: "FROZEN" });

    const result = await initiateTransfer(artistUser, { artworkId: "art1", newOwnerEmail: "collector@example.com" });

    expect(result.status).toBe("FROZEN");
    expect(mockTx.transferRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["existing"] } }, data: { status: "FROZEN" } })
    );
  });
});

describe("acceptTransfer", () => {
  function loadTransfer(status: string, ownerId = "u-artist") {
    mockPrisma.transferRequest.findUnique.mockResolvedValue({
      id: "tr1",
      artworkId: "art1",
      initiatorId: "u-artist",
      newOwnerEmail: "collector@example.com",
      status,
      artwork: { title: "Indigo Market, Dusk", ownershipRecords: [{ ownerId }] },
    });
  }

  it("records a single-party acceptance without changing ownership", async () => {
    loadTransfer("PENDING");
    const result = await acceptTransfer(collectorUser, "tr1");

    expect(result.status).toBe("ACCEPTED_BY_NEW_OWNER");
    expect(mockPrisma.transferRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "tr1", status: "PENDING" }, data: { status: "ACCEPTED_BY_NEW_OWNER" } })
    );
    expect(mockTx.ownershipRecord.create).not.toHaveBeenCalled();
  });

  it("finalizes atomically when both parties have accepted", async () => {
    loadTransfer("ACCEPTED_BY_CURRENT_OWNER");
    mockPrisma.user.findFirst.mockResolvedValue(recipient);
    mockTx.transferRequest.updateMany.mockResolvedValue({ count: 1 });

    const result = await acceptTransfer(collectorUser, "tr1");

    expect(result.status).toBe("CONFIRMED");
    expect(mockTx.transferRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "tr1", status: "ACCEPTED_BY_CURRENT_OWNER" }, data: expect.objectContaining({ status: "CONFIRMED" }) })
    );
    expect(mockTx.ownershipRecord.updateMany).toHaveBeenCalled();
    expect(mockTx.ownershipRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ artworkId: "art1", ownerId: "u-collector" }) })
    );
    expect(mockTx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: "TRANSFER_CONFIRMED" }) })
    );
  });

  it("refuses to accept a frozen transfer", async () => {
    loadTransfer("FROZEN");
    await expect(acceptTransfer(collectorUser, "tr1")).rejects.toMatchObject({ code: "FROZEN" });
  });

  it("refuses a non-party user", async () => {
    loadTransfer("PENDING");
    const stranger: AuthenticatedUser = { id: "u-other", email: "other@example.com", role: "COLLECTOR", verificationStatus: "PASSED", emailVerifiedAt: new Date() };
    await expect(acceptTransfer(stranger, "tr1")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("cancelTransfer", () => {
  it("refuses cancellation by a non-initiator", async () => {
    mockPrisma.transferRequest.findUnique.mockResolvedValue({
      id: "tr1",
      artworkId: "art1",
      initiatorId: "u-artist",
      newOwnerEmail: "collector@example.com",
      status: "PENDING",
      artwork: { title: "Indigo Market, Dusk", ownershipRecords: [{ ownerId: "u-artist" }] },
    });
    await expect(cancelTransfer(collectorUser, "tr1")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("cancels the initiator's own active request", async () => {
    mockPrisma.transferRequest.findUnique.mockResolvedValue({
      id: "tr1",
      artworkId: "art1",
      initiatorId: "u-artist",
      newOwnerEmail: "collector@example.com",
      status: "PENDING",
      artwork: { title: "Indigo Market, Dusk", ownershipRecords: [{ ownerId: "u-artist" }] },
    });
    const result = await cancelTransfer(artistUser, "tr1");
    expect(result.status).toBe("CANCELLED");
    expect(mockPrisma.transferRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "CANCELLED" } })
    );
  });
});

describe("markOwnershipPossiblyOutdated", () => {
  it("only allows the current owner", async () => {
    mockPrisma.ownershipRecord.findUnique.mockResolvedValue({
      id: "own1",
      ownerId: "u-artist",
      endedAt: null,
      possiblyOutdated: false,
    });
    await expect(markOwnershipPossiblyOutdated(collectorUser, "own1")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("flags the record and writes an audit entry", async () => {
    mockPrisma.ownershipRecord.findUnique.mockResolvedValue({
      id: "own1",
      ownerId: "u-artist",
      endedAt: null,
      possiblyOutdated: false,
    });
    mockPrisma.ownershipRecord.update.mockResolvedValue({});
    await markOwnershipPossiblyOutdated(artistUser, "own1");

    expect(mockPrisma.ownershipRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "own1" }, data: { possiblyOutdated: true } })
    );
    expect(mockPrisma.auditLog.create).toHaveBeenCalled();
  });
});

describe("TransferError", () => {
  it("is an Error with a code", () => {
    const err = new TransferError("X", "msg");
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("X");
  });
});
