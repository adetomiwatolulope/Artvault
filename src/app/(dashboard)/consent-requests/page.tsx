import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPageScaffold, AccessDeniedCard, PhaseLockedCard } from "@/components/layout/dashboard-page-scaffold";

export default async function ConsentRequestsPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!(user.role === "ARTIST" || user.role === "GALLERY")) {
    return <DashboardPageScaffold eyebrow="Consent" title="Consent Requests" description="Gallery-assisted registration requires artist consent." phase={2}><AccessDeniedCard message="Consent requests are only relevant to artist and gallery accounts." /></DashboardPageScaffold>;
  }
  return (
    <DashboardPageScaffold eyebrow="Consent" title="Consent Requests" description="Gallery-assisted registration requires a registration request and an accepted artist consent grant before any artwork record is created." phase={2}>
      <PhaseLockedCard phase={2} title="Phase 2 feature" description="This workflow is not active in Phase 1. When authorized, a gallery will submit a RegistrationRequest, the artist will review it, and an Artwork record will be created only after the linked ConsentGrant is accepted." />
    </DashboardPageScaffold>
  );
}
