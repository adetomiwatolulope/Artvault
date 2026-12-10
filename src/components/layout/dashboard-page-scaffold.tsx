import Link from "next/link";

export function DashboardPageScaffold({
  eyebrow,
  title,
  description,
  phase,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  phase?: 2 | 3;
  children?: React.ReactNode;
}) {
  return (
    <main style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section>
        <p className="av-section-kicker">{eyebrow}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h1 className="av-page-title">{title}</h1>
          {phase ? <span className="av-nav-badge">Phase {phase}</span> : null}
        </div>
        <p className="av-page-subtitle">{description}</p>
      </section>
      {children}
    </main>
  );
}

export function PhaseLockedCard({ phase, title, description }: { phase: 2 | 3; title: string; description: string }) {
  return (
    <section className="av-card" style={{ padding: 24, maxWidth: 860 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <span className="av-nav-badge">Phase {phase}</span>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, lineHeight: "30px", fontWeight: 500, color: "var(--av-primitives-neutral-colors-neutral-10, #1a1a1a)", letterSpacing: "-0.85px" }}>{title}</h2>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)", letterSpacing: "-0.75px" }}>{description}</p>
        </div>
      </div>
    </section>
  );
}

export function AccessDeniedCard({ message, backHref = "/dashboard" }: { message: string; backHref?: string }) {
  return (
    <section className="av-card" style={{ padding: 24, maxWidth: 720 }}>
      <h2 style={{ margin: 0, fontSize: 20, lineHeight: "30px", fontWeight: 500, color: "var(--av-primitives-neutral-colors-neutral-10, #1a1a1a)" }}>Access not available</h2>
      <p style={{ margin: "8px 0 16px", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-colors-neutral-40, #666666)" }}>{message}</p>
      <Link className="av-btn av-btn-secondary" href={backHref}>Back to overview</Link>
    </section>
  );
}
