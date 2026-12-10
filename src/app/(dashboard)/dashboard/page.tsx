import Link from "next/link";
import { getServerAuthUser } from "@/lib/auth/session";
import { getUserDisplayIdentity } from "@/lib/auth/display-identity";
import { getOverviewData } from "@/modules/artworks/services/overview";
import { redirect } from "next/navigation";
import {
  RegisterArtworkIcon,
  CollectionsIcon,
  TransfersIcon,
  VerifyProvenanceIcon,
  ClockIcon,
  ImageIcon,
  ArrowRightIcon,
  NotificationsIcon,
} from "@/components/ui/icons";

function greeting(name: string) {
  const hour = new Date().getHours();
  const salutation = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const first = name.trim().split(/\s+/)[0] || "there";
  return salutation + ", " + first;
}

function statusLabel(status: string) {
  switch (status) {
    case "VERIFIED": return "Verified";
    case "PENDING_VERIFICATION": return "Pending verification";
    case "DISPUTED": return "Disputed";
    case "DRAFT": return "Draft";
    default: return status;
  }
}

function statusTone(status: string) {
  switch (status) {
    case "VERIFIED": return { bg: "var(--av-primitives-success-colors-success-95, #dcfee8)", fg: "var(--av-primitives-success-colors-success-20, #036324)", border: "var(--av-primitives-success-colors-success-80, #9cfcbd)" };
    case "PENDING_VERIFICATION": return { bg: "var(--av-primitives-warning-colors-warning-95, #fdf1de)", fg: "var(--av-primitives-warning-colors-warning-20, #5f3f07)", border: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)" };
    case "DISPUTED": return { bg: "var(--av-primitives-error-colors-error-95, #fddede)", fg: "var(--av-primitives-error-colors-error-20, #5f0708)", border: "var(--av-primitives-error-colors-error-80, #f8a0a1)" };
    default: return { bg: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)", fg: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)", border: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)" };
  }
}

function StatusPill({ status }: { status: string }) {
  const tone = statusTone(status);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 999, background: tone.bg, color: tone.fg, border: "1px solid " + tone.border, fontSize: 12, lineHeight: "20px", fontWeight: 500, letterSpacing: "-0.2px", whiteSpace: "nowrap" }}>
      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 999, background: "currentColor" }} />
      {statusLabel(status)}
    </span>
  );
}

function StatCard({ label, value, note, icon }: { label: string; value: number | string; note: string; icon: React.ReactNode }) {
  return (
    <section className="av-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <p style={{ margin: 0, fontSize: 13, lineHeight: "20px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)", letterSpacing: "-0.5px" }}>{label}</p>
        <div style={{ width: 36, height: 36, borderRadius: 8, background: "var(--av-primitives-primary-colors-primary-95, #e6fefd)", color: "var(--av-primitives-key-colors-secondary-key-color, #04958d)", display: "grid", placeItems: "center", flexShrink: 0 }}>
          {icon}
        </div>
      </div>
      <div>
        <p style={{ margin: 0, fontSize: 32, lineHeight: "40px", fontWeight: 600, color: "var(--av-primitives-neutral-colors-neutral-10, #1a1a1a)", fontFamily: "var(--font-lora), serif", letterSpacing: "-1px" }}>{value}</p>
        <p style={{ margin: "6px 0 0", fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)", letterSpacing: "-0.75px" }}>{note}</p>
      </div>
    </section>
  );
}

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div style={{ padding: "28px 20px", border: "1px dashed var(--av-primitives-neutral-colors-neutral-80, #cccccc)", borderRadius: 8, background: "var(--av-primitives-neutral-colors-neutral-99, #fcfcfc)" }}>
      <p style={{ margin: 0, fontSize: 16, lineHeight: "24px", fontWeight: 500, color: "var(--av-primitives-neutral-colors-neutral-20, #333333)", letterSpacing: "-0.85px" }}>{title}</p>
      <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)", maxWidth: 640, letterSpacing: "-0.75px" }}>{description}</p>
      {action ? <div style={{ marginTop: 16 }}>{action}</div> : null}
    </div>
  );
}

