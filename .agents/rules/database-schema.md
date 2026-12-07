# ArtVault — Database Schema Rules

> MANDATORY DATABASE AND DATA-INTEGRITY RULES
>
> The PRD's Prisma data model is the baseline. Do not redesign it independently.

## 1. Authority

Use these sources in order:

1. Root `AGENTS.md`.
2. ArtVault PRD v2.0, especially Section 10.
3. Approved project-owner decisions.
4. Existing Prisma schema and migrations, where they do not conflict with the above.

The PRD schema is the intended baseline, but do not assume that every model in it authorizes implementing a future-phase workflow.

## 2. Locked database technology

- Use PostgreSQL.
- Use Prisma as the ORM and migration tool.
- Use the existing `DATABASE_URL` configuration.
- Do not replace PostgreSQL or Prisma.
- Do not introduce a second database for the same application domain without approval.

ArtVault uses one shared platform database. Galleries are account types, not isolated tenants.

Do not implement organization-based database tenancy.

## 3. Preserve the PRD data model

Preserve the PRD's existing model and field names unless an approved migration explicitly changes them.

Important models include:

- `User`
- `ArtistProfile`
- `GalleryProfile`
- `RegistrationRequest`
- `ConsentGrant`
- `Artwork`
- `ArtworkImage`
- `Certificate`
- `ArtworkAddendum`
- `OwnershipRecord`
- `TransferRequest`
- `DuplicateFlag`
- `DisputeCase`
- `Subscription`
- `Payment`
- `Notification`
- `AuditLog`

Preserve the PRD's enum names and values, including:

- `UserRole`
- `VerificationStatus`
- `ArtworkStatus`
- `TransferStatus`
- `DisputeStatus`
- `DuplicateFlagVerdict`
- `SubscriptionTier`
- `PaymentStatus`
- `NotificationChannel`

Do not rename or reinterpret a field merely to make code more convenient.

## 4. Relationship integrity

Use database-enforced relationships for related records.

- Do not replace a required foreign-key relationship with an unvalidated string.
- Preserve the ownership relationships between users, artist profiles, artworks, and ownership records.
- Preserve the relationships between duplicate flags and both involved artwork images.
- Preserve the relationship between a gallery registration request and its artist consent.
- Preserve the relationship between an artwork and its addenda.
- Preserve the relationship between a payment and the user to whom it belongs.

Use unique constraints where the PRD defines uniqueness.

Do not rely exclusively on application-level checks for an invariant that can also be enforced safely by the database.

## 5. Immutability and historical records

### Verified artwork

Once an `Artwork` reaches `VERIFIED`:
- Do not directly update its core fields.
- Do not delete the verified record.
- Record corrections through a new, linked `ArtworkAddendum`.
- Preserve the original values and history.

### Ownership history

- Never overwrite an old `OwnershipRecord` to make a new owner appear to have always owned the artwork.
- Preserve previous ownership entries.
- Close or supersede a record only through the approved ownership workflow.
- Do not delete provenance history as a cleanup operation.
- Preserve timestamps and the relationship to the relevant artwork and owner.

### Audit logs

`AuditLog` is append-only.

No application module may expose an update or delete operation for audit records.

## 6. Ownership and transfer integrity

A transfer must not update authoritative ownership until both parties have explicitly accepted it.

The finalization operation must:
1. Confirm the transfer is in a state eligible for finalization.
2. Confirm both required party approvals exist.
3. Confirm there is no unresolved conflicting claim or freeze.
4. Perform the ownership-record change and transfer-state change atomically.
5. Preserve the previous ownership record.
6. Record the confirmation time.

Use a database transaction for changes that must succeed or fail together.

Prevent concurrent requests from finalizing conflicting ownership changes.

Do not assume that a frontend button being disabled prevents concurrent or malicious requests.

## 7. Conflicting claims

When a second claim targets an artwork that already has a pending claim:

- Freeze both conflicting claims.
- Prevent either claim from changing ownership.
- Preserve both claims for review.
- Route the case through the authorized review process.

Do not resolve conflicts by deleting one request or selecting the earliest request automatically.

## 8. Money and numeric storage

Preserve the PRD's integer minor-unit fields:

- `TransferRequest.feeAmountKobo`
- `Payment.amountKobo`

Use integer kobo for these kobo-denominated amounts.

Never store authoritative money as floating-point values.

Never accept a client-submitted amount as authoritative.

Do not hardcode unconfirmed subscription prices or transfer fees.

`TransferRequest.feeAmountKobo` is computed by the server when the request is created and must not be recomputed at confirmation.

## 9. Indexes and query performance

The PRD requires provenance history lookups to target sub-200ms, supported by an index on `OwnershipRecord.artworkId`.

Preserve that index.

For every new query pattern:
- Inspect the query shape.
- Determine whether an index is needed.
- Add the index in the same migration as the feature.
- Avoid adding redundant indexes without a query-based reason.

Paginate long provenance histories rather than imposing an arbitrary maximum history length.

Do not remove an index without checking the query and performance implications.

## 10. Migrations

All schema changes must use Prisma migrations.

Never:
- Edit a production database manually as a substitute for a migration.
- Reset a database containing data to resolve a migration problem.
- Drop tables or columns without explicit approval and a data-preservation plan.
- Rewrite an already-applied migration to conceal a schema change.
- Run destructive seed or reset commands against production.

Before a migration:
1. Inspect the current schema and migration history.
2. Identify affected tables and records.
3. Determine whether existing data needs transformation.
4. Preserve business invariants during the transition.
5. Review indexes, constraints, and foreign keys.
6. Document any irreversible step.

Prefer backward-compatible migrations when the application may run during deployment.

## 11. Phase boundaries

The PRD includes models for later phases. Their presence does not authorize their workflows.

- Phase 1: implement only Phase 1 behaviour.
- Phase 2: dispute resolution and gallery-assisted registration require explicit authorization.
- Phase 3: subscriptions, paid tiers, and transfer billing require explicit authorization.
- Phase 4: legal and regional trust features require explicit authorization.

Do not activate a future-phase model or status transition simply because it exists in the schema.

## 12. Schema ambiguity

If the PRD schema cannot support a required acceptance criterion:
1. Identify the exact model, field, relation, or constraint that is missing.
2. Explain which requirement cannot be safely implemented.
3. Propose the smallest schema change.
4. Identify its migration and data-integrity impact.
5. Ask for approval when the change alters business meaning or scope.

Do not silently invent a new data model.

## 13. Required verification

For schema-related work:
- Validate the Prisma schema.
- Generate the Prisma client where required.
- Review the migration SQL.
- Test the migration against a disposable development database.
- Test relevant relationships and constraints.
- Confirm that existing data is preserved.
- Run tests for affected domain operations.

Never claim migration safety without checking the migration.