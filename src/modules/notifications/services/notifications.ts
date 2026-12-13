import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { NotificationChannel, Prisma } from "@prisma/client";
import { parseNotificationPayload } from "@/modules/notifications/payload";

export type NotificationView = {
  id: string;
  key: string | null;
  title: string;
  body: string | null;
  channel: NotificationChannel;
  createdAt: Date;
  sentAt: Date | null;
  actionHref: string | null;
  actionLabel: string | null;
};

export type NotificationQuery = {
  channel?: "ALL" | NotificationChannel;
  page?: number;
};

export type NotificationsResult = {
  notifications: NotificationView[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: { all: number; inApp: number; email: number };
};

const PAGE_SIZE = 20;

export async function getNotifications(user: AuthenticatedUser, query: NotificationQuery): Promise<NotificationsResult> {
  const channel = query.channel === "EMAIL" || query.channel === "IN_APP" ? query.channel : "ALL";
  const page = Number.isFinite(query.page) && (query.page ?? 1) > 0 ? Math.floor(query.page as number) : 1;

  const where: Prisma.NotificationWhereInput = { userId: user.id };
  if (channel !== "ALL") where.channel = channel;

  const [rows, total, allCount, inAppCount, emailCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, template: true, channel: true, createdAt: true, sentAt: true },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: user.id } }),
    prisma.notification.count({ where: { userId: user.id, channel: "IN_APP" } }),
    prisma.notification.count({ where: { userId: user.id, channel: "EMAIL" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const notifications: NotificationView[] = rows.map((n) => {
    const payload = parseNotificationPayload(n.template);
    if (payload) {
      return {
        id: n.id,
        key: payload.key,
        title: payload.title,
        body: payload.body,
        channel: n.channel,
        createdAt: n.createdAt,
        sentAt: n.sentAt,
        actionHref: payload.href ?? (payload.transferId ? `/transfers/${payload.transferId}` : null),
        actionLabel: payload.actionLabel ?? (payload.transferId ? "View transfer" : null),
      };
    }
    return {
      id: n.id,
      key: null,
      title: n.template,
      body: null,
      channel: n.channel,
      createdAt: n.createdAt,
      sentAt: n.sentAt,
      actionHref: null,
      actionLabel: null,
    };
  });

  return {
    notifications,
    total,
    page,
    pageSize: PAGE_SIZE,
    totalPages,
    counts: { all: allCount, inApp: inAppCount, email: emailCount },
  };
}