export default async function DashboardPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  const [identity, data] = await Promise.all([getUserDisplayIdentity(user), getOverviewData(user)]);

  const isArtist = user.role === "ARTIST";
  const canRegister = isArtist;
  const registerBlocked = isArtist && user.verificationStatus !== "PASSED";

  const actionItems: Array<{ title: string; description: string; href: string; tone: "warning" | "info" | "neutral" }> = [];
  if (isArtist && user.verificationStatus !== "PASSED") {
    actionItems.push({
      title: "Identity verification required",
      description: "Your identity verification must pass before you can register your first artwork. This is checked on the server.",
      href: "/settings",
      tone: "warning",
    });
  }
  if (isArtist && data.draftArtworks > 0) {
    actionItems.push({
      title: String(data.draftArtworks) + " draft artwork" + (data.draftArtworks === 1 ? "" : "s"),
      description: "Draft artworks need required metadata and at least one image before submission for verification.",
      href: "/collections",
      tone: "neutral",
    });
  }
  if (isArtist && data.pendingVerificationArtworks > 0) {
    actionItems.push({
      title: String(data.pendingVerificationArtworks) + " artwork" + (data.pendingVerificationArtworks === 1 ? "" : "s") + " pending verification",
      description: "These artworks are awaiting review. Verification is completed only by an authorized platform reviewer.",
      href: "/collections",
      tone: "info",
    });
  }
  if (data.unreadNotifications > 0) {
    actionItems.push({
      title: String(data.unreadNotifications) + " unread notification" + (data.unreadNotifications === 1 ? "" : "s"),
      description: "Review recent account updates related to your ArtVault activity.",
      href: "/notifications",
      tone: "neutral",
    });
  }

  return (
    <main style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section className="av-overview-hero av-card">
        <div className="av-overview-hero-copy">
          <p className="av-overview-eyebrow">ArtVault Overview</p>
          <h1 className="av-overview-title">{greeting(identity.name)}</h1>
          <p className="av-overview-subtitle">Here&apos;s an overview of your ArtVault activity.</p>
          <div className="av-overview-hero-meta">
            <span className="av-meta-chip"><span className="av-meta-dot" style={{ background: user.verificationStatus === "PASSED" ? "var(--av-primitives-success-colors-success-40, #06c647)" : user.verificationStatus === "FAILED" ? "var(--av-primitives-error-colors-error-40, #bf0d10)" : "var(--av-primitives-warning-colors-warning-40, #bf7e0d)" }} aria-hidden="true" />Identity: {user.verificationStatus === "PASSED" ? "Verified" : user.verificationStatus === "FAILED" ? "Failed" : "Pending"}</span>
            <span className="av-meta-chip">Role: {identity.label}</span>
          </div>
        </div>
        <div className="av-overview-hero-actions">
          {canRegister ? (
            <Link className="av-btn av-btn-primary" href="/register-artwork" aria-label="Register artwork">
              <RegisterArtworkIcon width={18} height={18} />
              <span>Register Artwork</span>
            </Link>
          ) : (
            <div className="av-hero-note">
              <p className="av-hero-note-title">Artwork registration</p>
              <p className="av-hero-note-text">Only eligible artist accounts can register artwork directly.</p>
            </div>
          )}
          {registerBlocked ? <p className="av-hero-inline-warning">Identity verification must pass before your first artwork registration.</p> : null}
        </div>
      </section>

      <section aria-labelledby="overview-stats-title">
        <div className="av-section-header">
          <div>
            <p className="av-section-kicker">At a glance</p>
            <h2 id="overview-stats-title" className="av-section-title">Account summary</h2>
          </div>
        </div>
        <div className="av-stats-grid">
          <StatCard label={isArtist ? "Total Registered Artworks" : "Owned Artworks"} value={data.totalArtworks} note={isArtist ? "All artwork records created by your artist account." : "Current ownership records assigned to your account."} icon={<CollectionsIcon width={18} height={18} />} />
          <StatCard label="Verified Artworks" value={data.verifiedArtworks} note="Only artworks with authorized reviewer verification." icon={<VerifyProvenanceIcon width={18} height={18} />} />
          <StatCard label="Pending Verification" value={data.pendingVerificationArtworks} note="Submitted artworks awaiting human review." icon={<ClockIcon width={18} height={18} />} />
          <StatCard label="Artwork Transfers" value={data.transfersAsInitiator} note="Transfer requests you initiated." icon={<TransfersIcon width={18} height={18} />} />
          <StatCard label="Disputed Artworks" value={data.disputedArtworks} note="Artworks currently marked as disputed." icon={<NotificationsIcon width={18} height={18} />} />
        </div>
      </section>

      <div className="av-overview-main-grid">
        <section className="av-card" aria-labelledby="my-artworks-title" style={{ padding: 24, minWidth: 0 }}>
          <div className="av-section-header av-section-header-row">
            <div>
              <p className="av-section-kicker">Collection</p>
              <h2 id="my-artworks-title" className="av-section-title">My Artworks</h2>
              <p className="av-section-subtitle">A preview of your registered artwork records.</p>
            </div>
            <Link className="av-inline-link" href="/collections">View All Artworks <ArrowRightIcon width={16} height={16} /></Link>
          </div>

          {data.recentArtworks.length === 0 ? (
            <EmptyState
              title="No artworks registered"
              description={isArtist ? "When you register artwork, it will appear here with its status, details, and provenance record. Registration requires identity verification before your first artwork." : "No artwork records are associated with this account yet."}
              action={canRegister ? <Link className="av-btn av-btn-secondary" href="/register-artwork">Register Artwork</Link> : undefined}
            />
          ) : (
            <div className="av-artwork-grid">
              {data.recentArtworks.map((artwork) => (
                <article key={artwork.id} className="av-artwork-card">
                  <div className="av-artwork-media" aria-hidden="true">
                    <div className="av-artwork-media-inner">
                      <ImageIcon width={28} height={28} />
                      <span>No image uploaded</span>
                    </div>
                  </div>
                  <div className="av-artwork-body">
                    <div className="av-artwork-topline">
                      <StatusPill status={artwork.status} />
                    </div>
                    <h3 className="av-artwork-title">{artwork.title}</h3>
                    <p className="av-artwork-meta">{artwork.medium}</p>
                    <p className="av-artwork-meta">{artwork.dimensions} • {new Date(artwork.creationDate).toLocaleDateString()}</p>
                    <Link className="av-inline-link av-artwork-link" href={"/collections/" + artwork.id}>View details <ArrowRightIcon width={16} height={16} /></Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
          <section className="av-card" aria-labelledby="action-required-title" style={{ padding: 24 }}>
            <div className="av-section-header">
              <p className="av-section-kicker">Needs attention</p>
              <h2 id="action-required-title" className="av-section-title">Action Required</h2>
            </div>
            {actionItems.length === 0 ? (
              <EmptyState title="No actions right now" description="When something needs your attention, it will appear here." />
            ) : (
              <ul className="av-action-list">
                {actionItems.map((item) => (
                  <li key={item.title} className="av-action-item">
                    <span className={"av-action-dot av-action-dot-" + item.tone} aria-hidden="true" />
                    <div className="av-action-copy">
                      <p className="av-action-title">{item.title}</p>
                      <p className="av-action-text">{item.description}</p>
                      <Link className="av-inline-link" href={item.href}>Open <ArrowRightIcon width={14} height={14} /></Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="av-card" aria-labelledby="recent-activity-title" style={{ padding: 24 }}>
            <div className="av-section-header">
              <p className="av-section-kicker">Activity</p>
              <h2 id="recent-activity-title" className="av-section-title">Recent Activity</h2>
            </div>
            {data.recentNotifications.length === 0 ? (
              <EmptyState title="No recent activity" description="Activity from registrations, verification, transfers, and notifications will appear here when real records exist." />
            ) : (
              <ul className="av-activity-list">
                {data.recentNotifications.map((n) => (
                  <li key={n.id} className="av-activity-item">
                    <div className="av-activity-icon" aria-hidden="true"><NotificationsIcon width={16} height={16} /></div>
                    <div className="av-activity-copy">
                      <p className="av-activity-title">{n.template}</p>
                      <p className="av-activity-meta">{(n.channel === "IN_APP" ? "In-app" : "Email") + " • " + new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="av-card av-visual-note" aria-labelledby="visual-note-title">
        <div>
          <p className="av-section-kicker">ArtVault record integrity</p>
          <h2 id="visual-note-title" className="av-section-title" style={{ marginBottom: 8 }}>Built for trust, not assumptions</h2>
          <p className="av-section-subtitle" style={{ maxWidth: 760 }}>
            Verified status appears only after required checks and an authorized reviewer decision. AI similarity flags are advisory and require human review. Uploaded certificates are stored and hashed, but ArtVault does not verify the legitimacy of the issuing authority.
          </p>
        </div>
        <div className="av-visual-note-aside" aria-hidden="true">
          <div className="av-visual-note-frame">
            <div className="av-visual-note-frame-inner">
              <span className="av-visual-note-mark">AV</span>
              <span className="av-visual-note-caption">Provenance record</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}