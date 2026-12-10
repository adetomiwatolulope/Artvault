import { getServerAuthUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function ArtworksPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  return (
    <main>
      <h1 style={{ margin: "0 0 8px", fontSize: 32, lineHeight: "48px", fontWeight: 600, fontFamily: "var(--font-lora), serif" }}>Artworks</h1>
      <p style={{ margin: "0 0 24px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
        Artwork registration is a Phase 1 capability. No artwork records exist yet.
      </p>
      <section className="av-card" style={{ padding: 24 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>No artworks registered</h2>
        <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: "21px", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)" }}>
          {user.role === "ARTIST"
            ? "When artwork registration is enabled, you will be able to register your own physical artwork after identity verification passes. Gallery accounts cannot register artworks for artists."
            : "Only artist accounts can register artworks in Phase 1. You can view provenance for verified or disputed artworks when records exist."}
        </p>
      </section>
    </main>
  );
}
