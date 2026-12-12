"use client";

export default function NotificationsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="av-transfers-page">
      <section className="av-card av-notifications-empty">
        <h2 className="av-section-title">Unable to load notifications</h2>
        <p className="av-section-subtitle">Unable to retrieve your notifications right now. Please try again.</p>
        <div style={{ marginTop: 20 }}>
          <button className="av-btn av-btn-primary" type="button" onClick={reset}>Retry</button>
        </div>
      </section>
    </main>
  );
}
