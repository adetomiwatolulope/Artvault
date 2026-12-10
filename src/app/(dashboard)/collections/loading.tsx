export default function CollectionsLoading() {
  return (
    <main className="av-collections-page" aria-busy="true" aria-label="Loading collections">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">REGISTRY COLLECTION</p>
          <h1 className="av-page-title">Your artworks</h1>
          <p className="av-page-subtitle">Manage your registered artworks, track verification progress, and view their records.</p>
        </div>
      </section>
      <section className="av-collections-stats" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="av-collections-stat">
            <div className="av-skeleton" style={{ height: 40, width: 56, marginBottom: 8 }} />
            <div className="av-skeleton" style={{ height: 14, width: 96 }} />
          </div>
        ))}
      </section>
      <div className="av-card" style={{ padding: 24 }}>
        <div className="av-skeleton" style={{ height: 20, width: 220 }} />
      </div>
      <div className="av-collections-grid" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="av-collection-card">
            <div className="av-collection-media"><div className="av-skeleton" style={{ width: "100%", height: "100%", borderRadius: 0 }} /></div>
            <div className="av-collection-body">
              <div className="av-skeleton" style={{ height: 28, width: "70%", marginBottom: 10 }} />
              <div className="av-skeleton" style={{ height: 14, width: "45%", marginBottom: 14 }} />
              <div className="av-skeleton" style={{ height: 14, width: "55%", marginBottom: 8 }} />
              <div className="av-skeleton" style={{ height: 14, width: "35%" }} />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
