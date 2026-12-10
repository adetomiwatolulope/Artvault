import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCollectionsData, type CollectionSort, type CollectionStatus } from "@/modules/artworks/services/collections";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";

type SearchParams = { q?: string; status?: string; sort?: string; page?: string };

const STATUS_FILTERS: Array<{ value: "ALL" | CollectionStatus; label: string; countKey: "all" | "draft" | "pending" | "verified" | "disputed" }> = [
  { value: "ALL", label: "All", countKey: "all" },
  { value: "DRAFT", label: "Draft", countKey: "draft" },
  { value: "PENDING_VERIFICATION", label: "Pending Verification", countKey: "pending" },
  { value: "VERIFIED", label: "Verified", countKey: "verified" },
  { value: "DISPUTED", label: "Disputed", countKey: "disputed" },
];

function statusLabel(status: string): string {
  switch (status) {
    case "VERIFIED": return "Verified";
    case "PENDING_VERIFICATION": return "Pending Verification";
    case "DRAFT": return "Draft";
    case "DISPUTED": return "Disputed";
    default: return status;
  }
}

function statusTone(status: string): { bg: string; fg: string; border: string } {
  switch (status) {
    case "VERIFIED": return { bg: "var(--av-primitives-success-colors-success-95, #dcfee8)", fg: "var(--av-primitives-success-colors-success-20, #033914)", border: "var(--av-primitives-success-colors-success-80, #9cfcbd)" };
    case "PENDING_VERIFICATION": return { bg: "var(--av-primitives-warning-colors-warning-95, #fdf1de)", fg: "var(--av-primitives-warning-colors-warning-20, #3a2603)", border: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)" };
    case "DISPUTED": return { bg: "var(--av-primitives-error-colors-error-95, #fde7e7)", fg: "var(--av-primitives-error-colors-error-20, #3a0405)", border: "var(--av-primitives-error-colors-error-80, #f9a8a9)" };
    default: return { bg: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)", fg: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)", border: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)" };
  }
}

function buildHref(params: { q?: string; status?: string; sort?: string; page?: number }): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status && params.status !== "ALL") sp.set("status", params.status);
  if (params.sort && params.sort !== "recent") sp.set("sort", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return "/collections" + (qs ? "?" + qs : "");
}

