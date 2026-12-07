import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/login-form";
import Link from "next/link";

export default async function LoginPage() {
  const user = await getServerAuthUser();
  if (user) redirect("/dashboard");
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--av-primitives-neutral-tonal-palette-neutral-99, #fcfcfc)" }}>
      <div style={{ width: "100%", maxWidth: 440 }}>
        <Link href="/" style={{ display: "inline-block", marginBottom: 24, fontFamily: "var(--font-lora), serif", fontSize: 24, fontWeight: 600, color: "var(--av-primitives-key-colors-primary-key-color, #012624)" }}>ArtVault</Link>
        <div className="av-card" style={{ padding: 24 }}>
          <h1 style={{ margin: 0, fontSize: 28, lineHeight: "42px", fontWeight: 500, color: "var(--av-primitives-neutral-tonal-palette-neutral-10, #1a1a1a)" }}>Sign in</h1>
          <p style={{ margin: "8px 0 24px", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>Access your ArtVault account.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
