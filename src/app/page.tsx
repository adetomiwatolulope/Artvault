import Link from "next/link";
import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

const checks = [
  "Register physical artworks with images and metadata.",
  "Keep ownership records timestamped and reviewable.",
  "Use human-reviewed checks for duplicate-image flags.",
];

export default async function HomePage() {
  const user = await getServerAuthUser();
  if (user) redirect("/dashboard");

  return (
    <main style={{ minHeight: "100vh", display: "grid", gridTemplateRows: "auto 1fr auto", padding: "24px", background: "var(--av-primitives-neutral-tonal-palette-neutral-99, #fcfcfc)" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, maxWidth: 1120, width: "100%", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 6, background: "var(--av-primitives-key-colors-primary-key-color, #012624)" }} />
          <span style={{ fontFamily: "var(--font-lora), serif", fontSize: 24, fontWeight: 600, color: "var(--av-primitives-key-colors-primary-key-color, #012624)" }}>ArtVault</span>
        </div>
        <nav aria-label="Primary" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Link className="av-btn av-btn-secondary" href="/login">Sign in</Link>
          <Link className="av-btn av-btn-primary" href="/register">Create account</Link>
        </nav>
      </header>

      <section style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 40, alignItems: "center", padding: "32px 0" }}>
        <div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: "21px", letterSpacing: "0.02em", textTransform: "uppercase", color: "var(--av-primitives-key-colors-secondary-key-color, #04958d)", fontWeight: 500 }}>Artwork records & provenance</p>
          <h1 style={{ margin: "16px 0", fontFamily: "var(--font-lora), serif", fontSize: "clamp(32px, 6vw, 64px)", lineHeight: 1.15, letterSpacing: "-0.03em", color: "var(--av-primitives-neutral-tonal-palette-neutral-10, #1a1a1a)", maxWidth: 720 }}>
            A clear record for original artwork.
          </h1>
          <p style={{ margin: 0, fontSize: 16, lineHeight: "24px", maxWidth: 560, color: "var(--av-primitives-neutral-tonal-palette-neutral-30, #4d4d4d)" }}>
            ArtVault helps artists register physical artworks, store supporting records, and maintain a timestamped ownership history. Potential duplicate-image matches are flagged for human review.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 32, flexWrap: "wrap" }}>
            <Link className="av-btn av-btn-primary" href="/register">Get started</Link>
            <Link className="av-btn av-btn-secondary" href="/login">Sign in</Link>
          </div>
        </div>

        <div className="av-card" style={{ padding: 24, maxWidth: 480, width: "100%", justifySelf: "end" }}>
          <p style={{ margin: 0, fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", textTransform: "uppercase", letterSpacing: "0.04em" }}>What Phase 1 supports</p>
          <ul style={{ margin: "16px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 16 }}>
            {checks.map((item) => (
              <li key={item} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-20, #333)" }}>
                <span aria-hidden="true" style={{ marginTop: 6, width: 8, height: 8, borderRadius: 999, background: "var(--av-primitives-key-colors-secondary-key-color, #04958d)", flex: "0 0 auto" }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p style={{ margin: "20px 0 0", fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
            ArtVault stores ownership and provenance records. It does not replace independent legal advice or authenticate certificate issuers.
          </p>
        </div>
      </section>

      <footer style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
        <span>© 2026 ArtVault</span>
        <span>Private records. Human-reviewed verification decisions.</span>
      </footer>
    </main>
  );
}
