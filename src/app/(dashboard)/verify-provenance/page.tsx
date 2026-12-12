import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { searchProvenanceArtworks, getProvenanceDetail } from "@/modules/ownership/services/provenance";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { ArrowRightIcon, ImageIcon } from "@/components/ui/icons";

type SearchParams = { q?: string; artworkId?: string; historyPage?: string };

function statusLabel(status: string): string {
  return status === "VERIFIED" ? "Verified" : status === "DISPUTED" ? "Disputed" : status;
}

function statusTone(status: string): { bg: string; fg: string; border: string } {
  if (status === "VERIFIED") {
    return {
      bg: "var(--av-primitives-success-colors-success-95, #dcfee8)",
      fg: "var(--av-primitives-success-colors-success-20, #036324)",
      border: "var(--av-primitives-success-colors-success-80, #9cfcbd)",
    };
  }
  return {
    bg: "var(--av-primitives-error-colors-error-95, #fddede)",
    fg: "var(--av-primitives-error-colors-error-20, #5f0708)",
    border: "var(--av-primitives-error-colors-error-80, #f8a0a1)",
  };
}

function StatusBadge({ status }: { status: string }) {
  const tone = statusTone(status);
  return (
    <span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>
      {statusLabel(status)}
    </span>
  );
}

function ArtworkMedia({ url, title, tall }: { url: string | null; title: string; tall?: boolean }) {
  if (tall) {
    if (!url) {
      return (
        <div className="av-prov-media-tall av-prov-media-placeholder" aria-hidden="true">
          <ImageIcon width={28} height={28} />
        </div>
      );
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="av-prov-media-tall" src={url} alt={title} />
    );
  }
  if (!url) {
    return (
      <div className="av-collection-media-placeholder" aria-hidden="true">
        <ImageIcon width={28} height={28} />
        <span>Image stored privately</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="av-collection-media-img" src={url} alt={title} />
  );
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString();
}

function duplicateVerdictText(verdict: "PENDING" | "CONFIRMED_MATCH" | "FALSE_POSITIVE"): string {
  switch (verdict) {
    case "PENDING": return "An image similarity concern has been flagged and is awaiting human review.";
    case "CONFIRMED_MATCH": return "A platform reviewer confirmed an image match. This indicates image similarity, not by itself a final ruling on authenticity or ownership.";
    case "FALSE_POSITIVE": return "A platform reviewer determined that the flagged similarity was a false positive.";
  }
}

function duplicateVerdictLabel(verdict: "PENDING" | "CONFIRMED_MATCH" | "FALSE_POSITIVE"): string {
  switch (verdict) {
    case "PENDING": return "Pending review";
    case "CONFIRMED_MATCH": return "Confirmed match";
    case "FALSE_POSITIVE": return "False positive";
  }
}

export default async function VerifyProvenancePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role === "SUPER_ADMIN") {
    return (
      <DashboardPageScaffold eyebrow="Provenance" title="Verify Provenance" description="Explore an artwork's registered ownership history and review its provenance record.">
        <AccessDeniedCard message="Super Admin accounts do not have artwork content access." />
      </DashboardPageScaffold>
    );
  }

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const artworkId = typeof sp.artworkId === "string" ? sp.artworkId.trim() : "";
  const historyPage = Number.parseInt(typeof sp.historyPage === "string" ? sp.historyPage : "1", 10) || 1;

  const searchHref = (nextQ: string) => "/verify-provenance" + (nextQ ? `?q=${encodeURIComponent(nextQ)}` : "");
  const detailHref = (id: string) => "/verify-provenance?artworkId=" + encodeURIComponent(id) + (q ? `&q=${encodeURIComponent(q)}` : "");

  return (
    <main className="av-transfers-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">PROVENANCE</p>
          <h1 className="av-page-title">Verify Provenance</h1>
          <p className="av-page-subtitle">Explore an artwork&apos;s registered ownership history and review its provenance record.</p>
        </div>
      </section>

      <section className="av-card av-collections-toolbar av-prov-lookup" aria-label="Artwork lookup">
        <form className="av-collections-search" action="/verify-provenance" method="get" role="search">
          <label className="sr-only" htmlFor="prov-q">Enter artwork title or registry ID</label>
          <input
            id="prov-q"
            name="q"
            defaultValue={q}
            className="av-input av-collections-search-input"
            type="search"
            placeholder="Enter artwork title or registry ID"
            maxLength={120}
          />
          <button className="av-btn av-btn-primary av-collections-search-btn" type="submit">Verify Artwork</button>
          {q ? <Link className="av-btn av-btn-secondary av-collections-search-btn" href="/verify-provenance">Clear</Link> : null}
        </form>
      </section>

      {artworkId ? (
        <ProvenanceDetailView user={user} artworkId={artworkId} historyPage={historyPage} q={q} detailHref={detailHref} searchHref={searchHref} />
      ) : q ? (
        <SearchResultsView user={user} q={q} searchHref={searchHref} detailHref={detailHref} />
      ) : (
        <section className="av-card av-collections-empty">
          <p className="av-overview-eyebrow">Artwork lookup</p>
          <h2 className="av-section-title">Search for an artwork</h2>
          <p className="av-section-subtitle">
            Search for an artwork by title or registry ID to explore its registered provenance. Only verified and disputed artworks are shown in public provenance.
          </p>
        </section>
      )}
    </main>
  );
}

