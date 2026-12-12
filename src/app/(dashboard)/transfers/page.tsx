import Link from "next/link";
import { redirect } from "next/navigation";
import type { TransferStatus } from "@prisma/client";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCsrfToken } from "@/lib/auth/csrf";
import { getTransfersData, getTransferableArtworks, type TransferSort } from "@/modules/ownership/services/transfers";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { InitiateTransferButton } from "@/components/transfers/initiate-transfer-button";
import { transferStatusLabel, transferStatusTone } from "@/components/transfers/transfer-status";
import { ArrowRightIcon, ImageIcon, TransfersIcon } from "@/components/ui/icons";

type SearchParams = { tab?: string; q?: string; status?: string; sort?: string };

const TABS: Array<{ value: "all" | "sent" | "received" | "completed"; label: string }> = [
  { value: "all", label: "All Transfers" },
  { value: "sent", label: "Sent" },
  { value: "received", label: "Received" },
  { value: "completed", label: "Completed" },
];

const STATUS_FILTERS: Array<{ value: "ALL" | TransferStatus; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "ACCEPTED_BY_CURRENT_OWNER", label: "Accepted by Current Owner" },
  { value: "ACCEPTED_BY_NEW_OWNER", label: "Accepted by New Owner" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "FROZEN", label: "Frozen" },
  { value: "CANCELLED", label: "Cancelled" },
];

function buildHref(params: { tab?: string; q?: string; status?: string; sort?: string }): string {
  const sp = new URLSearchParams();
  if (params.tab && params.tab !== "all") sp.set("tab", params.tab);
  if (params.q) sp.set("q", params.q);
  if (params.status && params.status !== "ALL") sp.set("status", params.status);
  if (params.sort && params.sort !== "newest") sp.set("sort", params.sort);
  const qs = sp.toString();
  return "/transfers" + (qs ? "?" + qs : "");
}

function StatusBadge({ status }: { status: string }) {
  const tone = transferStatusTone(status);
  return (
    <span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>
      {transferStatusLabel(status)}
    </span>
  );
}

