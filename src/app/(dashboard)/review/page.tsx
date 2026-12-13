import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getReviewQueue, type ReviewQueueTab } from "@/modules/verification/services/review";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import {
  artworkStatusLabel,
  artworkStatusTone,
} from "@/components/artworks/artwork-status";
import { ArrowRightIcon, ClockIcon, ImageIcon, VerifyProvenanceIcon } from "@/components/ui/icons";

type SearchParams = { tab?: string; q?: string };

const TABS: Array<{ value: ReviewQueueTab; label: string; countKey: "pending" | "duplicateFlags" }> = [
  { value: "pending", label: "All pending", countKey: "pending" },
  { value: "duplicate_flags", label: "Duplicate flags", countKey: "duplicateFlags" },
];

function buildHref(params: { tab?: string; q?: string }): string {
  const sp = new URLSearchParams();
  if (params.tab && params.tab !== "pending") sp.set("tab", params.tab);
  if (params.q) sp.set("q", params.q);
  const qs = sp.toString();
  return "/review" + (qs ? "?" + qs : "");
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

function StatusBadge({ status }: { status: string }) {
  const tone = artworkStatusTone(status);
  return (
    <span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>
      {artworkStatusLabel(status)}
    </span>
  );
}

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role !== "PLATFORM_REVIEWER") {
    return (
      <DashboardPageScaffold eyebrow="Verification" title="Review queue" description="Human review of submitted artwork verification.">
        <AccessDeniedCard message="The verification queue is available to platform reviewer accounts only." />
      </DashboardPageScaffold>
    );
  }

  const sp = await searchParams;
  const tab: ReviewQueueTab = sp.tab === "duplicate_flags" ? "duplicate_flags" : "pending";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";

  const data = await getReviewQueue(user, { tab, q });
  if ("denied" in data) {
    return (
      <DashboardPageScaffold eyebrow="Verification" title="Review queue" description="Human review of submitted artwork verification.">
        <AccessDeniedCard message={data.reason} />
      </DashboardPageScaffold>
    );
  }

  const activeTab = data.tab;

  return (
    <main className="av-transfers-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">VERIFICATION</p>
          <h1 className="av-page-title">Review queue</h1>
          <p className="av-page-subtitle">
            Human review of submitted artwork. Duplicate similarity flags are advisory; only a platform reviewer can record a verdict or approve verification.
          </p>
        </div>
      </section>

      <section className="av-transfer-stats" aria-label="Verification summary">
        <SummaryCard label="Pending submissions" value={data.counts.pending} note="Artworks awaiting an authorized reviewer decision." icon={<ClockIcon width={18} height={18} />} />
        <SummaryCard label="Duplicate flags" value={data.counts.duplicateFlags} note="Submissions with at least one unresolved flag." icon={<ImageIcon width={18} height={18} />} />
        <SummaryCard label="Verified artworks" value={data.counts.verified} note="Records approved after human review." icon={<VerifyProvenanceIcon width={18} height={18} />} />
      </section>

      <section className="av-card av-collections-toolbar" aria-label="Review filters">
        <div className="av-collections-filters" role="tablist" aria-label="Review views">
          {TABS.map((item) => {
            const active = activeTab === item.value;
            return (
              <Link
                key={item.value}
                href={buildHref({ tab: item.value, q })}
                className={"av-filter-pill" + (active ? " is-active" : "")}
                aria-current={active ? "true" : undefined}
              >
                <span>{item.label}</span>
                <span className="av-filter-count">{data.counts[item.countKey]}</span>
              </Link>
            );
          })}
        </div>

        <div className="av-collections-toolbar-right">
          <form className="av-collections-search" action="/review" method="get" role="search">
            {activeTab !== "pending" ? <input type="hidden" name="tab" value={activeTab} /> : null}
            <label className="sr-only" htmlFor="review-q">Search by artwork, artist, or reference</label>
            <input
              id="review-q"
              name="q"
              defaultValue={q}
              className="av-input av-collections-search-input"
              type="search"
              placeholder="Search by artwork, artist, or reference…"
            />
            <button className="av-btn av-btn-secondary av-collections-search-btn" type="submit">Search</button>
            {q ? <Link className="av-btn av-btn-secondary av-collections-search-btn" href={buildHref({ tab: activeTab })}>Clear</Link> : null}
          </form>
        </div>
      </section>

      <section aria-label="Verification submissions">
        {data.items.length === 0 ? (
          <div className="av-card av-collections-empty">
            <p className="av-overview-eyebrow">Review queue</p>
            <h2 className="av-section-title">{q ? "No matching submissions" : activeTab === "duplicate_flags" ? "No duplicate flags pending" : "Nothing awaiting review"}</h2>
            <p className="av-section-subtitle">
              {q
                ? "No submissions match your search."
                : activeTab === "duplicate_flags"
                  ? "No submitted artwork currently has an unresolved duplicate flag."
                  : "Submitted artworks will appear here for human verification review."}
            </p>
            {q ? (
              <div style={{ marginTop: 20 }}><Link className="av-btn av-btn-secondary" href={buildHref({ tab: activeTab })}>Clear search</Link></div>
            ) : null}
          </div>
        ) : (
          <div className="av-review-list">
            <div className="av-review-list-head" aria-hidden="true">
              <span>Artwork</span>
              <span>Artist</span>
              <span>Submitted</span>
              <span>Duplicate flags</span>
              <span>Status</span>
              <span className="av-review-cell-actions">Action</span>
            </div>
            <ul className="av-review-rows">
              {data.items.map((item) => (
                <li key={item.id} className="av-review-row">
                  <div className="av-review-artwork">
                    {item.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="av-review-thumb" src={item.thumbnailUrl} alt={item.title} />
                    ) : (
                      <div className="av-review-thumb av-review-thumb-placeholder" aria-hidden="true">
                        <ImageIcon width={20} height={20} />
                      </div>
                    )}
                    <div className="av-review-artwork-copy">
                      <Link className="av-review-title" href={`/review/${item.id}`}>{item.title}</Link>
                      <p className="av-review-sub">{item.medium} • {item.dimensions}</p>
                      <p className="av-review-sub">Ref {item.id.slice(0, 8).toUpperCase()}</p>
                    </div>
                  </div>
                  <div>
                    <p className="av-review-meta">{item.artistName}</p>
                    <p className="av-review-sub">{item.artistEmail}</p>
                  </div>
                  <div>
                    <p className="av-review-meta">{new Date(item.submittedAt).toLocaleDateString()}</p>
                    <p className="av-review-sub">{new Date(item.submittedAt).toLocaleTimeString()}</p>
                  </div>
                  <div className="av-review-flags">
                    {item.confirmedFlagCount > 0 ? (
                      <span className="av-review-flag-badge is-danger">{item.confirmedFlagCount} confirmed match{item.confirmedFlagCount === 1 ? "" : "es"}</span>
                    ) : null}
                    {item.pendingFlagCount > 0 ? (
                      <span className="av-review-flag-badge is-warning">{item.pendingFlagCount} pending flag{item.pendingFlagCount === 1 ? "" : "s"}</span>
                    ) : null}
                    {item.confirmedFlagCount === 0 && item.pendingFlagCount === 0 ? (
                      <span className="av-review-flag-badge is-muted">None</span>
                    ) : null}
                  </div>
                  <div>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="av-review-cell-actions">
                    <Link className="av-btn av-btn-primary" href={`/review/${item.id}`}>
                      Review <ArrowRightIcon width={14} height={14} />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            {data.items.length < data.total ? (
              <p className="av-collections-pagination-text" style={{ padding: "16px 20px 0" }}>
                Showing {data.items.length} of {data.total} submission{data.total === 1 ? "" : "s"} in this view.
              </p>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}
