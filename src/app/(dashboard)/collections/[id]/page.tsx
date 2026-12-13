import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCsrfToken } from "@/lib/auth/csrf";
import { getArtworkDetail } from "@/modules/artworks/services/detail";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { AddendumForm } from "@/components/artworks/addendum-form";
import {
  artworkStatusLabel,
  artworkStatusTone,
  duplicateVerdictLabel,
  duplicateVerdictTone,
} from "@/components/artworks/artwork-status";
import { ImageIcon } from "@/components/ui/icons";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "Owner";
  const head = local.slice(0, 1) || "o";
  return `${head}${"*".repeat(Math.max(3, local.length - 1))}@${domain}`;
}

function formatPrice(amountMinor: number | null, currency: string | null, type: string | null): string {
  if (amountMinor === null || !currency) return "Not disclosed";
  const amount = `${currency} ${(amountMinor / 100).toFixed(2)}`;
  return type ? `${amount} (${type.replaceAll("_", " ").toLowerCase()})` : amount;
}

export default async function ArtworkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const detail = await getArtworkDetail(user, id);

  if ("denied" in detail) {
    return (
      <DashboardPageScaffold eyebrow="Collection" title="Artwork record" description="Artwork record details.">
        <AccessDeniedCard message={detail.reason} backHref="/collections" />
      </DashboardPageScaffold>
    );
  }

  const csrfToken = detail.canAddAddendum ? await getCsrfToken() : null;
  const tone = artworkStatusTone(detail.status);
  const pendingFlags = detail.duplicateFlags.filter((flag) => flag.verdict === "PENDING").length;
  const confirmedFlags = detail.duplicateFlags.filter((flag) => flag.verdict === "CONFIRMED_MATCH").length;

  return (
    <main className="av-artwork-detail-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">COLLECTION RECORD</p>
          <h1 className="av-page-title">{detail.title}</h1>
          <p className="av-page-subtitle">
            Registered by {detail.artistName}
            {detail.showReviewNotes ? ` (${detail.artistEmail})` : ""} • Reference {detail.id.slice(0, 8).toUpperCase()}
          </p>
        </div>
        <div className="av-collections-header-action" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>
            {artworkStatusLabel(detail.status)}
          </span>
          <Link className="av-btn av-btn-secondary" href="/collections">Back to collections</Link>
        </div>
      </section>

      <div className="av-artwork-detail-grid">
        <div className="av-review-stack">
          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Artwork</p>
              <h2 className="av-section-title">Images</h2>
              <p className="av-section-subtitle">Original files are stored privately. The links below are short-lived and authorization-checked.</p>
            </div>
            {detail.images.length === 0 ? (
              <div className="av-reg-empty-files">
                <ImageIcon width={22} height={22} />
                <p className="av-reg-empty-files-title">No images attached</p>
                <p className="av-reg-empty-files-text">This record cannot be verified until at least one image is uploaded.</p>
              </div>
            ) : (
              <div className="av-review-image-grid">
                {detail.images.map((image, index) => (
                  <figure className="av-review-image-wrap" key={image.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="av-review-image" src={image.url} alt={`${detail.title} — image ${index + 1}`} />
                    <figcaption className="av-review-image-caption">
                      Image {index + 1} • uploaded {new Date(image.uploadedAt).toLocaleDateString()}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>

          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Details</p>
              <h2 className="av-section-title">Artwork metadata</h2>
            </div>
            <dl className="av-transfer-meta-list">
              <div><dt>Title</dt><dd>{detail.title}</dd></div>
              <div><dt>Medium</dt><dd>{detail.medium}</dd></div>
              <div><dt>Dimensions</dt><dd>{detail.dimensions}</dd></div>
              <div><dt>Creation date</dt><dd>{new Date(detail.creationDate).toLocaleDateString()}</dd></div>
              <div><dt>Registered</dt><dd>{new Date(detail.createdAt).toLocaleString()}</dd></div>
              <div><dt>Pricing metadata</dt><dd>{formatPrice(detail.priceAmountMinor, detail.priceCurrency, detail.priceType)}</dd></div>
            </dl>
          </section>

          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Provenance</p>
              <h2 className="av-section-title">Ownership history</h2>
              <p className="av-section-subtitle">Timestamped ownership records are preserved and shown for verified and disputed artworks.</p>
            </div>
            {detail.provenance.length === 0 ? (
              <p className="av-section-subtitle">No ownership record is attached.</p>
            ) : (
              <ol className="av-provenance-list">
                {detail.provenance.map((record) => (
                  <li className="av-provenance-item" key={record.id}>
                    <div>
                      <p className="av-provenance-owner">
                        {detail.showReviewNotes ? record.ownerEmail : maskEmail(record.ownerEmail)}
                      </p>
                      <p className="av-provenance-dates">
                        {new Date(record.startedAt).toLocaleDateString()}
                        {record.endedAt ? ` — ${new Date(record.endedAt).toLocaleDateString()}` : " — present"}
                      </p>
                      {record.possiblyOutdated ? <span className="av-provenance-flag">Possibly outdated</span> : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Addenda</p>
              <h2 className="av-section-title">Corrections and clarifications</h2>
              <p className="av-section-subtitle">
                Verified records are immutable. Corrections are appended as linked addenda; the original record and provenance history are preserved.
              </p>
            </div>
            {detail.addenda.length === 0 ? (
              <p className="av-section-subtitle">No addenda have been recorded.</p>
            ) : (
              <ul className="av-addendum-list">
                {detail.addenda.map((addendum) => (
                  <li className="av-addendum-item" key={addendum.id}>
                    <p className="av-addendum-note">{addendum.note}</p>
                    <p className="av-addendum-meta">Recorded {new Date(addendum.createdAt).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            )}
            {detail.canAddAddendum && csrfToken ? (
              <AddendumForm csrfToken={csrfToken} artworkId={detail.id} />
            ) : null}
          </section>
        </div>

        <aside className="av-review-stack">
          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Verification</p>
              <h2 className="av-section-title">Record status</h2>
            </div>
            <p className="av-section-subtitle">
              {detail.status === "VERIFIED"
                ? "This artwork was verified after required checks and an authorized reviewer decision."
                : detail.status === "DISPUTED"
                  ? "This artwork is under dispute. Provenance remains visible while the claim is reviewed."
                  : "This artwork is not yet verified. Similarity scores are advisory; only a platform reviewer can approve verification."}
            </p>
            {detail.status === "VERIFIED" ? (
              <div className="av-confirmed-note" role="status" style={{ marginTop: 12 }}>
                <p className="av-confirmed-note-title">Immutable record</p>
                <p className="av-confirmed-note-text">Core artwork fields cannot be edited. Use an addendum for corrections.</p>
              </div>
            ) : null}
            {detail.showReviewNotes ? (
              <div style={{ marginTop: 16 }}>
                <p className="av-section-kicker">Duplicate flags</p>
                {detail.duplicateFlags.length === 0 ? (
                  <p className="av-section-subtitle">No duplicate flags were raised for this record.</p>
                ) : (
                  <>
                    <p className="av-section-subtitle">
                      {pendingFlags} pending • {confirmedFlags} confirmed match{confirmedFlags === 1 ? "" : "es"} • Similarity is advisory only.
                    </p>
                    <ul className="av-review-flag-list" style={{ marginTop: 8 }}>
                      {detail.duplicateFlags.map((flag) => {
                        const flagTone = duplicateVerdictTone(flag.verdict);
                        return (
                          <li className="av-review-flag-row" key={flag.id}>
                            <div>
                              <p className="av-review-flag-title">{flag.matchedArtworkTitle}</p>
                              <p className="av-review-flag-meta">
                                {(flag.similarityScore * 100).toFixed(1)}% similarity
                                {flag.matchedArtistEmail ? ` • ${flag.matchedArtistEmail}` : ""}
                              </p>
                            </div>
                            <span className="av-status-badge" style={{ background: flagTone.bg, color: flagTone.fg, borderColor: flagTone.border }}>
                              {duplicateVerdictLabel(flag.verdict)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            ) : null}
          </section>

          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Certificates</p>
              <h2 className="av-section-title">Supporting documents</h2>
            </div>
            {detail.certificates.length === 0 ? (
              <p className="av-section-subtitle">No certificates were uploaded for this artwork.</p>
            ) : (
              <>
                <div className="av-reg-disclosure">
                  <p className="av-reg-disclosure-title">What ArtVault checks</p>
                  <p className="av-reg-disclosure-text">
                    ArtVault stores and hashes uploaded certificates for integrity. It does not verify or authenticate the certificate-issuing authority. Treat these documents as supporting material only.
                  </p>
                </div>
                <ul className="av-reg-file-list">
                  {detail.certificates.map((certificate, index) => (
                    <li className="av-reg-file-row" key={certificate.id}>
                      <div>
                        <p className="av-reg-file-name">Supporting document {index + 1}</p>
                        <p className="av-reg-file-sub">
                          Uploaded {new Date(certificate.uploadedAt).toLocaleDateString()} • SHA-256 {certificate.fileHash.slice(0, 12)}…
                        </p>
                      </div>
                      {certificate.url ? (
                        <a className="av-btn av-btn-secondary" href={certificate.url} target="_blank" rel="noreferrer">Open</a>
                      ) : (
                        <span className="av-help">Restricted</span>
                      )}
                    </li>
                  ))}
                </ul>
                {!detail.canViewCertificates ? (
                  <p className="av-help" style={{ marginTop: 10 }}>
                    Documents are visible to the owning artist, platform reviewers, and the current verified owner.
                  </p>
                ) : null}
              </>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
