import "server-only";

import { prisma } from "@/lib/prisma";
import {
  verificationNotificationTemplate,
  type VerificationNotificationKind,
} from "@/modules/notifications/templates/verification";
import { serializeNotificationPayload } from "@/modules/notifications/payload";

type NotifyArtworkVerificationParams = {
  kind: VerificationNotificationKind;
  artworkId: string;
  artworkTitle: string;
  recipientId: string;
};

/**
 * Creates an IN_APP notification for the artwork owner from the versioned
 * verification template (PR-NOT-002). Verification decisions are made only by
 * an authorized platform reviewer (PR-VER-003).
 */
export async function notifyArtworkVerification(params: NotifyArtworkVerificationParams): Promise<void> {
  const rendered = verificationNotificationTemplate({
    kind: params.kind,
    artworkTitle: params.artworkTitle,
  });

  const template = serializeNotificationPayload({
    key: rendered.key,
    version: rendered.version,
    title: rendered.title,
    body: rendered.body,
    artworkId: params.artworkId,
    href: `/collections/${params.artworkId}`,
    actionLabel: "View artwork",
  });

  await prisma.notification.create({
    data: {
      userId: params.recipientId,
      channel: "IN_APP",
      template,
      sentAt: null,
    },
  });
}
