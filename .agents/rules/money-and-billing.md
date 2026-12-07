# ArtVault — Money and Billing Rules

> MANDATORY FINANCIAL INTEGRITY RULES
>
> Flutterwave is the exclusive payment provider. Billing workflows remain Phase 3
> unless the project owner explicitly authorizes an earlier implementation.

## 1. Authority and scope

Follow:
1. Root `AGENTS.md`.
2. ArtVault PRD v2.0, especially Sections 5.6, 8, and 10.
3. Approved project-owner decisions.

The root `AGENTS.md` explicitly selects Flutterwave and overrides the PRD's unspecified payment-provider choice.

Do not use Stripe, Paystack, or another payment gateway as an alternative or fallback.

### Phase restriction

Billing is Phase 3.

Until Phase 3 is authorized:
- Do not activate subscription checkout.
- Do not charge transfer fees.
- Do not activate paid-tier entitlements.
- Do not add payment steps to Phase 1 registration or ownership workflows.
- Do not create a fake payment-success flow.

The existence of `Payment` and `Subscription` models in the PRD does not authorize activating billing.

## 2. Flutterwave integration

When billing is authorized:

- Use Flutterwave as the only payment gateway.
- Follow Flutterwave's official documentation for the selected integration.
- Keep provider-specific communication inside the billing domain.
- Keep Flutterwave credentials on the server.
- Do not expose secret keys to client-side code.
- Do not log secret credentials.
- Do not create a second gateway abstraction that enables an unapproved provider.

Keep ArtVault's internal payment records separate from provider-specific response formats.

Do not let provider-specific fields spread through unrelated application domains.

## 3. Server-authoritative amounts

The server is the authority for every amount charged.

Never:
- Trust an amount submitted by the browser.
- Calculate the authoritative fee in client-side code.
- Allow a user to modify a payment amount by editing a request.
- Use a displayed price as proof of the amount actually charged.

For transfer fees:
1. Read the applicable server-side fee configuration.
2. Calculate the amount on the server.
3. Store the result in `TransferRequest.feeAmountKobo` when the request is created.
4. Display the stored amount to both parties.
5. Never recompute that request's fee at confirmation.

Changes to fee configuration must not alter an existing pending transfer request.

## 4. Money representation

Use integer minor currency units for authoritative money storage.

The PRD defines:
- `TransferRequest.feeAmountKobo`
- `Payment.amountKobo`

These fields store whole-number kobo values.

Do not use floating-point arithmetic for authoritative monetary calculations.

Do not store an amount as a formatted string.

Do not silently round a monetary amount.

When displaying money:
- Format it for the user interface.
- Keep the underlying value in integer minor units.
- Make the currency clear.
- Do not send the formatted display string back as the authoritative amount.

The PRD does not yet confirm the exact paid-tier price or transfer-fee amount. Keep these values configurable. Do not invent or hardcode a price.

## 5. Payment initiation

When an authorized billing operation begins:

1. Authenticate the user on the server.
2. Authorize the operation.
3. Determine the applicable amount from trusted server-side configuration and business data.
4. Create or identify the internal payment record.
5. Generate a unique internal payment reference.
6. Initiate the Flutterwave transaction from the server.
7. Associate the provider transaction with the internal payment reference.
8. Return only the information the client needs to continue the payment flow.

Preserve the PRD's `Payment.paymentRef` uniqueness requirement.

Do not use a client-generated reference as the sole proof of payment identity.

## 6. Payment confirmation

A browser redirect is not proof that a payment succeeded.

Never mark `Payment.status = PAID` merely because:
- The browser returned to a success page.
- The client submitted `status: "successful"`.
- A query parameter says the payment succeeded.
- A frontend component displayed a success notification.

Before changing an internal payment to `PAID`:
1. Verify the transaction through a trusted server-side Flutterwave confirmation mechanism.
2. Confirm the provider transaction corresponds to the expected internal payment.
3. Confirm the reference matches.
4. Confirm the amount matches the authoritative expected amount.
5. Confirm the currency and transaction details match the intended operation.
6. Confirm the transaction is in a successful state according to Flutterwave's documented response.
7. Apply the state transition on the server.

Do not trust provider response fields without validating them against the internal payment record.

## 7. Webhook handling and duplicate events

When Flutterwave webhooks are used:

- Verify webhook authenticity using Flutterwave's current documented method.
- Reject invalid or unverifiable callbacks.
- Validate the payload before using it.
- Match the event to the correct internal payment.
- Handle repeated delivery safely.
- Prevent the same successful payment event from granting an entitlement more than once.
- Preserve enough information to investigate failed or disputed payment processing.

Webhook processing must be idempotent.

Do not assume webhooks arrive exactly once or in the order expected.

Do not invent signature headers or verification algorithms. Use Flutterwave's official documentation for the integration being implemented.

## 8. Payment state integrity

The PRD defines these payment states:

- `PENDING`
- `PAID`
- `FAILED`

Use only valid state transitions supported by the payment workflow.

Do not allow the client to set an internal payment state.

Do not mark a payment paid before trusted confirmation.

Do not convert a failed or pending transaction to paid without new, valid provider evidence.

Preserve the payment reference and transaction history needed for reconciliation.

## 9. Subscription and entitlement rules

When Phase 3 is authorized, enforce the PRD's tier rules on the server.

The PRD specifies:
- Basic registration: free within the stated free-tier limits.
- Verified certificate issuance: paid tier required.
- Bulk upload: paid tier required.
- Priority dispute review: paid tier required.

A paid feature must check the authoritative subscription state on the server.

Do not grant paid access because:
- A client says the user paid.
- A user visits a success URL.
- A local browser flag is set.
- A payment initiation request was created.

Do not grant or extend a subscription before the required payment confirmation succeeds.

Do not invent subscription durations, renewal rules, refunds, cancellation policies, or grace periods. Ask the project owner when implementation depends on these unspecified decisions.

## 10. Transfer-fee integrity

Follow PR-BIL-002 and PR-BIL-003.

- The per-transfer fee is charged to the initiating party, as specified by the PRD.
- The exact amount is not yet confirmed.
- The fee is configurable, not hardcoded.
- The server computes the fee at transfer-request creation.
- The stored `feeAmountKobo` is immutable for that request.
- Confirmation must not trigger a fresh fee calculation.

Do not change the fee because platform settings changed after the request was created.

Do not charge a transfer fee during a phase in which billing has not been authorized.

## 11. Failure handling

If Flutterwave initiation or confirmation fails:
- Do not report payment success.
- Preserve the internal payment state accurately.
- Return a clear, non-sensitive error.
- Do not grant paid entitlements.
- Do not finalize a financial operation based on an ambiguous provider response.

If provider status cannot be established, treat the result as unconfirmed. Do not guess.

## 12. Testing requirements

Test at least:
- Successful payment confirmation.
- Failed payment confirmation.
- Pending payment.
- Incorrect amount.
- Incorrect currency.
- Incorrect reference.
- Invalid webhook authenticity.
- Repeated webhook delivery.
- Replayed confirmation request.
- Client-submitted false success.
- Subscription activation only after confirmed payment.
- Transfer fee remains unchanged after fee configuration changes.

Use test credentials and provider test environments where available.

Never run test transactions against live accounts without explicit authorization.

## 13. Financial uncertainty

The PRD leaves the following unresolved:
- Exact paid-tier pricing.
- Exact per-transfer fee.
- Launch region and region-specific requirements.

Do not invent these values or legal requirements.

Ask the project owner before implementing behaviour that depends on an unresolved financial or regional decision.