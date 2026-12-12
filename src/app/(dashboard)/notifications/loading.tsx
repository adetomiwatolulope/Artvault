export default function NotificationsLoading() {
  return (
    <main className="av-transfers-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">YOUR ACTIVITY</p>
          <h1 className="av-page-title">Notifications</h1>
          <p className="av-page-subtitle">Stay informed about important updates to your artwork transfers and disputes.</p>
        </div>
      </section>
      <section className="av-card av-notifications-skeleton" aria-busy="true" aria-label="Loading notifications">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="av-skeleton-row">
            <div className="av-skeleton av-skeleton-icon" />
            <div className="av-skeleton-lines">
              <div className="av-skeleton av-skeleton-line" />
              <div className="av-skeleton av-skeleton-line av-skeleton-line-sm" />
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
