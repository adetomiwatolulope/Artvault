import Link from "next/link";
import { logoutAction } from "@/modules/artists";
import type { AuthenticatedUser } from "@/lib/auth/session";

const nav = [
  { href: "/dashboard", label: "Overview" },
  { href: "/artworks", label: "Artworks" },
  { href: "/ownership", label: "Ownership" },
  { href: "/settings", label: "Settings" },
];

export function DashboardShell({ user, title, children }: { user: AuthenticatedUser; title: string; children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: "var(--av-primitives-neutral-tonal-palette-neutral-99, #fcfcfc)" }}>
      <header style={{ borderBottom: "1px solid var(--av-primitives-neutral-tonal-palette-neutral-90, #e6e6e6)", background: "var(--av-primitives-neutral-tonal-palette-neutral-100, #fff)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "16px 24px", display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <Link href="/dashboard" style={{ fontFamily: "var(--font-lora), serif", fontSize: 24, fontWeight: 600, color: "var(--av-primitives-key-colors-primary-key-color, #012624)" }}>ArtVault</Link>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, color: "var(--av-primitives-neutral-tonal-palette-neutral-30, #4d4d4d)" }}>{user.email} · {user.role}</span>
            <form action={logoutAction}><button className="av-btn av-btn-secondary" type="submit">Sign out</button></form>
          </div>
        </div>
      </header>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px", display: "grid", gridTemplateColumns: "minmax(0, 220px) minmax(0, 1fr)", gap: 24 }}>
        <nav aria-label="Dashboard" className="av-card" style={{ padding: 16, alignSelf: "start" }}>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {nav.map((item) => (
              <li key={item.href}><Link href={item.href} style={{ display: "block", padding: "10px 12px", borderRadius: 6, color: "var(--av-primitives-neutral-tonal-palette-neutral-20, #333)" }}>{item.label}</Link></li>
            ))}
          </ul>
        </nav>
        <main style={{ minWidth: 0 }}>
          <h1 style={{ margin: "0 0 8px", fontSize: 32, lineHeight: "48px", fontWeight: 600, fontFamily: "var(--font-lora), serif" }}>{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
