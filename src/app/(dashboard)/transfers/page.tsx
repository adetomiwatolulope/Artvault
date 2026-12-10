import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";

export default async function TransfersPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!(user.role === "ARTIST" || user.role === "COLLECTOR")) {
    return <DashboardPageScaffold eyebrow="Ownership" title="Transfers" description="Ownership transfers require explicit confirmation by both parties."><AccessDeniedCard message="Transfer actions are only available to artist and collector accounts with the appropriate permissions." /></DashboardPageScaffold>;
  }
  return (
    <DashboardPageScaffold eyebrow="Ownership" title="Transfers" description="Ownership transfers require explicit confirmation by both current owner and new owner. No transfer is confirmed by a single party.">
      <section className="av-card" style={{ padding: 24 }}>
        <h2 className="av-section-title">No transfer requests</h2>
        <p className="av-section-subtitle">When transfers exist, statuses will be shown clearly: Pending, Accepted by current owner, Accepted by new owner, Confirmed, Frozen, or Cancelled. Conflicting claims are frozen for review.</p>
      </section>
    </DashboardPageScaffold>
  );
}
