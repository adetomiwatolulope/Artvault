import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import Link from "next/link";

const steps = [
  {
    title: "Account created",
    body: "Your account is ready. Your role controls what actions are available. Platform reviewer and admin accounts are not self-registered.",
  },
  {
    title: "Identity verification (before first artwork registration)",
    body: "Artists must pass identity verification before registering their first artwork. Verification is handled through a provider-agnostic process and is not completed in this scaffold.",
  },
  {
    title: "How ArtVault records work",
    body: "ArtVault stores artwork records, timestamps, and ownership history. It can flag potential duplicate images for human review. It does not provide legal ownership guarantees or authenticate certificate issuers.",
  },
  {
    title: "Next steps",
    body: "You can continue to the dashboard. Phase 1 registration actions will appear only when their required checks and server-side workflows are available.",
  },
];

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  const stepIndex = Math.min(Math.max(Number(params.step ?? "1") || 1, 1), steps.length) - 1;
  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--av-primitives-neutral-tonal-palette-neutral-99, #fcfcfc)" }}>
      <div className="av-card" style={{ width: "100%", maxWidth: 720, padding: 24 }}>
        <p style={{ margin: 0, fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-key-colors-secondary-key-color, #04958d)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Onboarding</p>
        <h1 style={{ margin: "8px 0", fontSize: 32, lineHeight: "48px", fontWeight: 600, fontFamily: "var(--font-lora), serif", color: "var(--av-primitives-neutral-tonal-palette-neutral-10, #1a1a1a)" }}>{step.title}</h1>
        <p style={{ margin: 0, fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>Step {stepIndex + 1} of {steps.length}</p>
        <div style={{ marginTop: 24, padding: 20, borderRadius: 8, background: "var(--av-primitives-neutral-tonal-palette-neutral-95, #f2f2f2)", border: "1px solid var(--av-primitives-neutral-tonal-palette-neutral-90, #e6e6e6)" }}>
          <p style={{ margin: 0, fontSize: 16, lineHeight: "24px", color: "var(--av-primitives-neutral-tonal-palette-neutral-20, #333)" }}>{step.body}</p>
          {stepIndex === 1 ? (
            <p style={{ margin: "16px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-30, #4d4d4d)" }}>
              Current identity status: <strong>{user.verificationStatus === "PASSED" ? "Verified" : user.verificationStatus === "FAILED" ? "Failed" : "Pending"}</strong>. This status does not change in this scaffold.
            </p>
          ) : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
          <Link className="av-btn av-btn-secondary" href={stepIndex === 0 ? "/dashboard" : `/onboarding?step=${stepIndex}`}>Back</Link>
          {isLast ? (
            <Link className="av-btn av-btn-primary" href="/dashboard">Go to dashboard</Link>
          ) : (
            <Link className="av-btn av-btn-primary" href={`/onboarding?step=${stepIndex + 2}`}>Continue</Link>
          )}
        </div>
      </div>
    </main>
  );
}
