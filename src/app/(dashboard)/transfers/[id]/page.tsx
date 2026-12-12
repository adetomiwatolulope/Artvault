import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCsrfToken } from "@/lib/auth/csrf";
import { getTransferDetail } from "@/modules/ownership/services/transfers";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { TransferActions } from "@/components/transfers/transfer-actions";
import { transferStatusLabel, transferStatusTone } from "@/components/transfers/transfer-status";
import { ArrowRightIcon, ImageIcon } from "@/components/ui/icons";

const ACTIVE_STATUSES = ["PENDING", "ACCEPTED_BY_CURRENT_OWNER", "ACCEPTED_BY_NEW_OWNER"] as const;

function AcceptanceItem({ label, done, note }: { label: string; done: boolean; note: string }) {
  return (
    <div className={"av-acceptance-item" + (done ? " is-done" : "")}>
      <span className="av-acceptance-dot" aria-hidden="true">{done ? "✓" : ""}</span>
      <div>
        <p className="av-acceptance-label">{label}</p>
        <p className="av-acceptance-note">{done ? "Accepted" : note}</p>
      </div>
    </div>
  );
}

export default async function TransferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role !== "ARTIST" && user.role !== "COLLECTOR") {
    return (
      <DashboardPageScaffold eyebrow="Ownership" title="Transfer details" description="Ownership transfer details.">
        <AccessDeniedCard message="Ownership transfer actions are only available to artist and collector accounts." />
      </DashboardPageScaffold>
    );
  }

  const { id } = await params;
  const [detail, csrfToken] = await Promise.all([getTransferDetail(user, id), getCsrfToken()]);

  if ("denied" in detail) {
    return (
      <DashboardPageScaffold eyebrow="Ownership" title="Transfer details" description="Ownership transfer details.">
        <AccessDeniedCard message={detail.reason} backHref="/transfers" />
      </DashboardPageScaffold>
    );
  }

  const tone = transferStatusTone(detail.status);
  const isCurrentOwner = detail.currentOwnerId === user.id;
  const isNewOwner = user.email.toLowerCase() === detail.newOwnerEmail.toLowerCase();
  const isInitiator = user.email.toLowerCase() === detail.initiatorEmail.toLowerCase();
  const isActive = (ACTIVE_STATUSES as readonly string[]).includes(detail.status);

  const canAccept =
    isActive && (isCurrentOwner || isNewOwner) &&
    !(isCurrentOwner && detail.status === "ACCEPTED_BY_CURRENT_OWNER") &&
    !(isNewOwner && detail.status === "ACCEPTED_BY_NEW_OWNER");

  const acceptLabel = isCurrentOwner ? "Accept as Current Owner" : "Accept as New Owner";
  const canCancel = isInitiator && isActive;
  const canMarkOutdated = isCurrentOwner && detail.activeOwnershipRecordId !== null;

  return (
    <main className="av-transfer-detail-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">OWNERSHIP</p>
          <h1 className="av-page-title">Transfer details</h1>
          <p className="av-page-subtitle">Review the artwork and parties involved in this ownership transfer.</p>
        </div>
        <div className="av-collections-header-action">
          <Link className="av-btn av-btn-secondary" href="/transfers">Back to Transfers</Link>
        </div>
      </section>

      <div className="av-transfer-detail-grid">
        <section className="av-card av-transfer-detail-card">
          <div className="av-section-header">
            <p className="av-section-kicker">Artwork</p>
            <h2 className="av-section-title">{detail.artworkTitle}</h2>
          </div>

          <div className="av-transfer-detail-artwork">
            {detail.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="av-transfer-detail-img" src={detail.thumbnailUrl} alt={detail.artworkTitle} />
            ) : (
              <div className="av-transfer-detail-img av-transfer-detail-img-placeholder" aria-hidden="true">
                <ImageIcon width={28} height={28} />
              </div>
            )}
            <dl className="av-transfer-meta-list">
              <div><dt>Medium</dt><dd>{detail.artworkMedium}</dd></div>
              <div><dt>Dimensions</dt><dd>{detail.artworkDimensions}</dd></div>
              <div><dt>Registry reference</dt><dd>{detail.artworkId.slice(0, 8).toUpperCase()}</dd></div>
              <div><dt>Status</dt><dd>{detail.artworkStatus.replaceAll("_", " ")}</dd></div>
            </dl>
            <div className="av-transfer-detail-links">
              <Link className="av-inline-link" href={`/collections/${detail.artworkId}`}>View artwork <ArrowRightIcon width={14} height={14} /></Link>
              <Link className="av-inline-link" href="/verify-provenance">View provenance <ArrowRightIcon width={14} height={14} /></Link>
            </div>
          </div>
        </section>

        <section className="av-card av-transfer-detail-card">
          <div className="av-section-header">
            <p className="av-section-kicker">Parties</p>
            <h2 className="av-section-title">Current Owner → New Owner</h2>
          </div>
          <dl className="av-transfer-meta-list av-transfer-parties">
            <div>
              <dt>Current Owner</dt>
              <dd>{detail.currentOwnerEmail ?? "—"}</dd>
            </div>
            <div>
              <dt>New Owner</dt>
              <dd>{detail.newOwnerEmail}</dd>
            </div>
          </dl>
        </section>

        <section className="av-card av-transfer-detail-card">
          <div className="av-section-header">
            <p className="av-section-kicker">Transfer</p>
            <h2 className="av-section-title">Request status</h2>
          </div>
          <dl className="av-transfer-meta-list">
            <div><dt>Reference</dt><dd>{detail.id.slice(0, 8).toUpperCase()}</dd></div>
            <div><dt>Date initiated</dt><dd>{new Date(detail.createdAt).toLocaleString()}</dd></div>
            <div>
              <dt>Status</dt>
              <dd><span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>{transferStatusLabel(detail.status)}</span></dd>
            </div>
            {detail.confirmedAt ? <div><dt>Confirmed</dt><dd>{new Date(detail.confirmedAt).toLocaleString()}</dd></div> : null}
          </dl>

          <div className="av-acceptance" aria-label="Two-party acceptance progress">
            <AcceptanceItem
              label="Current owner acceptance"
              done={detail.acceptance.currentOwner}
              note={detail.status === "PENDING" || detail.status === "ACCEPTED_BY_NEW_OWNER" ? "Awaiting acceptance" : "—"}
            />
            <AcceptanceItem
              label="New owner acceptance"
              done={detail.acceptance.newOwner}
              note={detail.status === "PENDING" || detail.status === "ACCEPTED_BY_CURRENT_OWNER" ? "Awaiting acceptance" : "—"}
            />
          </div>

          {detail.status === "FROZEN" ? (
            <div className="av-frozen-note" role="status">
              <p className="av-frozen-note-title">Frozen — Under Review</p>
              <p className="av-frozen-note-text">
                This transfer cannot continue because a conflicting ownership claim targets the same artwork. It is paused until an authorized platform reviewer resolves the conflict.
              </p>
            </div>
          ) : null}

          {detail.status === "CONFIRMED" ? (
            <div className="av-confirmed-note" role="status">
              <p className="av-confirmed-note-title">Transfer complete</p>
              <p className="av-confirmed-note-text">Ownership has been updated and the previous ownership record is preserved in provenance history.</p>
            </div>
          ) : null}

          {canAccept || canCancel || canMarkOutdated ? (
            <TransferActions
              csrfToken={csrfToken}
              transferId={detail.id}
              canAccept={canAccept}
              acceptLabel={acceptLabel}
              canCancel={canCancel}
              canMarkOutdated={canMarkOutdated}
              ownershipRecordId={detail.activeOwnershipRecordId}
            />
          ) : (
            <p className="av-section-subtitle" style={{ marginTop: 16 }}>
              {isActive
                ? "No action is required from you right now. Ownership will change only after both parties accept."
                : "This transfer is no longer active."}
            </p>
          )}
        </section>

        <section className="av-card av-transfer-detail-card">
          <div className="av-section-header">
            <p className="av-section-kicker">Provenance</p>
            <h2 className="av-section-title">Ownership history</h2>
          </div>
          {detail.provenance.length === 0 ? (
            <p className="av-section-subtitle">No ownership history is recorded for this artwork.</p>
          ) : (
            <ol className="av-provenance-list">
              {detail.provenance.map((p) => (
                <li key={p.id} className="av-provenance-item">
                  <div>
                    <p className="av-provenance-owner">{p.ownerEmail}</p>
                    <p className="av-provenance-dates">
                      {new Date(p.startedAt).toLocaleDateString()}
                      {p.endedAt ? ` — ${new Date(p.endedAt).toLocaleDateString()}` : " — present"}
                    </p>
                    {p.possiblyOutdated ? <span className="av-provenance-flag">Possibly outdated</span> : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
