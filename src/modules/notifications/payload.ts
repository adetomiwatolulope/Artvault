/**
 * Serialized notification content stored in the `Notification.template` string
 * field. The Prisma model has a single `template` string; this payload carries
 * the rendered title/body, a stable template key, the template version, and an
 * optional contextual destination without requiring a schema change.
 */
export type NotificationPayload = {
  key: string;
  version: string;
  title: string;
  body: string;
  transferId?: string;
  artworkId?: string;
  href?: string;
  actionLabel?: string;
};

export function serializeNotificationPayload(payload: NotificationPayload): string {
  return JSON.stringify(payload);
}

export function parseNotificationPayload(raw: string): NotificationPayload | null {
  if (!raw) return null;
  if (!raw.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof parsed.title === "string") {
      return parsed as NotificationPayload;
    }
  } catch {
    return null;
  }
  return null;
}