async function SearchResultsView({ user, q, searchHref, detailHref }: { user: AuthenticatedUser; q: string; searchHref: (q: string) => string; detailHref: (id: string) => string }) {
  const results = await searchProvenanceArtworks(user, { q });

  if (results.length === 0) {
    return (
      <section className="av-card av-collections-empty">
        <p className="av-overview-eyebrow">Search</p>
        <h2 className="av-section-title">No registered artwork found</h2>
        <p className="av-section-subtitle">No registered artwork found matching your search. Check the artwork title or registry ID and try again.</p>
        <div style={{ marginTop: 20 }}><Link className="av-btn av-btn-secondary" href={searchHref("")}>Clear search</Link></div>
      </section>
    );
  }

  return (
    <section aria-label="Search results">
      <div className="av-section-header">
        <div>
          <p className="av-section-kicker">Results</p>
          <h2 className="av-section-title">{results.length} matching artwork{results.length === 1 ? "" : "s"}</h2>
        </div>
      </div>
      <div className="av-collections-grid">
        {results.map((r) => {
          const year = new Date(r.creationDate).getUTCFullYear();
          return (
            <article key={r.id} className="av-collection-card">
              <Link className="av-collection-card-link" href={detailHref(r.id)} aria-label={"View provenance for " + r.title}>
                <div className="av-collection-media">
                  <ArtworkMedia url={r.thumbnailUrl} title={r.title} />
                </div>
                <div className="av-collection-body">
                  <div className="av-collection-top">
                    <div className="av-collection-title-wrap">
                      <h3 className="av-collection-title av-prov-card-title">{r.title}</h3>
                      <p className="av-collection-id">Ref {r.id.slice(0, 8).toUpperCase()} · {year}</p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="av-collection-meta">{r.medium}</p>
                  <p className="av-collection-meta">Created {formatDate(r.creationDate)}</p>
                  <span className="av-inline-link av-prov-card-link">View provenance <ArrowRightIcon width={14} height={14} /></span>
                </div>
              </Link>
            </article>
          );
        })}
      </div>
      <p className="av-collections-pagination-text" style={{ marginTop: 16 }}>
        <Link className="av-inline-link" href={searchHref("")}>Verify another artwork</Link>
      </p>
    </section>
  );
}

