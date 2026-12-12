import { redirect } from "next/navigation";
import { getServerAuthUser } from "@/lib/auth/session";
import { getBillingData } from "@/modules/billing/services/billing";
import { formatMinorAsCurrency } from "@/lib/constants/currencies";
import { DashboardPageScaffold, AccessDeniedCard } from "@/components/layout/dashboard-page-scaffold";
import { BillingIcon, UploadIcon, VerifyProvenanceIcon, ClockIcon } from "@/components/ui/icons";

function paymentStatusLabel(status: string): string {
  switch (status) {
    case "PENDING": return "Pending";
    case "PAID": return "Paid";
    case "FAILED": return "Failed";
    default: return status;
  }
}

function paymentStatusTone(status: string): { bg: string; fg: string; border: string } {
  switch (status) {
    case "PAID":
      return { bg: "var(--av-primitives-success-colors-success-95, #dcfee8)", fg: "var(--av-primitives-success-colors-success-20, #036324)", border: "var(--av-primitives-success-colors-success-80, #9cfcbd)" };
    case "PENDING":
      return { bg: "var(--av-primitives-warning-colors-warning-95, #fdf1de)", fg: "var(--av-primitives-warning-colors-warning-20, #5f3f07)", border: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)" };
    case "FAILED":
      return { bg: "var(--av-primitives-error-colors-error-95, #fddede)", fg: "var(--av-primitives-error-colors-error-20, #5f0708)", border: "var(--av-primitives-error-colors-error-80, #f8a0a1)" };
    default:
      return { bg: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)", fg: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)", border: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)" };
  }
}

function formatDate(date: Date | null): string {
  return date ? new Date(date).toLocaleDateString() : "—";
}

const FREE_BENEFITS = ["Basic artwork registration", "One artwork", "Standard metadata", "Standard image count"];
const PRO_BENEFITS = ["Verified certificate issuance", "Bulk upload", "Priority dispute review"];

