import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCsrfToken } from "@/lib/auth/csrf";
import { getConsentRequests } from "@/modules/artists/services/registration-requests";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { CreateConsentRequestButton } from "@/components/consent/create-consent-request-button";
import { ConsentResponseActions } from "@/components/consent/consent-response-actions";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Awaiting artist",
  ACCEPTED: "Consent granted",
  DECLINED: "Declined",
};

const STATUS_STYLE: Record<string, { background: string; color: string; borderColor: string }> = {
  PENDING: { background: "#fef7e6", color: "#7a4d00", borderColor: "#f0d9a8" },
  ACCEPTED: { background: "#e9f7ef", color: "#196b3b", borderColor: "#bfe5cf" },
  DECLINED: { background: "#fdecec", color: "#9b1c1c", borderColor: "#f3c7c7" },
};

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(value);
}

export default async function ConsentRequestsPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role !== "ARTIST" && user.role !== "GALLERY") {
    return (
      <DashboardPageScaffold eyebrow="Consent" title="Consent Requests" description="Gallery-assisted registration requires artist consent.">
        <AccessDeniedCard message="Consent requests are only relevant to artist and gallery accounts." />
      </DashboardPageScaffold>
    );
  }

  const [data, csrfToken] = await Promise.all([getConsentRequests(user), getCsrfToken()]);
  if ("denied" in data) {
    return (
      <DashboardPageScaffold eyebrow="Consent" title="Consent Requests" description="Gallery-assisted registration requires artist consent.">
        <AccessDeniedCard message={data.reason} />
      </DashboardPageScaffold>
    );
  }

  const isGallery = user.role === "GALLERY";

  return (
    <main className="av-consent-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">CONSENT</p>
          <h1 className="av-page-title">Consent Requests</h1>
          <p className="av-page-subtitle">
            {isGallery
              ? "Request an artist's consent before gallery-assisted registration. A request alone never creates an artwork record."
              : "Review gallery registration requests. Accepting creates a draft artwork owned by your artist profile; verification remains a separate reviewer decision."}
          </p>
        </div>
        {isGallery ? (
          <div className="av-collections-header-action">
            <CreateConsentRequestButton csrfToken={csrfToken} />
          </div>
        ) : null}
      </section>

      <section className="av-consent-summary" aria-label="Consent request summary">
        <div className="av-card av-consent-stat"><p className="av-overview-eyebrow">Pending</p><p className="av-consent-stat-value">{data.counts.pending}</p></div>
        <div className="av-card av-consent-stat"><p className="av-overview-eyebrow">Accepted</p><p className="av-consent-stat-value">{data.counts.accepted}</p></div>
        <div className="av-card av-consent-stat"><p className="av-overview-eyebrow">Declined</p><p className="av-consent-stat-value">{data.counts.declined}</p></div>
      </section>

      <section className="av-card av-consent-notice" aria-label="Consent safeguards">
        <strong>How gallery-assisted registration works</strong>
        <p>
          A gallery request records proposed details only. No artwork exists until the named artist accepts that specific
          request. Acceptance creates a draft tied to the artist profile and records an accepted consent grant. The artist
          must still upload images and submit the draft for platform review.
        </p>
      </section>

      <section aria-label="Consent request records">
        {data.items.length === 0 ? (
          <div className="av-card av-collections-empty">
            <p className="av-overview-eyebrow">Consent</p>
            <h2 className="av-section-title">No consent requests yet</h2>
            <p className="av-section-subtitle">
              {isGallery
                ? "Request consent from an artist before proposing gallery-assisted registration."
                : "Gallery requests awaiting your review will appear here."}
            </p>
          </div>
        ) : (
          <ul className="av-consent-list">
            {data.items.map((item) => {
              const style = STATUS_STYLE[item.status] ?? STATUS_STYLE.PENDING;
              return (
                <li key={item.id} className="av-card av-consent-row">
                  <div className="av-consent-row-main">
                    <div className="av-consent-row-head">
                      <h2 className="av-section-title" style={{ fontSize: 20 }}>{item.proposedTitle}</h2>
                      <span className="av-status-badge" style={style}>{STATUS_LABEL[item.status] ?? item.status}</span>
                    </div>
                    <dl className="av-consent-meta">
                      <div><dt>Artist</dt><dd>{item.artistName}</dd></div>
                      <div><dt>Gallery</dt><dd>{item.galleryName}</dd></div>
                      <div><dt>Medium</dt><dd>{item.proposedMedium}</dd></div>
                      <div><dt>Dimensions</dt><dd>{item.proposedDimensions}</dd></div>
                      <div><dt>Created</dt><dd>{formatDate(item.proposedCreationDate)}</dd></div>
                      <div><dt>Requested</dt><dd>{formatDate(item.createdAt)}</dd></div>
                    </dl>
                    {item.resultingArtworkId ? (
                      <p className="av-help">
                        Draft artwork: <Link href={`/collections/${item.resultingArtworkId}`}>{item.resultingArtworkStatus ?? "DRAFT"}</Link>
                      </p>
                    ) : item.status === "DECLINED" ? (
                      <p className="av-help">Declined{ item.respondedAt ? ` on ${formatDate(item.respondedAt)}` : "" }. No artwork record was created.</p>
                    ) : null}
                  </div>

                  {!isGallery && item.status === "PENDING" ? (
                    <div className="av-consent-row-actions">
                      <ConsentResponseActions requestId={item.id} csrfToken={csrfToken} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
