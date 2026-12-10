import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/login-form";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";
import Link from "next/link";
import { Suspense } from "react";
import { getCsrfToken } from "@/lib/auth/csrf";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const user = await getServerAuthUser();
  if (user && !user.emailVerifiedAt) redirect("/verify-email");
  if (user) redirect("/dashboard");
  const params = await searchParams;
  const isForgotPassword = params.mode === "forgot-password";
  const csrfToken = await getCsrfToken();

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--av-primitives-neutral-tonal-palette-neutral-99, #fcfcfc)" }}>
      <div style={{ width: "100%", maxWidth: 440 }}>
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
          <span aria-hidden="true">&larr;</span>
          <span>Back to home</span>
        </Link>
        <Link href="/" style={{ display: "block", marginBottom: 24, textAlign: "center", fontFamily: "var(--font-lora), serif", fontSize: 24, fontWeight: 600, color: "var(--av-primitives-key-colors-primary-key-color, #012624)" }}>ArtVault</Link>
        <div className="av-card" style={{ padding: 24 }}>
          <h1 style={{ margin: 0, fontSize: 28, lineHeight: "42px", fontWeight: 500, color: "var(--av-primitives-neutral-tonal-palette-neutral-10, #1a1a1a)", textAlign: "center" }}>
            {isForgotPassword ? "Reset password" : "Sign in"}
          </h1>
          <p style={{ margin: "8px 0 24px", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", textAlign: "center" }}>
            {isForgotPassword ? "Enter your email address and we'll send reset instructions if an account exists." : "Access your ArtVault account."}
          </p>
          {isForgotPassword ? <ForgotPasswordForm /> : <Suspense fallback={null}><LoginForm csrfToken={csrfToken} /></Suspense>}
        </div>
      </div>
    </main>
  );
}