async function ProvenanceDetailView({
  user,
  artworkId,
  historyPage,
  q,
  detailHref,
  searchHref,
}: {
  user: AuthenticatedUser;
  artworkId: string;
  historyPage: number;
  q: string;
  detailHref: (id: string) => string;
  searchHref: (q: string) => string;
}) {
  const detail = await getProvenanceDetail(user, artworkId, historyPage);

  if ("denied" in detail) {
    return (
      <section className="av-card av-collections-empty">
        <h2 className="av-section-title">Artwork not available</h2>
        <p className="av-section-subtitle">{detail.reason}</p>
        {q ? <div style={{ marginTop: 16 }}><Link className="av-btn av-btn-secondary" href={searchHref(q)}>Back to search results</Link></div> : null}
      </section>
    );
  }

  const a = detail.artwork;
  const isCurrentOwner = detail.currentOwnerUserId === user.id;

  const pageBase = detailHref(artworkId);
  const pageParam = (page: number) => pageBase + (q ? `&q=${encodeURIComponent(q)}` : "") + `&historyPage=${page}`;

  return (
    <section className="av-prov-detail">
      <div className="av-section-header av-section-header-row">
        <div>
          <p className="av-section-kicker">Artwork provenance</p>
          <h2 className="av-section-title">{a.title}</h2>
        </div>
        <div className="av-prov-detail-actions">
          {q ? <Link className="av-btn av-btn-secondary" href={searchHref(q)}>Back to Search Results</Link> : null}
          <Link className="av-btn av-btn-secondary" href="/verify-provenance">Verify Another Artwork</Link>
        </div>
      </div>

      <div className="av-prov-grid">
        <section className="av-card av-prov-card">
          <ArtworkMedia url={a.thumbnailUrl} title={a.title} tall />
          <div className="av-prov-card-body">
            <div className="av-prov-card-top">
              <StatusBadge status={a.status} />
              <span className="av-prov-ref">Ref {a.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <h3 className="av-prov-title">{a.title}</h3>
            <dl className="av-prov-meta">
              <div><dt>Medium</dt><dd>{a.medium}</dd></div>
              <div><dt>Dimensions</dt><dd>{a.dimensions}</dd></div>
              <div><dt>Creation date</dt><dd>{formatDate(a.creationDate)}</dd></div>
              <div><dt>Registered</dt><dd>{new Date(a.createdAt).toLocaleDateString()}</dd></div>
            </dl>
            <div className="av-prov-links">
              <Link className="av-inline-link" href={`/collections/${a.id}`}>View Artwork Details <ArrowRightIcon width={14} height={14} /></Link>
              {isCurrentOwner ? <Link className="av-inline-link" href="/transfers">Manage ownership <ArrowRightIcon width={14} height={14} /></Link> : null}
            </div>
          </div>
        </section>

        <div className="av-prov-stack">
          <section className="av-card av-prov-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Ownership</p>
              <h3 className="av-section-title">Current Registered Ownership</h3>
            </div>
            {detail.currentOwnership ? (
              <div className="av-prov-current-owner">
                <p className="av-prov-current-owner-name">{detail.currentOwnership.displayName}</p>
                <p className="av-prov-current-owner-since">Registered owner since {formatDate(detail.currentOwnership.startedAt)}</p>
                {detail.currentOwnership.possiblyOutdated ? (
                  <div className="av-warning-note" role="note">
                    <p className="av-warning-note-title">Possibly outdated record</p>
                    <p className="av-warning-note-text">This ownership record has been marked as possibly outdated. Additional verification may be needed before relying on this record.</p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="av-section-subtitle">No current ownership record is available for this artwork.</p>
            )}
          </section>

          {a.status === "DISPUTED" ? (
            <section className="av-card av-prov-card av-prov-disputed-note" role="note">
              <p className="av-disputed-title">Disputed ownership record</p>
              <p className="av-disputed-text">This artwork has a disputed ownership record. Review the available provenance information carefully. ArtVault does not declare either party the rightful owner.</p>
            </section>
          ) : (
            <section className="av-card av-prov-card av-prov-verified-note" role="note">
              <p className="av-verified-title">Verified artwork</p>
              <p className="av-verified-text">This artwork has completed ArtVault&apos;s defined platform verification workflow. Verification is completed by an authorized platform reviewer.</p>
            </section>
          )}

          <section className="av-card av-prov-card">
            <div className="av-section-header">
              <p className="av-section-kicker">History</p>
              <h3 className="av-section-title">Ownership History</h3>
            </div>
            {detail.ownershipHistory.length === 0 ? (
              <p className="av-section-subtitle">No ownership history is currently available for this artwork.</p>
            ) : (
              <>
                <ol className="av-prov-timeline">
                  {detail.ownershipHistory.map((entry) => (
                    <li key={entry.id} className={"av-prov-timeline-item" + (entry.current ? " is-current" : "")}>
                      <div className="av-prov-timeline-dot" aria-hidden="true" />
                      <div className="av-prov-timeline-copy">
                        <div className="av-prov-timeline-head">
                          <p className="av-prov-timeline-owner">{entry.displayName}</p>
                          {entry.current ? <span className="av-prov-current-tag">Current owner</span> : null}
                          {entry.possiblyOutdated ? <span className="av-prov-outdated-tag">Possibly outdated</span> : null}
                        </div>
                        <p className="av-prov-timeline-dates">
                          {formatDate(entry.startedAt)}{entry.endedAt ? ` — ${formatDate(entry.endedAt)}` : " — present"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
                {detail.ownershipTotalPages > 1 ? (
                  <div className="av-prov-pagination">
                    {detail.ownershipPage > 1 ? <Link className="av-btn av-btn-secondary" href={pageParam(detail.ownershipPage - 1)}>Previous</Link> : <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Previous</span>}
                    <span className="av-prov-pagination-text">Page {detail.ownershipPage} of {detail.ownershipTotalPages}</span>
                    {detail.ownershipPage < detail.ownershipTotalPages ? <Link className="av-btn av-btn-secondary" href={pageParam(detail.ownershipPage + 1)}>Next</Link> : <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Next</span>}
                  </div>
                ) : null}
              </>
            )}
          </section>

          <section className="av-card av-prov-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Transfers</p>
              <h3 className="av-section-title">Confirmed Transfer History</h3>
            </div>
            {detail.transfers.length === 0 ? (
              <p className="av-section-subtitle">No confirmed ownership transfers are recorded for this artwork.</p>
            ) : (
              <ul className="av-prov-transfers">
                {detail.transfers.map((t) => (
                  <li key={t.id} className="av-prov-transfer">
                    <div className="av-prov-transfer-flow">
                      <span className="av-prov-transfer-party">{t.previousOwner}</span>
                      <ArrowRightIcon width={16} height={16} className="av-prov-transfer-arrow" />
                      <span className="av-prov-transfer-party">{t.newOwner}</span>
                    </div>
                    <p className="av-prov-transfer-meta">Confirmed {new Date(t.confirmedAt).toLocaleString()} · Ref {t.id.slice(0, 8).toUpperCase()}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="av-card av-prov-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Image similarity</p>
              <h3 className="av-section-title">Image Similarity &amp; Duplicate Checks</h3>
            </div>
            {detail.duplicateFlags.length === 0 ? (
              <p className="av-section-subtitle">No duplicate or near-duplicate image flags are recorded for this artwork.</p>
            ) : (
              <ul className="av-prov-duplicates">
                {detail.duplicateFlags.map((f, i) => (
                  <li key={i} className={"av-prov-duplicate av-prov-duplicate-" + f.verdict.toLowerCase()}>
                    <p className="av-prov-duplicate-label">{duplicateVerdictLabel(f.verdict)}</p>
                    <p className="av-prov-duplicate-text">{duplicateVerdictText(f.verdict)}</p>
                    {f.reviewedAt ? <p className="av-prov-duplicate-meta">Reviewed {new Date(f.reviewedAt).toLocaleDateString()}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="av-card av-prov-card av-prov-limitations">
            <div className="av-section-header">
              <p className="av-section-kicker">Important</p>
              <h3 className="av-section-title">Provenance limitations</h3>
            </div>
            <p className="av-prov-limitation-text">
              ArtVault provides a digital record of artwork registration and recorded ownership history. These records help users review the information registered on the platform, but they do not independently guarantee that an artwork is genuine or establish legal ownership.
            </p>
            <p className="av-prov-limitation-text">
              ArtVault securely stores and hashes uploaded certificates, but does not verify whether the organization that issued a certificate is legitimate.
            </p>
            <p className="av-prov-limitation-text">
              ArtVault is not a legally binding ownership registry, a proof of authenticity, or a replacement for independent due diligence.
            </p>
          </section>
        </div>
      </div>
    </section>
  );
}
