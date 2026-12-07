---
name: db-migration-runner
description: Use for any Prisma/schema change, migration, or request to persist a new kind of data. Protects ArtVault's locked schema and data integrity.
---

# DB Migration Runner

## Trigger
Any schema change; Prisma work; mentions of migration, schema, or “a new thing to store”.

## Authority and scope
- Follow AGENTS.md authority order: AGENTS engineering locks, PRD v2.0 product model, then explicit owner-approved instructions.
- Keep PostgreSQL + Prisma. Do not swap ORM/database or silently redesign the schema.
- Phase boundaries matter: a model present in PRD Section 10 does not authorize its workflow. Phase 1 is core registration/ownership; Phase 2/3/4 require explicit authorization.
- The user-supplied skill brief refers to a “locked schema” and “deletion cascade”; no separate migration recipe or cascade matrix was present in the supplied PRD/AGENTS excerpts. Do not fabricate a destructive cascade. Derive exact relations from the current Prisma schema and request owner approval where retention/immutability conflicts arise.

## Safe sequence
1. Inspect `prisma/schema.prisma`, migration history, current data, relevant module/repositories, and tests before proposing edits.
2. Identify exact PRD requirement IDs, phase, invariants, and compatibility needs. Preserve model/field/enum names, types, relations, unique constraints, indexes, ownership relations, and financial integer fields unless explicitly approved.
3. State the intended schema delta and impact; flag any conflict with verified-record immutability, provenance retention, audit append-only rules, or existing data.
4. Make the smallest additive/compatible Prisma schema change. Include an index in the same migration for every new query pattern.
5. Generate a named Prisma migration through the established migration workflow; never manually alter production schema, reset/drop tables, or use destructive commands to “fix” drift.
6. Review generated SQL for data loss, locks, defaults, nullability, backfills, and referential actions. Use staged expand/backfill/contract when compatibility requires it; backfills must be repeatable and preserve records.
7. Validate migration consistency, Prisma client generation, constraints, existing rows, and critical transaction behavior. Test rollback/recovery strategy without destructive production experimentation.
8. Report commands actually run and any unresolved risks; never claim validation not performed.

## Locked data and money
- Preserve `TransferRequest.feeAmountKobo`, `Payment.amountKobo`, `Payment.paymentRef`, and `Payment.status`.
- Store money in integer kobo/minor units; never floats or client-authoritative amounts.
- Preserve verified Artwork core fields and OwnershipRecord immutability. Corrections to VERIFIED artwork are linked `ArtworkAddendum` rows, not direct edits.
- Provenance and audit history are not disposable. No silent overwrite or deletion.

## Deletion/cascade procedure
- First identify the requested entity, all Prisma relations, object-storage counterparts, audit/provenance obligations, and legal/retention constraints.
- Do not cascade-delete verified artwork, OwnershipRecord history, or AuditLog as a convenience. ArtVault requires immutable provenance and append-only audit.
- For user/account or artwork deletion, determine whether product-approved deletion means hard delete, soft-delete/anonymize, or a restricted cleanup. PRD does not specify a universal cascade policy; stop and ask before destructive behavior.
- If an approved cascade is implemented, enumerate relation-by-relation actions, ensure row/object parity and storage cleanup retryability, and test transaction boundaries and partial failure handling.

## Completion checks
Schema diff reviewed; migration non-destructive and data-compatible; indexes included; Prisma generation and migration checks run; tests cover existing data and integrity invariants; report files/commands/results.