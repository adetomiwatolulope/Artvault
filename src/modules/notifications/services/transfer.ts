import "server-only";

import { prisma } from "@/lib/prisma";
import {
  transferNotificationTemplate,
  type TransferNotificationKind,
} from "@/modules/notifications/templates/transfer";
import { serializeNotificationPayload } from "@/modules/notifications/payload";

type NotifyTransferParams = {
  kind: TransferNotificationKind;
  artworkTitle: string;
  initiatorId: string;
  initiatorEmail: string;
  newOwnerId?: string | null;
  newOwnerEmail: string;
  transferId: string;
};

/**
 * Creates an IN_APP notification for both transfer participants from the
 * versioned transfer template (PR-NOT-001, PR-NOT-002).
 */
export async function notifyTransferParticipants(params: NotifyTransferParams): Promise<void> {
  const rendered = transferNotificationTemplate({
    kind: params.kind,
    artworkTitle: params.artworkTitle,
    initiatorEmail: params.initiatorEmail,
    newOwnerEmail: params.newOwnerEmail,
  });

  const recipients = [
    params.initiatorId,
    params.newOwnerId ?? null,
  ].filter((id): id is string => Boolean(id));

  const unique = Array.from(new Set(recipients));

  const template = serializeNotificationPayload({
    key: rendered.key,
    version: rendered.version,
    title: rendered.title,
    body: rendered.body,
    transferId: params.transferId,
  });

  const data = unique.map((userId) => ({
    userId,
    channel: "IN_APP" as const,
    template,
    sentAt: null,
  }));

  if (data.length > 0) {
    await prisma.notification.createMany({ data });
  }
}
