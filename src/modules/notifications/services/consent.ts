import "server-only";

import { prisma } from "@/lib/prisma";
import { serializeNotificationPayload } from "@/modules/notifications/payload";
import {
  consentNotificationTemplate,
  type ConsentNotificationKind,
} from "@/modules/notifications/templates/consent";

type NotifyConsentParams = {
  kind: ConsentNotificationKind;
  artistName: string;
  galleryName: string;
  artworkTitle: string;
  artistUserId: string;
  galleryUserId: string;
  consentRequestId: string;
};

/**
 * Notifies both consent participants using the versioned consent template
 * (PR-NOT-001, PR-NOT-002). The artist must review the specific request before
 * any artwork record is created (PR-ART-002).
 */
export async function notifyConsentParticipants(params: NotifyConsentParams): Promise<void> {
  const rendered = consentNotificationTemplate({
    kind: params.kind,
    artistName: params.artistName,
    galleryName: params.galleryName,
    artworkTitle: params.artworkTitle,
  });

  const template = serializeNotificationPayload({
    key: rendered.key,
    version: rendered.version,
    title: rendered.title,
    body: rendered.body,
    href: "/consent-requests",
    actionLabel: "View consent requests",
  });

  const recipients = Array.from(new Set([params.artistUserId, params.galleryUserId]));

  await prisma.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      channel: "IN_APP" as const,
      template,
      sentAt: null,
    })),
  });
}
