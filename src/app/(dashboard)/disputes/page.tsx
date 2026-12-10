import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPageScaffold, AccessDeniedCard, PhaseLockedCard } from "@/components/layout/dashboard-page-scaffold";

export default async function DisputesPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (user.role === "GALLERY") {
    return <DashboardPageScaffold eyebrow="Review" title="Disputes" description="Dispute cases are restricted to authorized roles and involved parties." phase={2}><AccessDeniedCard message="Dispute cases are not available for this account role." /></DashboardPageScaffold>;
  }
  return (
    <DashboardPageScaffold eyebrow="Review" title="Disputes" description="Dispute visibility is restricted to platform reviewers, super admins, and the two disputing parties for their own case." phase={2}>
      <PhaseLockedCard phase={2} title="Phase 2 feature" description="Dispute resolution is not active in Phase 1. When authorized, conflicting claims will be frozen, routed to reviewer review, and resolved only after a resolution record exists." />
    </DashboardPageScaffold>
  );
}
