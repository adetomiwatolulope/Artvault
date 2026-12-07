# ArtVault — Product Requirements Document

**Version:** 2.0 (Build-Ready — Post-Review)
**Stack:** Next.js (App Router), TypeScript (strict), PostgreSQL, Prisma
**Status:** Ready for engineering. Seven items remain open — see Section 14.

**Change log from v1.0:** This version applies all 13 corrections from the structured PRD review (Skeptic/Author/Engineer/Product Lead/Judge session). Each change below is marked `[REVIEW FIX #n]` where it lands, matching the numbered lapse list from that session.

---

## 1. Product Summary

ArtVault gives every physical artwork a verifiable digital identity. Artists register their work with metadata, images, and optional certificates. The platform tracks ownership history from registration forward, flags likely duplicates or forged claims for human review, and [REVIEW FIX #5] helps buyers and collectors check registered ownership history and flag potential duplicates before a purchase. MVP scope is individual artists and physical artwork only; galleries hold a linked account type but cannot register on an artist's behalf without consent.

## 2. Problem Statement

- Artists have no standard way to prove they created a piece or that they currently own it. A dispute comes down to whoever has the better paper trail, which favors whoever kept records, not whoever is telling the truth.
- Buyers and collectors have no reliable way to check an artwork's ownership history before a purchase. Provenance today is largely word-of-mouth and physical paperwork that can be lost, forged, or simply not travel with the piece.
- Forgery and duplicate-claim fraud are hard to catch early. By the time a forgery surfaces, it may have changed hands multiple times, and the original artist has no record trail to point to.
- Ownership transfers outside a formal gallery or auction sale (private sales, gifts, inheritance) leave no durable record at all, so provenance chains break the first time a piece changes hands informally.
- [REVIEW FIX #13] Severity here is qualitative pending real usage data post-launch. No forgery-rate or dispute-rate baseline exists yet; Section 11's metrics track the platform's own detection accuracy, not confirmed real-world fraud reduction, until post-launch data is available.

## 3. Goals and Non-Goals

| Goals (MVP) | Non-Goals (MVP) |
|---|---|
| Verifiable digital registration for physical artwork | Digital art and NFT registration |
| Immutable ownership and provenance history | Blockchain-based ownership ledger |
| AI-assisted duplicate/forgery flagging, human-decided outcome | AI making a final authenticity ruling |
| Two-party confirmed ownership transfer | Auction house or appraiser integrations |
| Identity-verified artist accounts before first registration | Cross-border legal enforcement of ownership claims |
| Dispute freeze-and-review flow for conflicting claims | Public "stolen/lost" registry (open question — Section 14) |
| Freemium access with paid verification/bulk tiers | Multi-tenant, org-isolated gallery workspaces |

## 4. User Personas

| Persona | Role | Primary Goal | Key Pain Point Solved |
|---|---|---|---|
| Yewande | Artist | Register her work and prove she made it and owns it | No standard, durable proof of authorship or ownership |
| Studio Nine | Gallery | Represent multiple artists' verified inventory to buyers | No shared, trustworthy provenance view across a roster of artists |
| Daniel | Buyer/Collector | Verify a piece's ownership history and check for duplicate-claim flags before buying. [REVIEW FIX #12] May not understand the limits of certificate verification — the product must not assume buyer sophistication here. | No reliable way to check provenance before a purchase |
| Priya | Platform Reviewer | Resolve flagged duplicates and disputed ownership claims | No structured queue or record trail to adjudicate disputes fairly |
| Super Admin | Super Admin | Manage platform-wide configuration and system health | No single administrative view across the platform |

## 5. Functional Requirements

Role-permission matrix:

| Role | Register Artwork | Edit Own Artwork Record | View Any Artwork's Provenance | Initiate/Confirm Transfer | Resolve Disputes | System Config |
|---|---|---|---|---|---|---|
| ARTIST | Yes (own work) | No (addendum only, see PR-ART-005) | Yes | Yes (as current or new owner) | No | No |
| GALLERY | No — submits a `RegistrationRequest`, does not create the `Artwork` row directly (see PR-ART-002) | No | Yes | No | No | No |
| COLLECTOR | No | N/A | Yes | Yes (as new owner) | No | No |
| PLATFORM_REVIEWER | No | No | Yes | No | Yes | No |
| SUPER_ADMIN | No | No | No (system config only, no artwork content access) | No | No | Yes |

### 5.1 Artist & Artwork Registration (ART) — Phase 1, except where noted

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-ART-001 | Identity-verified artist registration | An account cannot register its first artwork until ID document verification returns a passed status |
| PR-ART-002 | [REVIEW FIX #2, #8] **Phase 2.** Gallery-assisted registration requires artist consent, with explicit sequencing | A `GALLERY` account submits a `RegistrationRequest` (not an `Artwork` row) referencing the artist and artwork details. The `ARTIST` reviews and accepts via a `ConsentGrant` linked to that specific `RegistrationRequest`. Only after `ConsentGrant.accepted = true` does the system create the `Artwork` row, owned by the artist's `artistProfileId`. A `GALLERY` account has no code path that creates an `Artwork` row directly. Phase 1 ships artist-only self-registration; this requirement activates in Phase 2. |
| PR-ART-003 | Artwork metadata capture | Every `Artwork` requires title, medium, dimensions, creation date, at least one image, and an optional certificate upload before it can move out of `DRAFT` status |
| PR-ART-004 | System-generated image hash | Every uploaded image is hashed (perceptual + cryptographic) at upload time; the hash is stored and used for duplicate detection (PR-AI-001) |
| PR-ART-005 | Immutable verified records | Once an `Artwork` reaches `VERIFIED` status, its core fields cannot be edited directly; a correction is a new, linked `ArtworkAddendum` row |

### 5.2 Ownership & Provenance (OWN) — Phase 1

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-OWN-001 | Two-party confirmed transfer | A `TransferRequest` requires an explicit accept action from both the current owner and the new owner before `OwnershipRecord` updates; neither party alone can finalize it |
| PR-OWN-002 | [REVIEW FIX #4] Full provenance chain visibility, including disputed artworks | Any user can view the complete, timestamped ownership history of an artwork in `VERIFIED` **or `DISPUTED`** status, including prior `OwnershipRecord` entries. Only `DRAFT` and `PENDING_VERIFICATION` artworks stay hidden from public view. A dispute never hides history from a buyer who needs to see it. |
| PR-OWN-003 | Conflicting claim freeze | If a second `TransferRequest` or ownership claim targets an artwork with a claim already `PENDING`, both are set to `FROZEN` and routed to `PLATFORM_REVIEWER` queue; neither proceeds until resolved |
| PR-OWN-004 | Stale record flagging | The current registered owner can mark their own `OwnershipRecord` as `POSSIBLY_OUTDATED`; a new claimant can then submit a competing claim, which triggers PR-OWN-003's freeze-and-review flow |

### 5.3 Identity & Authenticity Verification (VER) — Phase 1

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-VER-001 | ID document verification gate | [ASSUMPTION] Verification runs through a third-party KYC provider; exact provider and verification level are unconfirmed (Section 14), so the module is built behind a provider-agnostic interface |
| PR-VER-002 | Certificate authenticity is not platform-verified | The platform stores and hashes uploaded certificates but does not claim to verify the issuing authority's legitimacy; the UI must state this explicitly wherever a certificate is displayed, [REVIEW FIX #12] and this disclosure copy must be tested at a non-expert reading level, not just for legal accuracy |
| PR-VER-003 | Reviewer-issued verification badge | A `PLATFORM_REVIEWER` can mark an `Artwork` as `VERIFIED` only after all required metadata, at least one image, and a passed duplicate-check are present |

### 5.4 Dispute Resolution (DIS) — Phase 2

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-DIS-001 | Dispute queue for frozen claims | Every `FROZEN` ownership conflict (PR-OWN-003) creates a `DisputeCase` visible only to `PLATFORM_REVIEWER` and `SUPER_ADMIN` roles, plus the two disputing parties for their own case only |
| PR-DIS-002 | Dispute outcome is recorded, not silently applied | A resolved `DisputeCase` writes a `resolution` field and a `resolvedBy` reviewer ID; the winning claim's `OwnershipRecord` updates only after this resolution record exists |
| PR-DIS-003 | [ASSUMPTION] No public stolen/lost registry at MVP | An artwork can be flagged internally as `DISPUTED` but there is no public-facing "reported stolen" status page; this is flagged pending Section 14's open question |

### 5.5 AI Processing (AI) — Phase 1

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-AI-001 | Duplicate/near-duplicate image flagging | On upload, the new image's hash is compared against existing `ArtworkImage` hashes; a match above the similarity threshold creates a `DuplicateFlag` and blocks auto-verification, routing to `PLATFORM_REVIEWER` |
| PR-AI-002 | AI never issues a final authenticity ruling | `DuplicateFlag` and any AI-generated similarity score are advisory only; only a `PLATFORM_REVIEWER` action can change an `Artwork`'s status |
| PR-AI-003 | [REVIEW FIX #6] Reviewer verdict recorded on every duplicate flag | Every `DuplicateFlag` carries a `reviewerVerdict` field (`PENDING`, `CONFIRMED_MATCH`, `FALSE_POSITIVE`), set by the reviewing `PLATFORM_REVIEWER`. This verdict is what makes duplicate-flag precision (Section 11) measurable — the field does not exist for decoration. |

### 5.6 Billing (BIL) — Phase 3

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-BIL-001 | Freemium tier gating | Basic registration (one artwork, standard metadata) is free; verified certificate issuance, bulk upload, and priority dispute review require an active paid `Subscription` |
| PR-BIL-002 | Per-transfer fee | [ASSUMPTION] A flat fee is charged to the initiating party on each finalized `TransferRequest`; exact amount is unconfirmed (Section 14) so the fee is a configurable value, not hardcoded |
| PR-BIL-003 | [REVIEW FIX #3] Server-side fee computation, locked at request creation | The client never computes or transmits a fee amount. The server computes the authoritative amount and writes it to `TransferRequest.feeAmountKobo` **at creation time**. This value is never recomputed at confirmation — both parties see a stable number for the entire life of the request, even if platform fee settings change while the request is pending. |

### 5.7 Admin & Access Control (ADM) — Phase 1

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-ADM-001 | Role-permission matrix enforcement | Every server action/API route checks session-derived role against the Section 5 matrix before touching data; denial returns 403, never a filtered result |
| PR-ADM-002 | Append-only audit logging | Every artwork record access, ownership change, and dispute action logs user ID, timestamp, target ID, and IP address; no `UPDATE`/`DELETE` path exists to the audit table from any module |

### 5.8 Notifications (NOT) — Phase 1

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| PR-NOT-001 | Transfer and dispute event notifications | Both parties in a `TransferRequest` are notified on each state change; both parties in a `DisputeCase` are notified on resolution |
| PR-NOT-002 | Template-based messaging | Every notification is generated from a versioned template with variable substitution, not a hand-built string per call site |

## 6. AI Processing Pipeline

AI in ArtVault is scoped as **detection and flagging only**. AI never makes a final authenticity or ownership ruling, at MVP or in any planned phase in this document. Every AI output that could affect an artwork's status is a suggestion routed to a human `PLATFORM_REVIEWER`; nothing is auto-applied.

**What the pipeline does (Phase 1):**
- **Image hashing and similarity comparison at upload.** Every uploaded image gets a perceptual hash. New uploads are compared against the existing hash set; matches above a similarity threshold generate a `DuplicateFlag` (PR-AI-001).
- **Reviewer verdict tracking.** Every `DuplicateFlag` is resolved by a reviewer to `CONFIRMED_MATCH` or `FALSE_POSITIVE` (PR-AI-003), which is what makes the duplicate-flag-precision metric in Section 11 real rather than unmeasurable.

**[REVIEW FIX #9] Deferred, not active:** An earlier draft of this section included a "metadata anomaly flagging" feature (matching title/medium/date under a different claimed artist). It has been removed from active scope because it had no backing schema, no requirement ID, and no acceptance criteria — it was prose without an implementation plan. It is now tracked as unspecified future work under Phase 3 (Section 13) and must be fully specified — schema, requirement ID, acceptance criteria — before it re-enters an active section.

**What the pipeline explicitly does not do:** determine whether an artwork is a genuine forgery, rule on a disputed ownership claim, verify the legitimacy of an uploaded certificate's issuing authority, or take any action that changes an `Artwork` or `OwnershipRecord` status without a `PLATFORM_REVIEWER` action in between.

## 7. Technical Requirements

**Architecture**
- Next.js App Router, TypeScript strict mode throughout.
- Business logic lives in `/modules/*` by domain (artists, artworks, ownership, verification, disputes, billing, notifications, ai). Route handlers and Server Components stay thin and call into modules only.
- PostgreSQL via Prisma. Single shared platform, no org-based multi-tenancy — galleries are an account type, not an isolated tenant.

**Security & Data Integrity**
- TLS 1.3 in transit, no exceptions beyond local dev.
- Certificates and images stored privately by default; access only through short-lived, pre-signed URLs generated after a role/ownership check at request time.
- Every image and certificate is hashed at upload time; the hash is compared on any later access to detect tampering.
- Verified `Artwork` and `OwnershipRecord` rows are immutable at the schema level; corrections are new, linked addenda only, matching PR-ART-005.

**Identity Verification**
- [ASSUMPTION] KYC integration is built behind a provider-agnostic interface so the exact vendor (unconfirmed, Section 14) can be swapped without a schema change.

**Performance**
- [REVIEW FIX #7] Provenance history lookups target sub-200ms regardless of chain length, supported by `@@index([artworkId])` on `OwnershipRecord`. If a single artwork's chain exceeds 200 records, the response paginates rather than degrading the full-history response — there is no fixed record-count cap on the guarantee itself.
- Any new query pattern ships with a matching index in the same migration.

## 8. Business Model

Freemium: free basic registration (one artwork, standard metadata, standard image count). Paid tier unlocks verified certificate issuance, bulk upload, and priority dispute review. A flat fee applies per finalized ownership transfer, computed and locked at `TransferRequest` creation (PR-BIL-003).

[ASSUMPTION] Exact pricing for the paid tier and the per-transfer fee is unconfirmed (Section 14). Fee values are stored as configurable platform settings, not hardcoded, so they can be set without a code change once confirmed.

## 9. Risks

| Risk | Category | Mitigation | Ref |
|---|---|---|---|
| Platform record is treated as legally binding when it may only be evidentiary | Legal | Section 14's open question on legal weight must be resolved before any marketing or UI language implies binding legal proof | Section 14, Q1 |
| False-positive duplicate flags block legitimate registrations | Product | Duplicate flags route to human review rather than auto-rejecting; reviewer verdict tracked for precision tuning | PR-AI-002, PR-AI-003 |
| Identity verification friction reduces artist sign-up | Adoption | KYC flow is a one-time gate before first registration, not required per-artwork | PR-ART-001 |
| Conflicting ownership claims left unresolved damage trust | Product | Freeze-and-review flow prevents either party from acting unilaterally while a claim is open | PR-OWN-003 |
| Stolen/forged artwork surfaces with no public flag to warn buyers | Product/Legal | [REVIEW FIX #11] **Unmitigated — accepted risk for MVP, pending Section 14 Q3.** No workaround is in place; this is a known, deliberately deferred gap, not a handled one. | Section 14, Q3 |
| Certificate uploads treated by users as platform-verified authenticity | Trust/Legal | Explicit UI disclosure, tested at a non-expert reading level | PR-VER-002 |
| [REVIEW FIX #7] Reviewer capacity may not keep pace with registration volume | Operational | No mitigation is defined in this document; reviewer staffing is an operational dependency outside product scope, but the Reviewer Queue SLA (Section 11) exists to make understaffing visible early rather than silently discovered | Section 11 |

## 10. Prisma Data Model

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum UserRole {
  ARTIST
  GALLERY
  COLLECTOR
  PLATFORM_REVIEWER
  SUPER_ADMIN
}

enum VerificationStatus {
  PENDING
  PASSED
  FAILED
}

enum ArtworkStatus {
  DRAFT
  PENDING_VERIFICATION
  VERIFIED
  DISPUTED
}

enum TransferStatus {
  PENDING
  ACCEPTED_BY_CURRENT_OWNER
  ACCEPTED_BY_NEW_OWNER
  CONFIRMED
  FROZEN
  CANCELLED
}

enum DisputeStatus {
  OPEN
  UNDER_REVIEW
  RESOLVED
}

// [REVIEW FIX #6] New enum backing PR-AI-003's reviewer verdict requirement
enum DuplicateFlagVerdict {
  PENDING
  CONFIRMED_MATCH
  FALSE_POSITIVE
}

enum SubscriptionTier {
  FREE
  PRO
}

enum PaymentStatus {
  PENDING
  PAID
  FAILED
}

enum NotificationChannel {
  EMAIL
  IN_APP
}

model User {
  id                 String              @id @default(uuid())
  role               UserRole
  email              String              @unique
  passwordHash       String
  verificationStatus VerificationStatus  @default(PENDING)
  // [REVIEW FIX #10] Nullable region field added now so Open Questions 1 and 6
  // can resolve later without a restructuring migration.
  region             String?
  createdAt          DateTime            @default(now())

  artistProfile      ArtistProfile?
  galleryProfile     GalleryProfile?
  ownershipRecords    OwnershipRecord[]
  transfersInitiated  TransferRequest[]  @relation("Initiator")
  auditLogs           AuditLog[]
  notifications       Notification[]
  subscription        Subscription?

  @@index([role])
}

model ArtistProfile {
  id        String   @id @default(uuid())
  userId    String   @unique
  user      User     @relation(fields: [userId], references: [id])
  fullName  String
  bio       String?

  artworks           Artwork[]
  consentsGranted    ConsentGrant[]
  registrationRequestsReceived RegistrationRequest[]

  @@index([userId])
}

model GalleryProfile {
  id        String   @id @default(uuid())
  userId    String   @unique
  user      User     @relation(fields: [userId], references: [id])
  name      String

  consentsReceived        ConsentGrant[]
  registrationRequestsSent RegistrationRequest[]

  @@index([userId])
}

// [REVIEW FIX #2] New model backing the corrected PR-ART-002 flow.
// A GALLERY submits this; it becomes an Artwork only after the linked
// ConsentGrant is accepted.
model RegistrationRequest {
  id               String         @id @default(uuid())
  galleryProfileId String
  galleryProfile   GalleryProfile @relation(fields: [galleryProfileId], references: [id])
  artistProfileId  String
  artistProfile    ArtistProfile  @relation(fields: [artistProfileId], references: [id])
  proposedTitle    String
  proposedMedium   String
  proposedDimensions String
  proposedCreationDate DateTime
  createdAt        DateTime       @default(now())

  consentGrant     ConsentGrant?
  resultingArtwork Artwork?

  @@index([galleryProfileId])
  @@index([artistProfileId])
}

model ConsentGrant {
  id                    String              @id @default(uuid())
  registrationRequestId String              @unique
  registrationRequest   RegistrationRequest @relation(fields: [registrationRequestId], references: [id])
  artistProfileId       String
  artistProfile         ArtistProfile       @relation(fields: [artistProfileId], references: [id])
  galleryProfileId      String
  galleryProfile        GalleryProfile      @relation(fields: [galleryProfileId], references: [id])
  accepted              Boolean             @default(false)
  createdAt             DateTime            @default(now())

  @@index([artistProfileId])
  @@index([galleryProfileId])
}

model Artwork {
  id              String        @id @default(uuid())
  artistProfileId String
  artistProfile   ArtistProfile @relation(fields: [artistProfileId], references: [id])
  // Nullable: set only when this Artwork originated from a gallery-assisted
  // registration (PR-ART-002). Null for artist self-registrations.
  registrationRequestId String?  @unique
  registrationRequest    RegistrationRequest? @relation(fields: [registrationRequestId], references: [id])
  title           String
  medium          String
  dimensions      String
  creationDate    DateTime
  status          ArtworkStatus @default(DRAFT)
  createdAt       DateTime      @default(now())

  images            ArtworkImage[]
  certificates      Certificate[]
  ownershipRecords  OwnershipRecord[]
  transferRequests  TransferRequest[]
  disputeCases      DisputeCase[]
  addenda           ArtworkAddendum[]

  @@index([artistProfileId])
  @@index([status])
}

model ArtworkImage {
  id             String   @id @default(uuid())
  artworkId      String
  artwork        Artwork  @relation(fields: [artworkId], references: [id])
  storageKey     String   // opaque key, never a public URL
  cryptoHash     String
  perceptualHash String
  uploadedAt     DateTime @default(now())

  duplicateFlags        DuplicateFlag[] @relation("SourceImage")
  matchedByDuplicateFlags DuplicateFlag[] @relation("MatchedImage")

  @@index([artworkId])
  @@index([perceptualHash])
}

model Certificate {
  id          String   @id @default(uuid())
  artworkId   String
  artwork     Artwork  @relation(fields: [artworkId], references: [id])
  storageKey  String
  fileHash    String
  uploadedAt  DateTime @default(now())

  @@index([artworkId])
}

model ArtworkAddendum {
  id        String   @id @default(uuid())
  artworkId String
  artwork   Artwork  @relation(fields: [artworkId], references: [id])
  note      String
  createdAt DateTime @default(now())

  @@index([artworkId])
}

model OwnershipRecord {
  id               String   @id @default(uuid())
  artworkId        String
  artwork          Artwork  @relation(fields: [artworkId], references: [id])
  ownerId          String
  owner            User     @relation(fields: [ownerId], references: [id])
  possiblyOutdated Boolean  @default(false)
  startedAt        DateTime @default(now())
  endedAt          DateTime?

  @@index([artworkId])
  @@index([ownerId])
}

model TransferRequest {
  id            String         @id @default(uuid())
  artworkId     String
  artwork       Artwork        @relation(fields: [artworkId], references: [id])
  initiatorId   String
  initiator     User           @relation("Initiator", fields: [initiatorId], references: [id])
  newOwnerEmail String
  status        TransferStatus @default(PENDING)
  // [REVIEW FIX #3] Computed once at creation time and never recomputed.
  // See PR-BIL-003.
  feeAmountKobo Int
  createdAt     DateTime       @default(now())
  confirmedAt   DateTime?

  @@index([artworkId, status])
}

model DuplicateFlag {
  id              String                @id @default(uuid())
  artworkImageId  String
  artworkImage    ArtworkImage          @relation("SourceImage", fields: [artworkImageId], references: [id])
  // [REVIEW FIX #1] Now a proper relation instead of a bare string, so the
  // database enforces referential integrity and Prisma can traverse it.
  matchedImageId  String
  matchedImage    ArtworkImage          @relation("MatchedImage", fields: [matchedImageId], references: [id])
  similarityScore Float
  // [REVIEW FIX #6] Backs PR-AI-003. This is what makes duplicate-flag
  // precision (Section 11) a real, computable metric.
  reviewerVerdict DuplicateFlagVerdict  @default(PENDING)
  reviewedById    String?
  createdAt       DateTime              @default(now())
  reviewedAt      DateTime?

  @@index([artworkImageId])
  @@index([matchedImageId])
  @@index([reviewerVerdict])
}

model DisputeCase {
  id           String        @id @default(uuid())
  artworkId    String
  artwork      Artwork       @relation(fields: [artworkId], references: [id])
  status       DisputeStatus @default(OPEN)
  resolution   String?
  resolvedById String?
  createdAt    DateTime      @default(now())
  resolvedAt   DateTime?

  @@index([artworkId])
  @@index([status])
}

model Subscription {
  id        String           @id @default(uuid())
  userId    String           @unique
  user      User             @relation(fields: [userId], references: [id])
  tier      SubscriptionTier @default(FREE)
  startedAt DateTime         @default(now())
  endsAt    DateTime?

  @@index([tier])
}

model Payment {
  id         String        @id @default(uuid())
  userId     String
  amountKobo Int
  paymentRef String        @unique
  status     PaymentStatus @default(PENDING)
  createdAt  DateTime      @default(now())

  @@index([userId])
  @@index([status])
}

model Notification {
  id        String              @id @default(uuid())
  userId    String
  user      User                @relation(fields: [userId], references: [id])
  channel   NotificationChannel
  template  String
  sentAt    DateTime?
  createdAt DateTime            @default(now())

  @@index([userId])
}

model AuditLog {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  action    String
  targetId  String
  ipAddress String
  createdAt DateTime @default(now())

  @@index([userId])
  @@index([targetId])
}
```

## 11. Success Metrics

- **Registration completion rate:** percentage of `DRAFT` artworks that reach `VERIFIED` status within 7 days.
- **Duplicate flag precision:** percentage of `DuplicateFlag` entries with `reviewerVerdict = CONFIRMED_MATCH` out of all non-`PENDING` verdicts — [REVIEW FIX #6] now computable directly from the schema, not an aspirational metric with no backing field.
- **Transfer completion time:** median time from `TransferRequest` creation to `CONFIRMED` status.
- **Dispute resolution time:** median time from `DisputeCase` creation to `RESOLVED` status.
- **[REVIEW FIX #7] Reviewer queue SLA:** 90% of `PENDING_VERIFICATION` artworks reviewed within 48 hours. This metric exists specifically so reviewer under-staffing surfaces early as a measured gap, not a silently discovered one.
- [ASSUMPTION] **Year 1 targets:** 5,000 registered artworks, 500 verified artist accounts, 300 completed ownership transfers, 90% dispute resolution within 14 days. Flagged as placeholder planning figures because exact Year 1 numeric targets are an open question (Section 14). These targets are not yet checked against reviewer staffing capacity — see the Reviewer Queue SLA above and the operational risk in Section 9.

## 12. Assumptions

All items below are working defaults chosen to keep engineering unblocked. None are final decisions — each traces to an open question in Section 14 or is a natural extension flagged in-line where it appears.

- [ASSUMPTION] KYC provider and verification level are unconfirmed; identity verification is built behind a provider-agnostic interface (Section 5.3, 7).
- [ASSUMPTION] No public "stolen/lost" registry ships at MVP; disputed status is internal-only pending Section 14's open question, though it is now visible to any viewer of that artwork's provenance per PR-OWN-002 (PR-DIS-003).
- [ASSUMPTION] Minimum image count and resolution/quality bar per artwork are unconfirmed; MVP requires at least one image with no enforced resolution floor until this is decided (PR-ART-003).
- [ASSUMPTION] Paid tier pricing and per-transfer fee amounts are unconfirmed; both are stored as configurable platform settings, not hardcoded (Section 8, PR-BIL-002).
- [ASSUMPTION] Launch country/region and any region-specific legal copyright standard are unconfirmed; no region-specific compliance logic is built into MVP, though the schema now holds an optional `region` field on `User` so this can resolve later without a migration (Section 14, Section 10).
- [ASSUMPTION] Year 1 numeric targets (5,000 artworks / 500 artists / 300 transfers / 90% 14-day dispute resolution) are placeholder figures for planning only, not yet validated against reviewer capacity (Section 11).
- [REVIEW FIX #9] "Metadata anomaly flagging" is no longer an active-scope assumption. It has been demoted to unspecified future work under Phase 3 (Section 6, Section 13) because it previously had no schema, requirement ID, or acceptance criteria.

## 13. Phased Roadmap

**Phase 1 — Core Registration & Ownership**
Identity-verified artist self-registration (artist-only; gallery-assisted registration is Phase 2, see PR-ART-002), artwork registration with metadata/images/certificates, image hashing and duplicate detection with reviewer verdict tracking, immutable verified records, two-party confirmed ownership transfer, provenance visibility for both verified and disputed artworks.

**Phase 2 — Dispute Resolution & Gallery Accounts**
Freeze-and-review flow for conflicting claims, `PLATFORM_REVIEWER` dispute queue, gallery `RegistrationRequest` + `ConsentGrant` flow (PR-ART-002) goes live.

**Phase 3 — Monetization & AI Assist**
Freemium tier rollout (verified certificates, bulk upload, priority review), per-transfer fee billing locked at request creation, and — pending full specification of schema, requirement ID, and acceptance criteria — a possible metadata anomaly flagging feature.

**Phase 4 — Trust & Scale Readiness**
Resolution of legal-weight and stolen/lost-registry open questions, region-specific compliance work if a second launch market is confirmed (using the `region` field added in Phase 1's schema), evaluation of a public disputed-status page.

## 14. Open Questions

These remain unresolved. Working assumptions above unblock engineering but should not be read as decisions.

1. **Legal weight** — Is ArtVault a legally binding ownership registry, or a supporting record used as evidence in a dispute? No working assumption made; this changes the liability model and needs a direct answer.
2. **Identity verification provider** — Which KYC provider and verification level, and does it vary by country? (Working assumption: provider-agnostic interface, Section 5.3.)
3. **Stolen/lost status** — Does ArtVault need a formal "reported stolen or lost" status, and if so, is it shared publicly? (Working assumption: internal-only for MVP, visible within provenance history, PR-DIS-003 and PR-OWN-002.)
4. **Image requirements** — Minimum image count per artwork and quality/resolution bar. (Working assumption: at least one image, no resolution floor, PR-ART-003.)
5. **Pricing** — Exact pricing for the paid tier and the per-transfer fee. (Working assumption: configurable platform settings, Section 8.)
6. **Launch region** — Which country or region launches first, and does the proof-of-ownership model need to meet a specific legal copyright standard there? No working assumption made; flagged as fully open. Schema now holds a nullable `region` field on `User` to avoid a future migration once this is decided.
7. **Year 1 numeric targets** — Confirmed targets for artworks registered, transfers completed, disputes resolved, and artist retention, checked against realistic reviewer staffing capacity. (Working placeholder: Section 11.)
