---
name: r2-storage-handler
description: Use when files are uploaded, served, signed, moved, deleted, or when artwork/account deletion affects stored objects.
---

# R2 Storage Handler

## Trigger
Uploads, signed URLs, storage keys, file lifecycle, artwork deletion, or account deletion. The skill name says R2, but PRD/AGENTS specify private storage architecture and opaque keys, not Cloudflare R2 as a locked vendor. Verify current implementation/provider; do not bind ArtVault to R2 absent approval.

## Security and storage invariants
- Artwork images and certificates private by default.
- Opaque storage keys only; never expose raw keys or permanent public URLs.
- Generate short-lived pre-signed URLs only after server-side role/ownership authorization at request time.
- Hash every image/certificate; preserve cryptographic integrity and perceptual hash for artwork images. Detect later tampering when integrity checks/access require it.
- Never log credentials, private URLs, identity-document contents, or sensitive file payloads.
- Validate file type and approved limits; don't invent file-size/resolution/count constraints. PRD currently requires at least one image, no resolution floor; certificate optional.

## Ownership-encoded keys
The brief requests ownership-encoded keys, but AGENTS explicitly requires opaque storage keys and never public URLs. Do not encode personally identifying data, emails, artist names, or public ownership identifiers into keys. If a namespace is useful, use opaque internal IDs/tenantless domain identifiers with least exposure, and keep authorization independent of key secrecy. Confirm repository key convention before changing it.

## Row/object pairing
- Treat Prisma metadata rows and object-store objects as a paired lifecycle.
- Upload: authorize, validate, store private object, compute hashes, persist metadata; define compensating cleanup for orphaned object/row if a step fails.
- Replacement: original artwork assets are immutable once associated with verified records; corrections/additions must preserve historical originals and follow approved addendum semantics.
- Delete: inspect relation graph and retention constraints; no silent cascade of verified artwork, OwnershipRecord provenance, or append-only AuditLog. PRD/AGENTS do not define universal account/artwork hard-delete behavior.
- Object deletion must be idempotent and retryable; track failure so orphan objects or dangling rows can be reconciled. Never claim parity if cleanup failed.

## Full deletion parity procedure
1. Authenticate session; validate request and prove ownership/authorized role.
2. Determine target and enumerate all related database rows, object keys, certificates, derived assets, hashes, and audit/provenance records.
3. Classify each item: retain immutable/provenance/audit, remove only where policy permits, anonymize only with approved policy, or defer pending owner decision.
4. Do not start destructive operations until policy is resolved and a safe plan is approved.
5. Execute database changes transactionally where possible; object store is not part of Prisma transaction, so use durable staged cleanup/outbox/retry and idempotent operations.
6. Confirm row/object parity; record safe audit event; report unresolved deletion failures.
7. Test authorization, partial failure, retries, immutable-original preservation, and no loss of audit/provenance.

## Signed URL checks
Check role/ownership before signing, use short TTL, restrict method/object, and never treat a previously issued URL as permanent authorization. Recheck on every issuance.