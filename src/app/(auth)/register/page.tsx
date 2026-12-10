import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/forms/register-form";
import Link from "next/link";
import crypto from "node:crypto";
import { getCsrfToken } from "@/lib/auth/csrf";

export default async function RegisterPage() {
  const user = await getServerAuthUser();
  if (user && !user.emailVerifiedAt) redirect("/verify-email");
  if (user) redirect("/dashboard");
  const idempotencyKey = crypto.randomUUID();
  const csrfToken = await getCsrfToken();
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--av-primitives-neutral-tonal-palette-neutral-99, #fcfcfc)" }}>
      <div style={{ width: "100%", maxWidth: 480 }}>
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
          <span aria-hidden="true">&larr;</span>
          <span>Back to home</span>
        </Link>
        <Link href="/" style={{ display: "block", marginBottom: 24, textAlign: "center", fontFamily: "var(--font-lora), serif", fontSize: 24, fontWeight: 600, color: "var(--av-primitives-key-colors-primary-key-color, #012624)" }}>ArtVault</Link>
        <div className="av-card" style={{ padding: 24 }}>
          <h1 style={{ margin: 0, fontSize: 28, lineHeight: "42px", fontWeight: 500, color: "var(--av-primitives-neutral-tonal-palette-neutral-10, #1a1a1a)", textAlign: "center" }}>Create account</h1>
          <p style={{ margin: "8px 0 24px", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", textAlign: "center" }}>Create an artist, gallery, or collector account.</p>
          <RegisterForm idempotencyKey={idempotencyKey} csrfToken={csrfToken} />
        </div>
      </div>
    </main>
  );
}