function Thumbnail({ url, title }: { url: string | null; title: string }) {
  if (!url) {
    return (
      <div className="av-transfer-thumb av-transfer-thumb-placeholder" aria-hidden="true">
        <ImageIcon width={20} height={20} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="av-transfer-thumb" src={url} alt={title} />
  );
}

function SummaryCard({ label, value, note, icon }: { label: string; value: number; note: string; icon: React.ReactNode }) {
  return (
    <section className="av-card av-transfer-stat">
      <div className="av-transfer-stat-head">
        <p className="av-transfer-stat-label">{label}</p>
        <div className="av-transfer-stat-icon" aria-hidden="true">{icon}</div>
      </div>
      <p className="av-transfer-stat-value">{value}</p>
      <p className="av-transfer-stat-note">{note}</p>
    </section>
  );
}

export default async function TransfersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role !== "ARTIST" && user.role !== "COLLECTOR") {
    return (
      <DashboardPageScaffold eyebrow="Ownership" title="Transfers" description="Manage artwork ownership transfers and track changes to registered ownership.">
        <AccessDeniedCard message="Ownership transfer actions are only available to artist and collector accounts." />
      </DashboardPageScaffold>
    );
  }

  const sp = await searchParams;
  const tab = sp.tab === "sent" || sp.tab === "received" || sp.tab === "completed" ? sp.tab : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const status = typeof sp.status === "string" ? sp.status : "ALL";
  const sort = (sp.sort === "oldest" ? "oldest" : "newest") as TransferSort;

  const [data, artworks, csrfToken] = await Promise.all([
    getTransfersData(user, { tab, q, status: status as TransferStatus | "ALL", sort }),
    getTransferableArtworks(user),
    getCsrfToken(),
  ]);

  if ("denied" in data) {
    return <DashboardPageScaffold eyebrow="Ownership" title="Transfers" description="Manage artwork ownership transfers."><AccessDeniedCard message={data.reason} /></DashboardPageScaffold>;
  }

  const activeTab = TABS.some((t) => t.value === tab) ? tab : "all";
  const activeStatus = STATUS_FILTERS.some((s) => s.value === status) ? status : "ALL";

  const counts = data.counts;

  return (
    <main className="av-transfers-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">OWNERSHIP</p>
          <h1 className="av-page-title">Transfers</h1>
          <p className="av-page-subtitle">Manage artwork ownership transfers and track changes to registered ownership.</p>
        </div>
        <div className="av-collections-header-action">
          <InitiateTransferButton csrfToken={csrfToken} userEmail={user.email} artworks={artworks} />
        </div>
      </section>

      <section className="av-transfer-stats" aria-label="Transfer summary">
        <SummaryCard label="Pending Transfers" value={counts.pending} note="Requests still in progress." icon={<TransfersIcon width={18} height={18} />} />
        <SummaryCard label="Awaiting My Acceptance" value={counts.awaitingMyAcceptance} note="Requests waiting for your response." icon={<ArrowRightIcon width={18} height={18} />} />
        <SummaryCard label="Completed Transfers" value={counts.completed} note="Confirmed ownership changes." icon={<TransfersIcon width={18} height={18} />} />
        <SummaryCard label="Frozen Transfers" value={counts.frozen} note="Paused pending conflict review." icon={<TransfersIcon width={18} height={18} />} />
      </section>

      <section className="av-card av-transfers-toolbar" aria-label="Transfer filters">
        <div className="av-collections-filters" role="tablist" aria-label="Transfer views">
          {TABS.map((t) => {
            const active = activeTab === t.value;
            return (
              <Link
                key={t.value}
                href={buildHref({ tab: t.value, q, status: activeStatus, sort })}
                className={"av-filter-pill" + (active ? " is-active" : "")}
                aria-current={active ? "true" : undefined}
              >
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="av-collections-toolbar-right">
          <form className="av-collections-search" action="/transfers" method="get" role="search">
            {activeTab !== "all" ? <input type="hidden" name="tab" value={activeTab} /> : null}
            {activeStatus !== "ALL" ? <input type="hidden" name="status" value={activeStatus} /> : null}
            {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
            <label className="sr-only" htmlFor="transfer-q">Search transfers by artwork title or reference</label>
            <input id="transfer-q" name="q" defaultValue={q} className="av-input av-collections-search-input" type="search" placeholder="Search by artwork title or reference…" />
            <button className="av-btn av-btn-secondary av-collections-search-btn" type="submit">Search</button>
            {q ? <Link className="av-btn av-btn-secondary av-collections-search-btn" href={buildHref({ tab: activeTab, status: activeStatus, sort })}>Clear</Link> : null}
          </form>

          <form className="av-collections-sort" action="/transfers" method="get">
            {activeTab !== "all" ? <input type="hidden" name="tab" value={activeTab} /> : null}
            {q ? <input type="hidden" name="q" value={q} /> : null}
            {activeStatus !== "ALL" ? <input type="hidden" name="status" value={activeStatus} /> : null}
            <label className="sr-only" htmlFor="transfer-status-filter">Filter by status</label>
            <select id="transfer-status-filter" name="status" className="av-select av-collections-sort-select" defaultValue={activeStatus}>
              {STATUS_FILTERS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <label className="sr-only" htmlFor="transfer-sort">Sort transfers</label>
            <select id="transfer-sort" name="sort" className="av-select av-collections-sort-select" defaultValue={sort}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <button className="av-btn av-btn-secondary av-collections-search-btn" type="submit">Apply</button>
          </form>
        </div>
      </section>

      <section aria-label="Transfer records">
        {data.transfers.length === 0 ? (
          <div className="av-card av-collections-empty">
            <p className="av-overview-eyebrow">Transfers</p>
            <h2 className="av-section-title">
              {activeTab === "received" ? "No incoming requests" : activeTab === "sent" ? "No outgoing requests" : "No transfers yet"}
            </h2>
            <p className="av-section-subtitle">
              {activeTab === "received"
                ? "You don't have any transfer requests awaiting your acceptance."
                : activeTab === "sent"
                  ? "You haven't initiated any transfers yet."
                  : q || activeStatus !== "ALL"
                    ? "No transfers match your current filters."
                    : "Ownership transfers you initiate or receive will appear here."}
            </p>
            {activeTab === "all" && !q && activeStatus === "ALL" ? (
              <p className="av-section-subtitle" style={{ marginTop: 12 }}>
                Transfers require explicit confirmation from both the current owner and the new owner. Conflicting claims are frozen for review.
              </p>
            ) : (
              <div style={{ marginTop: 20 }}><Link className="av-btn av-btn-secondary" href="/transfers">Clear filters</Link></div>
            )}
          </div>
        ) : (
          <div className="av-transfer-list">
            <div className="av-transfer-list-head" aria-hidden="true">
              <span>Artwork</span>
              <span>Parties</span>
              <span>Initiated</span>
              <span>Status</span>
              <span className="av-transfer-list-head-actions">Actions</span>
            </div>
            <ul className="av-transfer-rows">
              {data.transfers.map((t) => (
                <li key={t.id} className="av-transfer-row">
                  <div className="av-transfer-cell av-transfer-cell-artwork">
                    <Thumbnail url={t.thumbnailUrl} title={t.artworkTitle} />
                    <div className="av-transfer-cell-copy">
                      <Link className="av-transfer-title" href={`/transfers/${t.id}`}>{t.artworkTitle}</Link>
                      <p className="av-transfer-ref">Ref {t.id.slice(0, 8).toUpperCase()}</p>
                    </div>
                  </div>
                  <div className="av-transfer-cell av-transfer-cell-parties">
                    <p className="av-transfer-party">
                      <span className="av-transfer-party-role">From</span> {t.currentOwnerEmail ?? t.initiatorEmail}
                    </p>
                    <p className="av-transfer-party">
                      <span className="av-transfer-party-role">To</span> {t.newOwnerEmail}
                    </p>
                  </div>
                  <div className="av-transfer-cell av-transfer-cell-date">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </div>
                  <div className="av-transfer-cell av-transfer-cell-status">
                    <StatusBadge status={t.status} />
                  </div>
                  <div className="av-transfer-cell av-transfer-cell-actions">
                    {t.pendingAction ? (
                      <Link className="av-btn av-btn-primary" href={`/transfers/${t.id}`}>Review Request</Link>
                    ) : (
                      <Link className="av-btn av-btn-secondary" href={`/transfers/${t.id}`}>View Details</Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {data.total > data.transfers.length ? (
              <p className="av-collections-pagination-text">Showing {data.transfers.length} of {data.total} transfers.</p>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}
