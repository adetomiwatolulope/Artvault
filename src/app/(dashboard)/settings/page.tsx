import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function SettingsPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  return (
    <main>
      <h1 style={{ margin: "0 0 8px", fontSize: 32, lineHeight: "48px", fontWeight: 600, fontFamily: "var(--font-lora), serif" }}>Settings</h1>
      <p style={{ margin: "0 0 24px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
        Account settings are limited in this scaffold.
      </p>
      <section className="av-card" style={{ padding: 24, maxWidth: 640 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>Account</h2>
        <dl style={{ margin: "16px 0 0", display: "grid", gap: 12, fontSize: 14 }}>
          <div><dt style={{ color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>Email</dt><dd style={{ margin: "4px 0 0" }}>{user.email}</dd></div>
          <div><dt style={{ color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>Role</dt><dd style={{ margin: "4px 0 0" }}>{user.role}</dd></div>
          <div><dt style={{ color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>Identity verification</dt><dd style={{ margin: "4px 0 0" }}>{user.verificationStatus}</dd></div>
        </dl>
      </section>
    </main>
  );
}
