import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPageScaffold, AccessDeniedCard, PhaseLockedCard } from "@/components/layout/dashboard-page-scaffold";

export default async function PlansBillingPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (user.role === "PLATFORM_REVIEWER" || user.role === "SUPER_ADMIN") {
    return <DashboardPageScaffold eyebrow="Billing" title="Plans & Billing" description="Plans and billing are not available for this role." phase={3}><AccessDeniedCard message="Plans and billing are not available for this account role." /></DashboardPageScaffold>;
  }
  return (
    <DashboardPageScaffold eyebrow="Billing" title="Plans & Billing" description="Billing is not active. Pricing and transfer fees are unconfirmed in the PRD and must not be invented." phase={3}>
      <PhaseLockedCard phase={3} title="Phase 3 feature" description="Paid plans, transfer fees, and payment processing are not active in Phase 1. When authorized, payments will be handled through Flutterwave with server-side verification only." />
    </DashboardPageScaffold>
  );
}
