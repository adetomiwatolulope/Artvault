import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCsrfToken } from "@/lib/auth/csrf";
import { getReviewDetail } from "@/modules/verification/services/review";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { ApproveArtworkButton } from "@/components/verification/approve-artwork-button";
import { DuplicateFlagActions } from "@/components/verification/duplicate-flag-actions";
import {
  artworkStatusLabel,
  artworkStatusTone,
  duplicateVerdictLabel,
  duplicateVerdictTone,
} from "@/components/artworks/artwork-status";
import { ArrowRightIcon, ClockIcon, VerifyProvenanceIcon } from "@/components/ui/icons";

function CheckItem({ label, detail, done }: { label: string; detail: string; done: boolean }) {
  return (
    <li className={"av-review-check" + (done ? " is-done" : " is-blocked")}>
      <span className="av-review-check-mark" aria-hidden="true">{done ? "✓" : "!"}</span>
      <div>
        <p className="av-review-check-label">{label}</p>
        <p className="av-review-check-detail">{detail}</p>
      </div>
    </li>
  );
}

export default async function ReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role !== "PLATFORM_REVIEWER") {
    return (
      <DashboardPageScaffold eyebrow="Verification" title="Review details" description="Human review of submitted artwork verification.">
        <AccessDeniedCard message="Review details are available to platform reviewer accounts only." backHref="/dashboard" />
      </DashboardPageScaffold>
    );
  }

  const { id } = await params;
  const [detail, csrfToken] = await Promise.all([getReviewDetail(user, id), getCsrfToken()]);

  if ("denied" in detail) {
    return (
      <DashboardPageScaffold eyebrow="Verification" title="Review details" description="Human review of submitted artwork verification.">
        <AccessDeniedCard message={detail.reason} backHref="/review" />
      </DashboardPageScaffold>
    );
  }

  const statusTone = artworkStatusTone(detail.status);
  const pendingFlags = detail.duplicateFlags.filter((flag) => flag.verdict === "PENDING");
  const resolvedFlags = detail.duplicateFlags.filter((flag) => flag.verdict !== "PENDING");
  const imageIndex = new Map(detail.images.map((image, index) => [image.id, index + 1]));

  return (
    <main className="av-review-detail-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">VERIFICATION REVIEW</p>
          <h1 className="av-page-title">{detail.title}</h1>
          <p className="av-page-subtitle">
            Submitted by {detail.artistName} ({detail.artistEmail}){detail.submittedAt ? ` on ${new Date(detail.submittedAt).toLocaleString()}` : ""}.
          </p>
        </div>
        <div className="av-collections-header-action">
          <Link className="av-btn av-btn-secondary" href="/review">Back to queue</Link>
        </div>
      </section>

      <div className="av-review-detail-grid">
        <div className="av-review-stack">
          <section className="av-card av-review-card">
            <div className="av-section-header av-section-header-row">
              <div>
                <p className="av-section-kicker">Artwork</p>
                <h2 className="av-section-title">Submitted images and metadata</h2>
              </div>
              <span className="av-status-badge" style={{ background: statusTone.bg, color: statusTone.fg, borderColor: statusTone.border }}>
                {artworkStatusLabel(detail.status)}
              </span>
            </div>

            {detail.images.length === 0 ? (
              <div className="av-reg-empty-files">
                <p className="av-reg-empty-files-title">No images uploaded</p>
                <p className="av-reg-empty-files-text">At least one image is required before verification can be approved.</p>
              </div>
            ) : (
              <div className="av-review-image-grid">
                {detail.images.map((image, index) => (
                  <figure className="av-review-image-wrap" key={image.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="av-review-image" src={image.url} alt={`${detail.title} — image ${index + 1}`} />
                    <figcaption className="av-review-image-caption">
                      Image {index + 1} • SHA-256 {image.cryptoHash.slice(0, 16)}…
                      <br />
                      Perceptual hash {image.perceptualHash}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}

            <dl className="av-transfer-meta-list" style={{ marginTop: 20 }}>
              <div><dt>Medium</dt><dd>{detail.medium}</dd></div>
              <div><dt>Dimensions</dt><dd>{detail.dimensions}</dd></div>
              <div><dt>Creation date</dt><dd>{new Date(detail.creationDate).toLocaleDateString()}</dd></div>
              <div><dt>Registry reference</dt><dd>{detail.id.slice(0, 8).toUpperCase()}</dd></div>
              <div>
                <dt>Pricing metadata</dt>
                <dd>
                  {detail.priceAmountMinor !== null && detail.priceCurrency
                    ? `${detail.priceCurrency} ${(detail.priceAmountMinor / 100).toFixed(2)}${detail.priceType ? ` (${detail.priceType.replaceAll("_", " ").toLowerCase()})` : ""}`
                    : "Not disclosed"}
                </dd>
              </div>
            </dl>

            {detail.certificates.length > 0 ? (
              <div className="av-reg-disclosure" style={{ marginTop: 20 }}>
                <p className="av-reg-disclosure-title">Certificates</p>
                <p className="av-reg-disclosure-text">
                  ArtVault stores and hashes uploaded certificates. It does not verify or authenticate the legitimacy of the certificate-issuing authority. Treat certificates as supporting documents only.
                </p>
                <ul className="av-reg-file-list">
                  {detail.certificates.map((certificate, index) => (
                    <li className="av-reg-file-row" key={certificate.id}>
                      <div>
                        <p className="av-reg-file-name">Supporting document {index + 1}</p>
                        <p className="av-reg-file-sub">Uploaded {new Date(certificate.uploadedAt).toLocaleString()} • SHA-256 {certificate.fileHash.slice(0, 16)}…</p>
                      </div>
                      <a className="av-btn av-btn-secondary" href={certificate.url} target="_blank" rel="noreferrer">Open document</a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Duplicate check</p>
              <h2 className="av-section-title">Similarity flags</h2>
              <p className="av-section-subtitle">
                Similarity scores are advisory. A reviewer verdict is required; unreviewed flags never count as a final finding.
              </p>
            </div>

            {pendingFlags.length === 0 && resolvedFlags.length === 0 ? (
              <p className="av-section-subtitle">No duplicate flags were raised for this submission.</p>
            ) : null}

            {pendingFlags.length > 0 ? (
              <ul className="av-review-flag-list">
                {pendingFlags.map((flag) => (
                  <li className="av-review-flag-card" key={flag.id}>
                    <div className="av-review-flag-head">
                      <div>
                        <p className="av-review-flag-title">Possible duplicate image</p>
                        <p className="av-review-flag-meta">
                          Uploaded image {imageIndex.get(flag.sourceImageId) ?? "?"} matches a registered image on{" "}
                          <Link className="av-inline-link" href={`/collections/${flag.matchedArtworkId}`}>{flag.matchedArtworkTitle}</Link>{" "}
                          ({flag.matchedArtistEmail}).
                        </p>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <p className="av-review-similarity">{(flag.similarityScore * 100).toFixed(1)}%</p>
                        <p className="av-review-flag-meta">similarity (advisory)</p>
                      </div>
                    </div>
                    <DuplicateFlagActions csrfToken={csrfToken} flagId={flag.id} />
                  </li>
                ))}
              </ul>
            ) : null}

            {resolvedFlags.length > 0 ? (
              <div style={{ marginTop: pendingFlags.length > 0 ? 20 : 0 }}>
                <p className="av-section-kicker">Recorded verdicts</p>
                <ul className="av-review-flag-list">
                  {resolvedFlags.map((flag) => {
                    const tone = duplicateVerdictTone(flag.verdict);
                    return (
                      <li className="av-review-flag-row" key={flag.id}>
                        <div>
                          <p className="av-review-flag-title">Uploaded image {imageIndex.get(flag.sourceImageId) ?? "?"} → {flag.matchedArtworkTitle}</p>
                          <p className="av-review-flag-meta">
                            {flag.matchedArtistEmail} • {(flag.similarityScore * 100).toFixed(1)}% similarity
                            {flag.reviewedAt ? ` • reviewed ${new Date(flag.reviewedAt).toLocaleString()}` : ""}
                          </p>
                        </div>
                        <span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>
                          {duplicateVerdictLabel(flag.verdict)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </section>
        </div>

        <div className="av-review-stack">
          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Decision</p>
              <h2 className="av-section-title">Verification checklist</h2>
            </div>

            <ul className="av-review-checklist">
              <CheckItem label="Required metadata" detail={detail.checks.metadataComplete ? "Title, medium, dimensions, and creation date are present." : "Required metadata is incomplete."} done={detail.checks.metadataComplete} />
              <CheckItem label="Artwork image" detail={detail.checks.imagePresent ? "At least one image is attached to the record." : "No image is attached."} done={detail.checks.imagePresent} />
              <CheckItem
                label="Duplicate check"
                detail={
                  detail.checks.duplicateCheckPassed
                    ? "No pending or confirmed duplicate flags block verification."
                    : `${detail.checks.pendingFlagCount} pending flag(s), ${detail.checks.confirmedFlagCount} confirmed match(es).`
                }
                done={detail.checks.duplicateCheckPassed}
              />
              <CheckItem
                label="Authorized reviewer decision"
                detail={
                  detail.status === "VERIFIED"
                    ? "An authorized platform reviewer approved verification."
                    : "A platform reviewer must explicitly approve verification."
                }
                done={detail.status === "VERIFIED"}
              />
            </ul>

            {detail.blockingReasons.length > 0 ? (
              <div className="av-warning-note" role="status" style={{ marginTop: 16 }}>
                <p className="av-warning-note-title">Approval blocked</p>
                <ul className="av-warning-note-text" style={{ margin: 0, paddingLeft: 18 }}>
                  {detail.blockingReasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
              </div>
            ) : null}

            {detail.status === "VERIFIED" ? (
              <div className="av-confirmed-note" role="status" style={{ marginTop: 16 }}>
                <p className="av-confirmed-note-title">Verified</p>
                <p className="av-confirmed-note-text">This record is immutable. Corrections must be recorded as linked addenda by the artist.</p>
              </div>
            ) : detail.canApprove ? (
              <div style={{ marginTop: 16 }}>
                <ApproveArtworkButton csrfToken={csrfToken} artworkId={detail.id} />
              </div>
            ) : null}
          </section>

          <section className="av-card av-review-card">
            <div className="av-section-header">
              <p className="av-section-kicker">Provenance</p>
              <h2 className="av-section-title">Ownership history</h2>
            </div>
            {detail.provenance.length === 0 ? (
              <p className="av-section-subtitle">No ownership record is attached.</p>
            ) : (
              <ol className="av-provenance-list">
                {detail.provenance.map((record) => (
                  <li key={record.id} className="av-provenance-item">
                    <div>
                      <p className="av-provenance-owner">{record.ownerEmail}</p>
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
              <p className="av-section-kicker">Record</p>
              <h2 className="av-section-title">Submission details</h2>
            </div>
            <dl className="av-transfer-meta-list">
              <div><dt>Submitted</dt><dd>{detail.submittedAt ? new Date(detail.submittedAt).toLocaleString() : "—"}</dd></div>
              <div><dt>Created</dt><dd>{new Date(detail.createdAt).toLocaleString()}</dd></div>
              <div><dt>Images</dt><dd>{detail.images.length}</dd></div>
              <div><dt>Certificates</dt><dd>{detail.certificates.length}</dd></div>
            </dl>
            <div className="av-prov-links" style={{ marginTop: 16 }}>
              <Link className="av-inline-link" href={`/collections/${detail.id}`}>Open artwork record <ArrowRightIcon width={14} height={14} /></Link>
            </div>
          </section>

          <section className="av-card av-visual-note" aria-label="Reviewer responsibility">
            <div>
              <p className="av-section-kicker">Human control</p>
              <h2 className="av-section-title" style={{ fontSize: 20 }}>Reviewer responsibility</h2>
              <p className="av-section-subtitle">
                AI and similarity scores never change artwork status. Only your explicit decision can approve verification, and every verdict is recorded in the audit log.
              </p>
            </div>
            <div className="av-visual-note-aside" aria-hidden="true">
              <div className="av-visual-note-frame" style={{ width: 140, height: 100 }}>
                <div className="av-visual-note-frame-inner">
                  <VerifyProvenanceIcon width={28} height={28} />
                  <span className="av-visual-note-caption">Human review</span>
                </div>
              </div>
            </div>
          </section>

          <p className="av-help" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <ClockIcon width={14} height={14} /> Image and certificate links are short-lived and authorization-checked on access.
          </p>
        </div>
      </div>
    </main>
  );
}
