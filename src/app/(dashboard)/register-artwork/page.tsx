import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getCsrfToken } from "@/lib/auth/csrf";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { RegisterArtworkWizard } from "@/components/forms/register-artwork-wizard";
import { getDraftForArtist, getRegistrationContext } from "@/modules/artworks/services/registration";
import { prisma } from "@/lib/prisma";

type SearchParams = { draft?: string; submitted?: string; step?: string };

function parseInitialStep(rawStep: string | undefined, hasDraft: boolean): 1 | 2 | 3 {
  if (!hasDraft) return 1;
  if (rawStep === "2") return 2;
  if (rawStep === "3") return 3;
  return 1;
}

export default async function RegisterArtworkPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  if (user.role !== "ARTIST") {
    return (
      <DashboardPageScaffold eyebrow="ARTWORK REGISTRATION" title="Register an artwork" description="Create a digital identity for your artwork and begin building its provenance record.">
        <AccessDeniedCard message="Only eligible artist accounts can register artwork directly. Gallery-assisted registration is a Phase 2 workflow and is not active." />
      </DashboardPageScaffold>
    );
  }

  const sp = await searchParams;
  const csrfToken = await getCsrfToken();
  const context = await getRegistrationContext(user);

  if (sp.submitted) {
    const artwork = await prisma.artwork.findUnique({
      where: { id: sp.submitted },
      select: { id: true, title: true, status: true, createdAt: true, artistProfile: { select: { userId: true } } },
    });
    if (artwork && artwork.artistProfile.userId === user.id) {
      return (
        <main className="av-reg-page">
          <section className="av-reg-header">
            <div className="av-reg-header-copy">
              <p className="av-overview-eyebrow">ARTWORK REGISTRATION</p>
              <h1 className="av-page-title">Submission received</h1>
              <p className="av-page-subtitle">Your artwork has been submitted to the ArtVault registry for human verification.</p>
            </div>
            <div className="av-reg-header-action">
              <Link className="av-btn av-btn-secondary" href="/collections">Back to Collection</Link>
            </div>
          </section>
          <section className="av-card av-reg-success" aria-live="polite">
            <div className="av-reg-success-mark" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
            </div>
            <p className="av-overview-eyebrow">Pending verification</p>
            <h2 className="av-reg-success-title">Your artwork has been submitted</h2>
            <p className="av-reg-success-text">Your artwork has been added to the ArtVault registry and is awaiting verification. A human reviewer must complete the verification process before the artwork can receive the Verified status.</p>
            <dl className="av-reg-success-dl">
              <div><dt>Artwork title</dt><dd>{artwork.title}</dd></div>
              <div><dt>Registry record ID</dt><dd className="av-reg-mono">{artwork.id}</dd></div>
              <div><dt>Submitted</dt><dd>{artwork.createdAt.toLocaleString()}</dd></div>
              <div><dt>Current status</dt><dd><span className="av-status-badge" style={{ background: "var(--av-primitives-warning-colors-warning-95, #fdf1de)", color: "var(--av-primitives-warning-colors-warning-20, #3a2603)", borderColor: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)" }}>Pending Verification</span></dd></div>
            </dl>
            <p className="av-reg-success-note">Submitted artwork is not verified automatically. It remains pending until required checks pass and an authorized reviewer verifies it.</p>
            <div className="av-reg-success-actions">
              <Link className="av-btn av-btn-primary" href={`/collections/${artwork.id}`}>View artwork</Link>
              <Link className="av-btn av-btn-secondary" href="/register-artwork">Register another artwork</Link>
            </div>
          </section>
        </main>
      );
    }
  }

  const draft = sp.draft ? await getDraftForArtist(user, sp.draft) : null;
  const initialStep = parseInitialStep(sp.step, Boolean(draft));

  return (
    <RegisterArtworkWizard
      csrfToken={csrfToken}
      artistName={context.artistName}
      verificationStatus={context.verificationStatus}
      canRegisterFirstArtwork={context.canRegisterFirstArtwork}
      isFirstRegistration={context.isFirstRegistration}
      initialStep={initialStep}
      draft={draft ? { ...draft, status: "DRAFT" as const } : null}
    />
  );
}
