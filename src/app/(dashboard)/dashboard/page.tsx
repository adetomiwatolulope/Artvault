import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import Link from "next/link";

export default async function DashboardPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");

  return (
    <DashboardShell user={user} title="Overview">
      <p style={{ margin: "0 0 24px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", fontSize: 16, lineHeight: "24px" }}>
        Welcome to ArtVault. This Phase 1 scaffold shows your account context and honest empty states.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
        <section className="av-card" style={{ padding: 20 }}>
          <p style={{ margin: 0, fontSize: 12, color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", textTransform: "uppercase" }}>Identity verification</p>
          <p style={{ margin: "8px 0 0", fontSize: 22, fontWeight: 500 }}>{user.verificationStatus === "PASSED" ? "Verified" : user.verificationStatus === "FAILED" ? "Failed" : "Pending"}</p>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
            {user.role === "ARTIST" ? "Artist identity verification must pass before the first artwork registration (server-enforced when registration is enabled)." : "Identity status is shown for account context."}
          </p>
        </section>
        <section className="av-card" style={{ padding: 20 }}>
          <p style={{ margin: 0, fontSize: 12, color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", textTransform: "uppercase" }}>Artworks</p>
          <p style={{ margin: "8px 0 0", fontSize: 22, fontWeight: 500 }}>No artworks yet</p>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>No artwork records have been created for this account.</p>
          <Link className="av-btn av-btn-secondary" href="/artworks" style={{ marginTop: 16 }}>View artworks</Link>
        </section>
        <section className="av-card" style={{ padding: 20 }}>
          <p style={{ margin: 0, fontSize: 12, color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", textTransform: "uppercase" }}>Ownership</p>
          <p style={{ margin: "8px 0 0", fontSize: 22, fontWeight: 500 }}>No transfers</p>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>Ownership transfer requests will appear here when available.</p>
          <Link className="av-btn av-btn-secondary" href="/ownership" style={{ marginTop: 16 }}>View ownership</Link>
        </section>
      </div>
    </DashboardShell>
  );
}
