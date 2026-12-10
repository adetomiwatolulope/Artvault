import { DashboardPageScaffold } from "@/components/layout/dashboard-page-scaffold";

export default function VerifyProvenancePage() {
  return (
    <DashboardPageScaffold eyebrow="Provenance" title="Verify Provenance" description="Inspect artwork provenance records. Public provenance is available for artworks with VERIFIED or DISPUTED status. DRAFT and PENDING_VERIFICATION artworks are not publicly viewable.">
      <section className="av-card" style={{ padding: 24, maxWidth: 860 }}>
        <h2 className="av-section-title">Provenance lookup</h2>
        <p className="av-section-subtitle">Artwork lookup will appear here when provenance search is implemented. ArtVault records do not imply a legal determination of ownership; the legal weight of platform records is an unresolved product question.</p>
        <div style={{ marginTop: 20, padding: 16, borderRadius: 8, background: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)", border: "1px solid var(--av-primitives-neutral-colors-neutral-90, #e6e6e6)" }}>
          <p style={{ margin: 0, fontSize: 13, lineHeight: "20px", color: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)" }}>No artwork records are available to inspect yet.</p>
        </div>
      </section>
    </DashboardPageScaffold>
  );
}