function BenefitList({ items }: { items: string[] }) {
  return (
    <ul className="av-plan-benefits">
      {items.map((item) => (
        <li key={item} className="av-plan-benefit">
          <span className="av-plan-benefit-dot" aria-hidden="true">✓</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function PaidFeatureCard({ icon, title, description, phaseNote }: { icon: React.ReactNode; title: string; description: string; phaseNote: string }) {
  return (
    <article className="av-card av-feature-card">
      <div className="av-feature-icon" aria-hidden="true">{icon}</div>
      <h3 className="av-feature-title">{title}</h3>
      <p className="av-feature-text">{description}</p>
      <span className="av-nav-badge">Phase 3</span>
      <p className="av-feature-note">{phaseNote}</p>
    </article>
  );
}

export default async function PlansBillingPage() {
  const user = await getServerAuthUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");

  const data = await getBillingData(user);

  if ("denied" in data) {
    return (
      <DashboardPageScaffold eyebrow="Billing" title="Plans & Billing" description="Manage your ArtVault subscription, explore available features, and keep track of your payments.">
        <AccessDeniedCard message={data.reason} />
      </DashboardPageScaffold>
    );
  }

  const { subscription, payments, config } = data;
  const isPro = subscription.tier === "PRO";
  const proPriceLabel = config.proPriceKobo !== null ? formatMinorAsCurrency(config.proPriceKobo, config.subscriptionCurrency) : "Pricing to be announced";
  const feeLabel = config.transferFeeKobo !== null ? formatMinorAsCurrency(config.transferFeeKobo, config.subscriptionCurrency) : "Transfer fee information will be available when pricing is finalized.";

  return (
    <main className="av-transfers-page">
      <section className="av-collections-header">
        <div className="av-collections-header-copy">
          <p className="av-overview-eyebrow">BILLING</p>
          <h1 className="av-page-title">Plans &amp; Billing</h1>
          <p className="av-page-subtitle">Manage your ArtVault subscription, explore available features, and keep track of your payments.</p>
        </div>
        <div className="av-collections-header-action">
          <span className="av-nav-badge">Phase 3</span>
        </div>
      </section>

      <section className="av-card av-current-plan">
        <div className="av-current-plan-copy">
          <p className="av-section-kicker">Current plan</p>
          <h2 className="av-section-title">{isPro ? "Pro Plan" : "Free Plan"}</h2>
          <p className="av-section-subtitle">
            {isPro
              ? "Your subscription provides access to ArtVault's additional paid features."
              : "Your current plan provides access to ArtVault's basic registration features."}
          </p>
          <div className="av-current-plan-meta">
            <span>Started {formatDate(subscription.startedAt)}</span>
            {subscription.endsAt ? <span>· Ends {formatDate(subscription.endsAt)}</span> : null}
          </div>
        </div>
        <div className="av-current-plan-benefits">
          <BenefitList items={isPro ? PRO_BENEFITS : FREE_BENEFITS} />
        </div>
      </section>

      <section aria-labelledby="plan-comparison-title">
        <div className="av-section-header">
          <div>
            <p className="av-section-kicker">Compare plans</p>
            <h2 id="plan-comparison-title" className="av-section-title">Plan comparison</h2>
          </div>
        </div>
        <div className="av-plans-grid">
          <article className="av-card av-plan-card">
            <div className="av-plan-card-head">
              <h3 className="av-plan-name">Free</h3>
              <p className="av-plan-price">Included</p>
            </div>
            <BenefitList items={FREE_BENEFITS} />
            <div className="av-plan-card-cta">
              {!isPro ? (
                <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Current Plan</span>
              ) : (
                <span className="av-plan-cta-note">Downgrade is not available in the current phase.</span>
              )}
            </div>
          </article>

          <article className="av-card av-plan-card av-plan-card-pro">
            <div className="av-plan-card-head">
              <div className="av-plan-name-wrap">
                <h3 className="av-plan-name">Pro</h3>
                <span className="av-plan-tag">Pro</span>
              </div>
              <p className="av-plan-price">{proPriceLabel}</p>
            </div>
            <BenefitList items={PRO_BENEFITS} />
            <div className="av-plan-card-cta">
              {config.billingEnabled ? (
                <span className="av-btn av-btn-primary" aria-disabled="true">Upgrade to Pro</span>
              ) : (
                <span className="av-btn av-btn-secondary av-btn-disabled" aria-disabled="true">Coming Soon</span>
              )}
            </div>
          </article>
        </div>
      </section>

      <section aria-labelledby="paid-features-title">
        <div className="av-section-header">
          <div>
            <p className="av-section-kicker">Pro benefits</p>
            <h2 id="paid-features-title" className="av-section-title">Unlock more with ArtVault Pro</h2>
          </div>
        </div>
        <div className="av-features-grid">
          <PaidFeatureCard
            icon={<VerifyProvenanceIcon width={20} height={20} />}
            title="Verified Certificate Issuance"
            description="Access ArtVault's paid verified certificate issuance feature."
            phaseNote="ArtVault stores and hashes uploaded certificates but does not verify the legitimacy of every certificate issuer."
          />
          <PaidFeatureCard
            icon={<UploadIcon width={20} height={20} />}
            title="Bulk Upload"
            description="Register multiple artworks more efficiently using the bulk upload feature."
            phaseNote="Available when the Phase 3 bulk upload workflow is active."
          />
          <PaidFeatureCard
            icon={<ClockIcon width={20} height={20} />}
            title="Priority Dispute Review"
            description="Access priority dispute review under the applicable paid subscription."
            phaseNote="Payment does not guarantee a favorable dispute outcome or change reviewer decisions."
          />
        </div>
      </section>

      <section className="av-card av-billing-card" aria-labelledby="transfer-fees-title">
        <div className="av-section-header">
          <div>
            <p className="av-section-kicker">Fees</p>
            <h2 id="transfer-fees-title" className="av-section-title">Ownership Transfer Fees</h2>
          </div>
        </div>
        <p className="av-section-subtitle">ArtVault applies a configurable fee to finalized ownership transfers.</p>
        <ul className="av-fee-list">
          <li>The fee applies to the initiating party.</li>
          <li>The server calculates the authoritative fee.</li>
          <li>The fee is locked when the transfer request is created.</li>
          <li>The fee is not recalculated when the transfer is later confirmed.</li>
        </ul>
        <p className="av-fee-status">{feeLabel}</p>
      </section>

      <section className="av-card av-billing-card" aria-labelledby="billing-history-title">
        <div className="av-section-header">
          <div>
            <p className="av-section-kicker">Payments</p>
            <h2 id="billing-history-title" className="av-section-title">Billing History</h2>
          </div>
        </div>
        {payments.length === 0 ? (
          <div className="av-billing-empty">
            <h3 className="av-section-subtitle">No billing activity yet</h3>
            <p className="av-section-subtitle" style={{ marginTop: 4 }}>Your payment transactions will appear here when you make a payment.</p>
          </div>
        ) : (
          <div className="av-billing-table-wrap">
            <table className="av-billing-table">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const tone = paymentStatusTone(p.status);
                  return (
                    <tr key={p.id}>
                      <td className="av-billing-ref" data-label="Reference">{p.paymentRef}</td>
                      <td data-label="Amount">{formatMinorAsCurrency(p.amountKobo, config.subscriptionCurrency)}</td>
                      <td data-label="Date">{new Date(p.createdAt).toLocaleString()}</td>
                      <td data-label="Status"><span className="av-status-badge" style={{ background: tone.bg, color: tone.fg, borderColor: tone.border }}>{paymentStatusLabel(p.status)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="av-card av-payment-info" aria-labelledby="payment-info-title">
        <div className="av-payment-info-icon" aria-hidden="true"><BillingIcon width={22} height={22} /></div>
        <div>
          <h2 id="payment-info-title" className="av-section-title">Payment information</h2>
          <p className="av-section-subtitle">
            Payments are processed exclusively through Flutterwave. Payment credentials are kept server-side and are never exposed to the browser.
          </p>
          <p className="av-section-subtitle" style={{ marginTop: 8 }}>
            A subscription is activated only after ArtVault independently verifies a payment on the server. A successful redirect does not by itself confirm a payment.
          </p>
        </div>
      </section>
    </main>
  );
}