export default async function CollectionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const status = typeof sp.status === "string" ? sp.status : "ALL";
  const sort = (sp.sort === "oldest" || sp.sort === "title_asc" || sp.sort === "title_desc" ? sp.sort : "recent") as CollectionSort;
  const page = Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1;

  const data = await getCollectionsData(user, { q, status: status as CollectionStatus | "ALL", sort, page });

  if ("denied" in data) {
    return <DashboardPageScaffold eyebrow="REGISTRY COLLECTION" title="Collections" description="Artwork records associated with your account."><AccessDeniedCard message={data.reason} /></DashboardPageScaffold>;
  }

  const activeStatus = STATUS_FILTERS.some((f) => f.value === status) ? status : "ALL";
  const canRegister = user.role === "ARTIST";
  const identityPassed = user.verificationStatus === "PASSED";

  return (
    <main className="av-collections-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">REGISTRY COLLECTION</p>
          <h1 className="av-page-title">Your artworks</h1>
          <p className="av-page-subtitle">Manage your registered artworks, track verification progress, and view their records.</p>
        </div>
        <div className="av-collections-header-action">
          {canRegister ? (
            <div className="av-collections-cta-wrap">
              <Link className="av-btn av-btn-primary" href="/register-artwork">+ Register artwork</Link>
              {!identityPassed ? <p className="av-collections-cta-note">Identity verification must pass before your first registration.</p> : null}
            </div>
          ) : user.role === "GALLERY" ? (
            <p className="av-collections-cta-note av-collections-cta-note-inline">Gallery-assisted registration is a Phase 2 workflow and is not active.</p>
          ) : null}
        </div>
      </section>

      <section className="av-collections-stats" aria-label="Artwork summary">
        {[
          { label: "All artworks", value: data.counts.all },
          { label: "Verified", value: data.counts.verified },
          { label: "Pending verification", value: data.counts.pending },
          { label: "Draft", value: data.counts.draft },
          { label: "Disputed", value: data.counts.disputed },
        ].map((stat) => (
          <div key={stat.label} className="av-collections-stat">
            <p className="av-collections-stat-value">{stat.value}</p>
            <p className="av-collections-stat-label">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="av-card av-collections-toolbar" aria-label="Filters and search">
        <div className="av-collections-filters" role="tablist" aria-label="Status filters">
          {STATUS_FILTERS.map((f) => {
            const active = activeStatus === f.value;
            const count = data.counts[f.countKey];
            return (
              <Link
                key={f.value}
                href={buildHref({ q, status: f.value, sort, page: 1 })}
                className={"av-filter-pill" + (active ? " is-active" : "")}
                aria-current={active ? "true" : undefined}
              >
                <span>{f.label}</span>
                <span className="av-filter-count">{count}</span>
              </Link>
            );
          })}
        </div>

        <div className="av-collections-toolbar-right">
          <form className="av-collections-search" action="/collections" method="get" role="search">
            {activeStatus !== "ALL" ? <input type="hidden" name="status" value={activeStatus} /> : null}
            {sort !== "recent" ? <input type="hidden" name="sort" value={sort} /> : null}
            <label className="sr-only" htmlFor="collection-q">Search artworks by title or registry ID</label>
            <input id="collection-q" name="q" defaultValue={q} className="av-input av-collections-search-input" type="search" placeholder="Search artworks by title or registry ID..." />
            <button className="av-btn av-btn-secondary av-collections-search-btn" type="submit">Search</button>
            {q ? <Link className="av-btn av-btn-secondary av-collections-search-btn" href={buildHref({ status: activeStatus, sort, page: 1 })}>Clear</Link> : null}
          </form>

          <form className="av-collections-sort" action="/collections" method="get">
            {q ? <input type="hidden" name="q" value={q} /> : null}
            {activeStatus !== "ALL" ? <input type="hidden" name="status" value={activeStatus} /> : null}
            <label className="sr-only" htmlFor="collection-sort">Sort artworks</label>
            <select id="collection-sort" name="sort" className="av-select av-collections-sort-select" defaultValue={sort}>
              <option value="recent">Recently Added</option>
              <option value="oldest">Oldest Added</option>
              <option value="title_asc">Title: A–Z</option>
              <option value="title_desc">Title: Z–A</option>
            </select>
            <button className="av-btn av-btn-secondary av-collections-search-btn" type="submit">Sort</button>
          </form>
        </div>
      </section>

      <section aria-label="Artwork records">
        {data.total === 0 ? (
          <div className="av-card av-collections-empty">
            {q ? (
              <>
                <p className="av-overview-eyebrow">Search</p>
                <h2 className="av-section-title">No artworks found</h2>
                <p className="av-section-subtitle">Try another title or registry ID, or adjust your filters.</p>
                <div style={{ marginTop: 20 }}><Link className="av-btn av-btn-secondary" href={buildHref({ status: activeStatus, sort, page: 1 })}>Clear search</Link></div>
              </>
            ) : activeStatus !== "ALL" ? (
              <>
                <p className="av-overview-eyebrow">Filter</p>
                <h2 className="av-section-title">No artworks in this category</h2>
                <p className="av-section-subtitle">There are currently no artworks matching this status.</p>
                <div style={{ marginTop: 20 }}><Link className="av-btn av-btn-secondary" href={buildHref({ q, status: "ALL", sort, page: 1 })}>Show all artworks</Link></div>
              </>
            ) : (
              <>
                <p className="av-overview-eyebrow">Collection</p>
                <h2 className="av-section-title">Your collection starts here</h2>
                <p className="av-section-subtitle">Register your first artwork to create its digital identity and begin building its provenance record.</p>
                {canRegister ? (
                  <div style={{ marginTop: 20, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <Link className="av-btn av-btn-primary" href="/register-artwork">Register your first artwork</Link>
                    {!identityPassed ? <span className="av-collections-cta-note">Identity verification must pass before your first registration.</span> : null}
                  </div>
                ) : <p className="av-section-subtitle" style={{ marginTop: 16 }}>No artwork records are available for this account.</p>}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="av-collections-grid">
              {data.artworks.map((artwork) => {
                const tone = statusTone(artwork.status);
                const year = new Date(artwork.creationDate).getUTCFullYear();
                return (
                  <article key={artwork.id} className="av-collection-card">
                    <Link className="av-collection-card-link" href={"/collections/" + artwork.id} aria-label={"View " + artwork.title}>
                      <div className="av-collection-media" aria-hidden="true">
                        <div className="av-collection-media-placeholder">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.2"/><path d="m21 15-4.8-4.8a1 1 0 0 0-1.4 0L5 20"/></svg>
                          <span>{artwork.imageCount > 0 ? "Image stored privately" : "No image uploaded"}</span>
                        </div>
                      </div>
                      <div className="av-collection-body">
                        <div className="av-collection-top">
                          <div className="av-collection-title-wrap">
                            <h2 className="av-collection-title">{artwork.title}</h2>
                            <p className="av-collection-id">Record {artwork.id.slice(0, 8).toUpperCase()} · {year}</p>
                          </div>
                          <span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>{statusLabel(artwork.status)}</span>
                        </div>
                        <p className="av-collection-meta">{artwork.medium}</p>
                        <p className="av-collection-meta">{artwork.dimensions}</p>
                        <p className="av-collection-record-note">{artwork.imageCount} image{artwork.imageCount === 1 ? "" : "s"} on record</p>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>

            <div className="av-collections-pagination" aria-label="Pagination">
              <p className="av-collections-pagination-text">Showing {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}</p>
              <div className="av-collections-pagination-actions">
                {data.page > 1 ? <Link className="av-btn av-btn-secondary" href={buildHref({ q, status: activeStatus, sort, page: data.page - 1 })}>Previous</Link> : <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Previous</span>}
                <span className="av-collections-page-indicator">Page {data.page} of {data.totalPages}</span>
                {data.page < data.totalPages ? <Link className="av-btn av-btn-secondary" href={buildHref({ q, status: activeStatus, sort, page: data.page + 1 })}>Next</Link> : <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Next</span>}
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
