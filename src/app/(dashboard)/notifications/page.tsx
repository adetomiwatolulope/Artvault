import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPageScaffold } from "@/components/layout/dashboard-page-scaffold";
import { prisma } from "@/lib/prisma";

export default async function NotificationsPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, template: true, channel: true, createdAt: true, sentAt: true },
  });

  return (
    <DashboardPageScaffold eyebrow="Inbox" title="Notifications" description="Notifications are generated from versioned templates. No fake account events are shown.">
      <section className="av-card" style={{ padding: 24 }}>
        <h2 className="av-section-title">Recent notifications</h2>
        {notifications.length === 0 ? (
          <p className="av-section-subtitle" style={{ marginTop: 12 }}>No notifications yet.</p>
        ) : (
          <ul className="av-activity-list" style={{ marginTop: 12 }}>
            {notifications.map((n) => (
              <li key={n.id} className="av-activity-item">
                <div className="av-activity-copy">
                  <p className="av-activity-title">{n.template}</p>
                  <p className="av-activity-meta">{(n.channel === "IN_APP" ? "In-app" : "Email") + " • " + new Date(n.createdAt).toLocaleString() + (n.sentAt ? " • Sent" : " • Pending")}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardPageScaffold>
  );
}
