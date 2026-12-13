import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getNotifications, type NotificationView } from "@/modules/notifications/services/notifications";
import { NotificationsIcon, TransfersIcon, DisputesIcon, VerifyProvenanceIcon, ArrowRightIcon } from "@/components/ui/icons";

type SearchParams = { channel?: string; page?: string };

const CHANNEL_FILTERS = [
  { value: "ALL", label: "All", countKey: "all" as const },
  { value: "IN_APP", label: "In-app", countKey: "inApp" as const },
  { value: "EMAIL", label: "Email", countKey: "email" as const },
];

function buildHref(params: { channel?: string; page?: number }): string {
  const sp = new URLSearchParams();
  if (params.channel && params.channel !== "ALL") sp.set("channel", params.channel);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return "/notifications" + (qs ? "?" + qs : "");
}

function channelLabel(channel: string): string {
  return channel === "IN_APP" ? "In-app" : "Email";
}

function groupLabel(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86_400_000);
  const d = new Date(date);
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (day.getTime() >= today.getTime()) return "Today";
  if (day.getTime() >= yesterday.getTime()) return "Yesterday";
  return "Earlier";
}

function eventIcon(key: string | null) {
  if (key && key.startsWith("dispute-")) return <DisputesIcon width={18} height={18} />;
  if (key && key.startsWith("verification-")) return <VerifyProvenanceIcon width={18} height={18} />;
  return <TransfersIcon width={18} height={18} />;
}

function NotificationItem({ item }: { item: NotificationView }) {
  return (
    <li className="av-notification-item">
      <div className="av-notification-icon" aria-hidden="true">{eventIcon(item.key)}</div>
      <div className="av-notification-body">
        <div className="av-notification-head">
          <p className="av-notification-title">{item.title}</p>
          <span className="av-notification-channel">{channelLabel(item.channel)}</span>
        </div>
        {item.body ? <p className="av-notification-text">{item.body}</p> : null}
        <div className="av-notification-foot">
          <p className="av-notification-time">{new Date(item.createdAt).toLocaleString()}</p>
          {item.actionHref ? (
            <Link className="av-inline-link" href={item.actionHref}>{item.actionLabel ?? "View"} <ArrowRightIcon width={14} height={14} /></Link>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  const sp = await searchParams;
  const channel = sp.channel === "IN_APP" || sp.channel === "EMAIL" ? sp.channel : "ALL";
  const page = Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1;

  const data = await getNotifications(user, { channel, page });

  const activeChannel = CHANNEL_FILTERS.some((f) => f.value === channel) ? channel : "ALL";

  const groups: Array<{ label: string; items: NotificationView[] }> = [];
  for (const item of data.notifications) {
    const label = groupLabel(item.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  }

  return (
    <main className="av-transfers-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">YOUR ACTIVITY</p>
          <h1 className="av-page-title">Notifications</h1>
          <p className="av-page-subtitle">Stay informed about important updates to your artwork transfers and disputes.</p>
        </div>
      </section>

      {data.counts.all === 0 ? (
        <section className="av-card av-notifications-empty">
          <div className="av-notifications-empty-icon" aria-hidden="true"><NotificationsIcon width={28} height={28} /></div>
          <h2 className="av-section-title">You&apos;re all caught up</h2>
          <p className="av-section-subtitle">Important updates about your transfers and disputes will appear here.</p>
        </section>
      ) : (
        <>
          <section className="av-card av-collections-toolbar" aria-label="Notification filters">
            <div className="av-collections-filters" role="tablist" aria-label="Channel filters">
              {CHANNEL_FILTERS.map((f) => {
                const active = activeChannel === f.value;
                const count = data.counts[f.countKey];
                return (
                  <Link
                    key={f.value}
                    href={buildHref({ channel: f.value, page: 1 })}
                    className={"av-filter-pill" + (active ? " is-active" : "")}
                    aria-current={active ? "true" : undefined}
                  >
                    <span>{f.label}</span>
                    <span className="av-filter-count">{count}</span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label="Notifications">
            {groups.length === 0 ? (
              <div className="av-card av-collections-empty">
                <h2 className="av-section-title">No notifications</h2>
                <p className="av-section-subtitle">No notifications match this channel.</p>
                <div style={{ marginTop: 20 }}><Link className="av-btn av-btn-secondary" href={buildHref({ channel: "ALL", page: 1 })}>Show all</Link></div>
              </div>
            ) : (
              groups.map((group) => (
                <div key={group.label} className="av-notification-group">
                  <h2 className="av-notification-group-label">{group.label}</h2>
                  <ul className="av-notification-list">
                    {group.items.map((item) => <NotificationItem key={item.id} item={item} />)}
                  </ul>
                </div>
              ))
            )}
          </section>

          {data.totalPages > 1 ? (
            <div className="av-collections-pagination">
              <p className="av-collections-pagination-text">Showing {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}</p>
              <div className="av-collections-pagination-actions">
                {data.page > 1 ? <Link className="av-btn av-btn-secondary" href={buildHref({ channel: activeChannel, page: data.page - 1 })}>Previous</Link> : <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Previous</span>}
                <span className="av-collections-page-indicator">Page {data.page} of {data.totalPages}</span>
                {data.page < data.totalPages ? <Link className="av-btn av-btn-secondary" href={buildHref({ channel: activeChannel, page: data.page + 1 })}>Next</Link> : <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Next</span>}
              </div>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
