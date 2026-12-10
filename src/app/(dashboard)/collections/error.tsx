"use client";

export default function CollectionsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="av-collections-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">REGISTRY COLLECTION</p>
          <h1 className="av-page-title">Your artworks</h1>
          <p className="av-page-subtitle">Manage your registered artworks, track verification progress, and view their records.</p>
        </div>
      </section>
      <section className="av-card av-collections-empty" role="alert">
        <p className="av-overview-eyebrow">Collection</p>
        <h2 className="av-section-title">Could not load your collection</h2>
        <p className="av-section-subtitle">The artwork records could not be loaded right now. Please try again.</p>
        <div style={{ marginTop: 20 }}>
          <button type="button" className="av-btn av-btn-primary" onClick={() => reset()}>Try again</button>
        </div>
      </section>
    </main>
  );
}
