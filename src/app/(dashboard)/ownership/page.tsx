import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function OwnershipPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  return (
    <main>
      <h1 style={{ margin: "0 0 8px", fontSize: 32, lineHeight: "48px", fontWeight: 600, fontFamily: "var(--font-lora), serif" }}>Ownership</h1>
      <p style={{ margin: "0 0 24px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
        Ownership transfers require explicit confirmation by both parties. No transfer requests exist yet.
      </p>
      <section className="av-card" style={{ padding: 24 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>No ownership activity</h2>
        <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
          When transfer workflows are available, requests will show status clearly (pending, accepted, confirmed, frozen, or cancelled). No ownership record is changed until both parties confirm.
        </p>
      </section>
    </main>
  );
}
