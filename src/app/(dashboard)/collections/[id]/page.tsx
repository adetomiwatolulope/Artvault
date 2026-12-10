import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export default async function ArtworkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (user.role === "SUPER_ADMIN") {
    return <DashboardPageScaffold eyebrow="Collection" title="Artwork record" description="Artwork details."><AccessDeniedCard message="Super Admin accounts do not have artwork content access." /></DashboardPageScaffold>;
  }
  const { id } = await params;
  const artwork = await prisma.artwork.findUnique({
    where: { id },
    select: { id: true, title: true, medium: true, dimensions: true, creationDate: true, status: true, createdAt: true, artistProfileId: true },
  });

  if (!artwork) {
    return <DashboardPageScaffold eyebrow="Collection" title="Artwork not found" description="The requested artwork record could not be found."><section className="av-card" style={{ padding: 24 }}><p style={{ margin: 0, fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>No artwork record exists for this ID.</p><div style={{ marginTop: 16 }}><Link className="av-btn av-btn-secondary" href="/collections">Back to collections</Link></div></section></DashboardPageScaffold>;
  }

  // Basic visibility: artist can see own records; others only see VERIFIED/DISPUTED.
  let allowed = false;
  if (user.role === "ARTIST") {
    const profile = await prisma.artistProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    allowed = profile?.id === artwork.artistProfileId;
  } else if (user.role === "PLATFORM_REVIEWER") {
    allowed = true; // reviewers need verification context; no content edits exposed here
  } else {
    allowed = artwork.status === "VERIFIED" || artwork.status === "DISPUTED";
  }

  if (!allowed) {
    return <DashboardPageScaffold eyebrow="Collection" title="Artwork not available" description="This artwork record is not available."><AccessDeniedCard message="You do not have permission to view this artwork record." backHref="/collections" /></DashboardPageScaffold>;
  }

  return (
    <DashboardPageScaffold eyebrow="Collection" title={artwork.title} description="Artwork record details. Verified status is shown only after required checks and authorized reviewer action.">
      <section className="av-card" style={{ padding: 24, maxWidth: 860 }}>
        <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "minmax(120px, 180px) minmax(0,1fr)", gap: "12px 16px", fontSize: 14, lineHeight: "21px" }}>
          <dt style={{ color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>Status</dt><dd style={{ margin: 0, color: "var(--av-primitives-neutral-colors-neutral-10, #1a1a1a)" }}>{artwork.status.replaceAll("_", " ")}</dd>
          <dt style={{ color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>Medium</dt><dd style={{ margin: 0 }}>{artwork.medium}</dd>
          <dt style={{ color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>Dimensions</dt><dd style={{ margin: 0 }}>{artwork.dimensions}</dd>
          <dt style={{ color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>Creation date</dt><dd style={{ margin: 0 }}>{new Date(artwork.creationDate).toLocaleDateString()}</dd>
          <dt style={{ color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>Registered</dt><dd style={{ margin: 0 }}>{new Date(artwork.createdAt).toLocaleString()}</dd>
        </dl>
        <p style={{ margin: "20px 0 0", fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>Images and certificates are stored privately. No public image URL is exposed by this view.</p>
        <div style={{ marginTop: 16 }}><Link className="av-btn av-btn-secondary" href="/collections">Back to collections</Link></div>
      </section>
    </DashboardPageScaffold>
  );
}
