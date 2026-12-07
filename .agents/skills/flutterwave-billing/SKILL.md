---
name: flutterwave-billing
description: Use whenever money moves or billing-related state changes: payments, callbacks/webhooks, subscriptions, credits, refunds, or payment gating.
---

# Flutterwave Billing

## Trigger
Payments, webhooks, subscriptions, credits, refunds, fee computation, or watermark/payment gate. Billing is Phase 3 in PRD; do not activate in Phase 1 unless explicitly authorized.

## Locked provider and architecture
- Flutterwave is the exclusive payment provider (AGENTS authorized override). No Stripe/Paystack/fallback.
- Provider communication belongs in `src/modules/billing/providers/flutterwave`; business logic remains in billing module.
- Provider credentials are server-only. Internal ArtVault payment records remain provider-independent.
- Verify current provider specifics against official Flutterwave documentation when implementing; don't rely on memory.

## Monetary invariants
- Store authoritative monetary values as integer kobo/minor units. Never float.
- Client never supplies authoritative amount or fee.
- `TransferRequest.feeAmountKobo` is server-calculated and locked when request is created; never recompute at confirmation.
- Preserve `Payment.amountKobo`, unique `Payment.paymentRef`, and `Payment.status`.
- Pricing/transfer-fee values remain configurable; exact amounts are open product questions, never hardcode.
- No paid capability until server-side verified payment and active entitlement.

## Webhook/confirmation order
1. Receive only on server endpoint; verify authenticity/signature according to current official Flutterwave docs before trusting payload.
2. Validate and normalize payload shape and required fields.
3. Resolve internal transaction by stable `paymentRef`/provider reference; never trust client redirect.
4. Enforce idempotency by unique internal reference and provider transaction identity; duplicate deliveries must not double-credit, double-charge, or repeat state transitions.
5. Verify provider status, amount, currency, and expected transaction/customer context against server-created record.
6. In a database transaction, conditionally transition payment once and apply any associated ledger/balance changes atomically; pair debit/credit/ledger records so partial application cannot occur.
7. Commit, then enqueue idempotent notifications/side effects. Acknowledge only according to provider retry contract.
8. Record safe audit data; redact secrets and sensitive payload fields.

## Ledger-paired balance changes
If a credits/balance ledger exists or is owner-approved, each balance mutation must have balanced, durable paired ledger entries and be transactionally coupled to the balance update. The supplied PRD has Payment and Subscription but no credits ledger or balance model; do not add credits/refunds/ledger schema or semantics without approved specification. Refund state machine and watermark gating likewise require authoritative policy.

## Tests
Signature invalid; wrong amount/reference/status; duplicate webhook; concurrent deliveries; replay; transaction rollback; successful once-only state transition; no client redirect trust; no unapproved billing in Phase 1.