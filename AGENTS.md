# AGENTS.md — ArtVault

> **MANDATORY INSTRUCTIONS FOR ALL AI CODING AGENTS**
>
> This document defines the engineering rules, architectural boundaries, business constraints, security requirements, and development behaviour for ArtVault.
>
> These instructions are mandatory. Do not treat them as suggestions.
>
> When implementing a feature, follow this document and the authoritative Product Requirements Document (PRD). A feature is not considered correctly implemented if it violates any rule below, even when the application builds and runs successfully.

---

# 1. WHAT IS THIS PROJECT?

## 1.1 Project identity

You are building **ArtVault**, a digital artwork registration, ownership verification, and provenance management platform.

ArtVault gives physical artworks a verifiable digital identity. Artists can register their work, upload images and supporting certificates, and establish a durable record of ownership.

The platform also enables buyers and collectors to inspect artwork ownership histories and identify potential duplicate claims before purchasing.

ArtVault uses AI-assisted image comparison to identify possible duplicates. All authenticity and ownership decisions remain under human control.

## 1.2 Intended users

Build the application around these five account roles:

1. **ARTIST:** Registers original physical artwork, manages permitted artwork records, and participates in ownership transfers.
2. **GALLERY:** Represents artists and their inventory. Gallery-assisted registration is a later-phase capability requiring artist consent.
3. **COLLECTOR:** Examines artwork provenance and participates in ownership transfers.
4. **PLATFORM_REVIEWER:** Reviews artwork verification submissions, duplicate flags, and disputes.
5. **SUPER_ADMIN:** Manages platform-wide configuration and system health without accessing artwork content.

Never assume that two roles have identical permissions.

## 1.3 Version and implementation scope

The authoritative product specification is:

**ArtVault PRD v2.0 — Build-Ready (Post-Review).**

The initial implementation target is:

**Phase 1 — Core Registration & Ownership.**

Phase 1 includes:

- Artist account registration and identity verification.
- Artist-only artwork self-registration.
- Artwork metadata and image uploads.
- Optional certificate uploads.
- Cryptographic and perceptual image hashing.
- Duplicate-image detection and reviewer verdict tracking.
- Immutable verified artwork records.
- Two-party ownership transfers.
- Timestamped provenance histories.
- Identity and role-based access control.
- Append-only audit logging.
- Notifications using versioned templates.

### Phase boundaries

Respect the following implementation sequence.

| Phase | Scope | Instruction |
|---|---|---|
| Phase 1 | Core registration and ownership | Build now |
| Phase 2 | Dispute resolution and gallery-assisted registration | Do not implement unless explicitly authorized |
| Phase 3 | Monetization and additional AI capabilities | Do not implement unless explicitly authorized |
| Phase 4 | Legal, regional compliance and expanded trust capabilities | Do not implement unless explicitly authorized |

Do not build future-phase functionality merely because its data model or business description appears in the PRD.

The presence of a model or enum in the PRD does not authorize implementing every associated workflow immediately.

## 1.4 Source of truth

Use the following authority order:

1. This `AGENTS.md` for mandatory engineering behaviour and locked implementation decisions.
2. ArtVault PRD v2.0 for product requirements, acceptance criteria, business rules, and phase scope.
3. Explicit, subsequently approved instructions from the project owner.

Do not silently modify the PRD's requirements.

If this file and the PRD appear to conflict, stop and request clarification unless this document explicitly identifies an authorized override.

**Authorized override:** Flutterwave is the required payment provider. This decision supersedes the PRD's unspecified payment-provider choice.

---

# 2. WHAT IS LOCKED?

The following technical and architectural decisions are fixed.

You must not replace, migrate, swap, or independently improve them.

## 2.1 Technology stack

| Component | Locked technology |
|---|---|
| Web framework | Next.js |
| Application architecture | Next.js App Router |
| Programming language | TypeScript |
| Type safety | TypeScript strict mode |
| Database | PostgreSQL |
| ORM | Prisma |
| Payment provider | Flutterwave |
| Database schema | PRD Section 10 |
| Business logic architecture | Domain-based modules |

Do not introduce an alternative framework, programming language, database, ORM, or payment provider.

Do not migrate to MongoDB, Firebase, Supabase, Drizzle, Laravel, Django, React Native, or another replacement without explicit authorization.

Do not replace Flutterwave with Stripe, Paystack, or another payment provider.

## 2.2 PostgreSQL and Prisma

PostgreSQL is the primary relational database.

Prisma is the required database access and schema management layer.

Follow the data model defined in PRD Section 10.

Preserve the existing:

- Model names.
- Field names.
- Field types.
- Enum names and values.
- Relationships.
- Unique constraints.
- Indexes.
- Ownership relationships.
- Financial integer fields.

Do not casually rename, remove, restructure, or reinterpret existing database fields.

In particular, preserve the following financial fields:

- `TransferRequest.feeAmountKobo`
- `Payment.amountKobo`
- `Payment.paymentRef`
- `Payment.status`

All database migrations must be intentional, reviewable, and compatible with the existing data model.

Never modify the production database schema manually outside the established Prisma migration process.

Do not reset, drop, or destroy existing database data to solve an implementation problem.

## 2.3 Payment integration: Flutterwave

Flutterwave is the exclusive payment provider for ArtVault.

When Phase 3 billing is authorized:

- Integrate payments through Flutterwave.
- Keep payment credentials on the server.
- Never expose secret credentials in browser code.
- Never allow the client to determine the authoritative payment amount.
- Keep payment-provider communication inside a dedicated billing integration boundary.
- Preserve ArtVault's internal payment records independently of provider-specific implementation details.
- Do not introduce another payment gateway as a fallback or alternative.
- Do not mark a payment as successful based solely on a client-side redirect or client-submitted status.

Use Flutterwave's official documentation for provider-specific integration details.

Do not activate payment workflows in Phase 1 unless explicitly authorized.

## 2.4 Domain-based architecture

Business logic must live inside `/modules/*`.

The required business domains are:

- Artists
- Artworks
- Ownership
- Verification
- Disputes
- Billing
- Notifications
- AI

Route handlers, API endpoints, and Server Components stay thin and delegate business operations to domain modules.

Do not place business rules directly inside UI components or route handlers.

## 2.5 Identity verification provider

The KYC provider has not been selected in the PRD.

Build identity verification behind a provider-agnostic interface.

Do not hardcode an assumed KYC vendor.

Do not restructure the database around an unapproved KYC provider.

The provider can be selected later without rewriting the identity verification domain.

## 2.6 Database tenancy

ArtVault uses one shared platform database.

Galleries are account types, not isolated tenants.

Do not introduce organization-based database isolation or multi-tenant infrastructure.

Enforce permissions through the defined user roles and relationships.

## 2.7 Storage and security architecture

Artwork images and certificates must be stored privately by default.

Use opaque storage keys rather than publicly exposed file URLs.

Generate short-lived, pre-signed access URLs only after the appropriate role and ownership checks.

Do not expose private storage locations or credentials to the browser.

---

# 3. WHAT MUST NEVER HAPPEN?

**EVERY RULE IN THIS SECTION IS A HARD REQUIREMENT.**

Breaking any rule below means the task has **FAILED**, even if the application builds, runs, and appears to work.

These are business, financial, security, privacy, and data-integrity constraints.

## 3.1 Artist identity and registration

### Rule 1 — Identity verification before first registration

(PR-ART-001)

Never allow an account to register its first artwork unless its identity document verification status is `PASSED`.

Enforce this on the server.

Do not rely on disabled buttons or frontend validation as the security mechanism.

Identity verification is a one-time gate before the first artwork registration, not a requirement for every subsequent artwork.

### Rule 2 — Artist ownership of artwork registration

(PR-ART-002)

During Phase 1, allow only artists to self-register artwork.

Never allow a GALLERY account to create an `Artwork` record directly.

Gallery-assisted registration belongs to Phase 2.

When Phase 2 is explicitly authorized, enforce this sequence:

1. The gallery creates a `RegistrationRequest`.
2. The request references the intended artist.
3. The artist reviews that specific request.
4. The artist grants consent through its linked `ConsentGrant`.
5. The system confirms `ConsentGrant.accepted = true`.
6. Only then may the system create the `Artwork` record.
7. The resulting artwork must belong to the artist's `artistProfileId`.

Never bypass this consent sequence.

### Rule 3 — Required artwork metadata

(PR-ART-003)

Never allow an artwork to move out of `DRAFT` without:

- A title.
- A medium.
- Dimensions.
- Creation date.
- At least one image.

A certificate upload is optional.

Do not invent an image resolution requirement or minimum image count beyond the PRD's stated requirement.

## 3.2 Immutable records and provenance

### Rule 4 — Verified artwork records are immutable

(PR-ART-005)

Once an artwork reaches `VERIFIED`, never directly edit its core fields.

Do not create update endpoints, administrative shortcuts, or database operations that bypass this restriction.

Corrections must create a new, linked `ArtworkAddendum` record.

Preserve the original verified record.

### Rule 5 — Ownership and provenance history must remain intact

(PR-OWN-002)

Never delete, overwrite, or silently replace historical ownership records.

Preserve the complete, timestamped provenance chain.

Users must be able to view the full ownership history of artworks in:

- `VERIFIED`
- `DISPUTED`

Only these statuses remain hidden from public provenance viewing:

- `DRAFT`
- `PENDING_VERIFICATION`

Never hide an artwork's historical provenance simply because it enters a disputed state.

### Rule 6 — Ownership transfers require two-party confirmation

(PR-OWN-001)

Never finalize an ownership transfer based on one party's approval.

Both the current owner and the proposed new owner must explicitly accept the transfer.

Only after both confirmations may the system update the authoritative ownership record and mark the transfer `CONFIRMED`.

Never allow an administrator, artist, collector, or automated process to bypass the two-party requirement.

### Rule 7 — Conflicting ownership claims must freeze

(PR-OWN-003, PR-OWN-004)

When a second ownership claim or transfer request targets an artwork that already has a pending claim:

1. Set both conflicting claims to `FROZEN`.
2. Route the conflict to the appropriate reviewer workflow.
3. Prevent either claim from progressing independently.
4. Do not update ownership while the conflict remains unresolved.

A current owner may mark their ownership record `POSSIBLY_OUTDATED`.

A competing claimant may then submit a claim, which must trigger the same freeze-and-review protection.

Never resolve a conflicting ownership claim automatically.

## 3.3 Verification and AI restrictions

### Rule 8 — AI must never make final authenticity decisions

(PR-AI-001, PR-AI-002)

AI is strictly a detection and flagging mechanism.

Never allow AI to:

- Declare an artwork authentic.
- Declare an artwork forged.
- Make a final ownership decision.
- Resolve an ownership dispute.
- Automatically change artwork status.
- Automatically approve or reject an artwork as authentic.

AI-generated similarity scores are advisory only.

Only an authorized `PLATFORM_REVIEWER` may make the relevant verification decision.

### Rule 9 — Duplicate flags require human review

(PR-AI-001, PR-AI-003)

Hash every uploaded artwork image using:

- A cryptographic hash.
- A perceptual hash.

Compare new image hashes against existing artwork image hashes.

When a similarity match exceeds the configured threshold:

1. Create a `DuplicateFlag`.
2. Prevent automatic verification.
3. Route the flag to a `PLATFORM_REVIEWER`.
4. Preserve the similarity score.
5. Record the reviewer's verdict.

Every duplicate flag must carry a `reviewerVerdict`:

- `PENDING`
- `CONFIRMED_MATCH`
- `FALSE_POSITIVE`

Never treat an unreviewed duplicate flag as a final finding.

Never silently discard a duplicate flag.

### Rule 10 — Only qualified reviewers can verify artwork

(PR-VER-003)

Never allow an artwork to become `VERIFIED` until all of the following are true:

- Required metadata is complete.
- At least one image exists.
- The duplicate check has passed.
- An authorized `PLATFORM_REVIEWER` explicitly approves verification.

Never expose an unrestricted verification action to artists, galleries, collectors, or super administrators.

### Rule 11 — Never misrepresent certificate verification

(PR-VER-002)

The platform may store and hash uploaded certificates.

However, ArtVault does not verify the legitimacy of the certificate-issuing authority.

Never display wording that implies ArtVault has independently verified the issuing authority.

Display an explicit disclosure wherever a certificate is displayed.

The disclosure must be understandable to a non-expert user.

Do not rely on legal terminology that ordinary buyers may misunderstand.

## 3.4 Dispute and reviewer protection

### Rule 12 — Restrict dispute-case access

(PR-DIS-001)

When Phase 2 is authorized, restrict dispute-case visibility to:

- `PLATFORM_REVIEWER`
- `SUPER_ADMIN`
- The two disputing parties, but only for their own dispute case.

Never expose one user's dispute details to unrelated users.

Never expose the dispute queue publicly.

### Rule 13 — Record dispute outcomes before changing ownership

(PR-DIS-002)

A dispute must have a recorded resolution and a reviewer identity.

Never update the winning ownership record before the resolution record exists.

Never silently apply a dispute decision without preserving its history.

### Rule 14 — No public stolen/lost registry in MVP

(PR-DIS-003)

Do not create a public stolen/lost artwork registry during MVP.

The absence of this feature is an explicitly accepted product limitation.

An artwork may carry the internal `DISPUTED` status, and its provenance must remain visible as required by PR-OWN-002.

Do not invent a public reported-stolen page or status.

## 3.5 Financial protection

### Rule 15 — Never let the client calculate authoritative fees

(PR-BIL-002, PR-BIL-003)

When billing is authorized, the server must calculate the authoritative transfer fee.

The client must never calculate or submit the authoritative fee amount.

The server must write the computed amount into:

`TransferRequest.feeAmountKobo`

at the time the transfer request is created.

### Rule 16 — Lock transfer fees at creation

(PR-BIL-003)

Never recompute a transfer fee when a transfer is confirmed.

The fee stored at request creation must remain unchanged throughout the request's lifetime.

Changes to platform fee settings must not affect existing pending requests.

Both parties must see the same locked fee amount.

### Rule 17 — Store money as whole-number minor units

(PR-BIL-003 and PRD Section 10)

Store financial amounts as integer minor currency units.

For the existing Nigerian kobo-denominated fields, use whole-number kobo values.

Never use floating-point numbers or decimal arithmetic for authoritative monetary storage.

Never introduce a client-controlled payment amount.

### Rule 18 — Enforce subscription restrictions

(PR-BIL-001)

When Phase 3 is authorized:

- Basic registration must remain free within the defined free-tier limits.
- Verified certificate issuance requires an active paid subscription.
- Bulk upload requires an active paid subscription.
- Priority dispute review requires an active paid subscription.

Never grant paid-tier capabilities based solely on frontend state or an unverified payment response.

### Rule 19 — Flutterwave payment integrity

When Phase 3 billing is authorized:

- Use Flutterwave as the exclusive payment gateway.
- Keep secret keys and payment credentials server-side.
- Never expose secret keys in frontend code, browser bundles, or public environment variables.
- Never trust a client redirect as proof of payment.
- Never mark an internal payment `PAID` without the required server-side payment confirmation.
- Preserve the authoritative amount and internal payment reference.
- Do not introduce a second gateway or an automatic fallback to another provider.

Do not implement this payment workflow during Phase 1 without authorization.

## 3.6 Security and permissions

### Rule 20 — Enforce permissions on the server

(PR-ADM-001)

Every server action and API route must derive the user's role from the authenticated server-side session.

Check permissions against the PRD Section 5 role-permission matrix before accessing or modifying protected data.

Never trust a role supplied by the client.

Never rely exclusively on frontend authorization.

When access is denied, return HTTP `403`.

Do not silently return filtered data as a substitute for an authorization denial.

The following permission boundaries are mandatory:

| Role | Restrictions |
|---|---|
| ARTIST | Register own work; cannot directly edit verified artwork core fields |
| GALLERY | Cannot directly create artwork records or register for artists |
| COLLECTOR | Cannot register artwork or resolve disputes |
| PLATFORM_REVIEWER | Cannot register artwork, initiate transfers, or change system configuration |
| SUPER_ADMIN | System configuration only; no artwork content access |

A user's role must never grant permissions outside its defined responsibilities.

### Rule 21 — Protect private images and certificates

(PRD Section 7)

Store uploaded artwork images and certificates privately by default.

Never expose opaque storage keys as public URLs.

Generate short-lived pre-signed URLs only after a server-side authorization check.

Check the user's role and ownership permissions at the time of access.

Never make certificates or original artwork files publicly accessible through unrestricted permanent URLs.

### Rule 22 — Detect file tampering

(PRD Section 7)

Hash every uploaded image and certificate.

Compare the stored hash against the file's hash whenever a later access or integrity check requires it.

Never silently accept a mismatch as an intact file.

### Rule 23 — Use TLS 1.3

(PRD Section 7)

Require TLS 1.3 for data in transit.

The only exception is local development.

Never weaken transport security in production.

### Rule 24 — Maintain append-only audit logs

(PR-ADM-002)

Log:

- User ID.
- Timestamp.
- Target ID.
- IP address.
- Relevant action.

Audit the following operations:

- Artwork record access.
- Ownership changes.
- Dispute actions.

The audit log must be append-only.

Never create an `UPDATE` or `DELETE` path to the audit table from any application module.

Never allow users, administrators, or background processes to silently rewrite audit history.

## 3.7 Notifications and data protection

### Rule 25 — Notify all relevant transfer participants

(PR-NOT-001)

Notify both parties whenever a transfer request changes state.

When dispute resolution is implemented, notify both disputing parties when their case is resolved.

Never notify only one participant when the requirement calls for both.

### Rule 26 — Use versioned notification templates

(PR-NOT-002)

Generate every notification from a versioned template with variable substitution.

Never construct ad hoc notification strings separately at individual call sites.

Keep notification content consistent and maintainable.

## 3.8 Performance and database integrity

### Rule 27 — Preserve provenance lookup performance

(PRD Section 7)

Target sub-200ms provenance history lookups regardless of chain length.

Preserve the Prisma index:

`@@index([artworkId])`

on `OwnershipRecord`.

If an ownership chain exceeds 200 records, paginate the response rather than imposing a fixed record-count cap.

Do not silently truncate provenance history.

### Rule 28 — Index new query patterns

(PRD Section 7)

Whenever you introduce a new database query pattern, provide its matching database index in the same migration.

Do not ship a new query pattern without considering its indexing requirements.

### Rule 29 — Preserve database-level immutability

(PR-ART-005, PRD Section 7)

Verified `Artwork` and `OwnershipRecord` records must remain immutable at the database/schema enforcement level.

Do not rely only on UI restrictions.

Corrections must follow the linked-addendum approach for verified artwork records.

### Rule 30 — Never fabricate product behaviour

(PRD Sections 3, 6, 12, 13 and 14)

Do not invent:

- Legal guarantees.
- Public stolen/lost registry behaviour.
- Unapproved AI capabilities.
- Unconfirmed KYC provider requirements.
- Unconfirmed launch-country compliance requirements.
- Unconfirmed pricing.
- Unconfirmed transfer fees.
- Unapproved gallery workflows.
- Unspecified metadata anomaly detection.

Keep unresolved assumptions configurable or isolated where appropriate.

Do not present assumptions as finalized business decisions.

---

# 4. HOW IS THE WORK ARRANGED?

## 4.1 Required project structure

Organize the project using the following structure.

```text
artvault/
│
├── AGENTS.md
├── README.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── next.config.ts
├── eslint.config.mjs
├── .env.example
├── .gitignore
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── public/
│   ├── images/
│   ├── icons/
│   └── fonts/
│
├── src/
│   │
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   │
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   └── verification/
│   │   │
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/
│   │   │   ├── artworks/
│   │   │   ├── ownership/
│   │   │   └── settings/
│   │   │
│   │   ├── artwork/
│   │   │   └── [id]/
│   │   │
│   │   ├── api/
│   │   │   └── ...
│   │   │
│   │   └── not-found.tsx
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── forms/
│   │   └── shared/
│   │
│   ├── modules/
│   │   │
│   │   ├── artists/
│   │   │   ├── actions/
│   │   │   ├── services/
│   │   │   ├── schemas/
│   │   │   ├── types/
│   │   │   └── index.ts
│   │   │
│   │   ├── artworks/
│   │   │   ├── actions/
│   │   │   ├── services/
│   │   │   ├── schemas/
│   │   │   ├── repositories/
│   │   │   ├── types/
│   │   │   └── index.ts
│   │   │
│   │   ├── ownership/
│   │   │   ├── actions/
│   │   │   ├── services/
│   │   │   ├── schemas/
│   │   │   ├── repositories/
│   │   │   ├── types/
│   │   │   └── index.ts
│   │   │
│   │   ├── verification/
│   │   │   ├── actions/
│   │   │   ├── services/
│   │   │   ├── providers/
│   │   │   ├── schemas/
│   │   │   └── index.ts
│   │   │
│   │   ├── disputes/
│   │   │   ├── actions/
│   │   │   ├── services/
│   │   │   └── index.ts
│   │   │
│   │   ├── billing/
│   │   │   ├── actions/
│   │   │   ├── services/
│   │   │   ├── providers/
│   │   │   │   └── flutterwave/
│   │   │   ├── schemas/
│   │   │   └── index.ts
│   │   │
│   │   ├── notifications/
│   │   │   ├── services/
│   │   │   ├── templates/
│   │   │   └── index.ts
│   │   │
│   │   └── ai/
│   │       ├── services/
│   │       ├── hashing/
│   │       ├── similarity/
│   │       └── index.ts
│   │
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth/
│   │   ├── security/
│   │   ├── storage/
│   │   ├── validation/
│   │   ├── constants/
│   │   └── utils/
│   │
│   ├── hooks/
│   │
│   ├── types/
│   │
│   └── config/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── security/
│   └── e2e/
│
└── docs/
    ├── architecture/
    └── decisions/
```

This is the recommended organizational structure, not permission to implement every listed module immediately.

Create only the modules and workflows required by the currently authorized phase.

## 4.2 Responsibility boundaries

### `src/app/`

Contains Next.js routes, layouts, pages, and API route handlers.

Responsibilities:

- Route composition.
- Page rendering.
- Request handling.
- Calling domain modules.
- Returning appropriate HTTP responses.

Do not put complex business logic here.

### `src/modules/`

Contains all business logic.

Each module owns its domain-specific:

- Business rules.
- Services.
- Validation schemas.
- Domain types.
- Repository operations.
- Server actions where appropriate.

Keep domain boundaries clear.

### `src/components/`

Contains reusable presentation components.

Components must not directly perform database operations.

Components must not independently enforce business authorization.

### `src/lib/`

Contains shared infrastructure.

Examples:

- Prisma client initialization.
- Authentication helpers.
- Security utilities.
- Storage integrations.
- Shared validation.
- Constants.

Do not turn this folder into a dumping ground for unrelated business logic.

### `prisma/`

Contains the authoritative Prisma schema, migrations, and approved seed data.

Never put application business logic in Prisma migration files.

### `tests/`

Contains automated tests.

Keep unit, integration, security, and end-to-end tests organized separately.

## 4.3 Domain isolation

Maintain clear separation between these responsibilities:

- Artist registration must not own ownership-transfer logic.
- Ownership management must not independently decide artwork authenticity.
- AI processing must not directly approve artwork.
- Verification must not bypass reviewer authorization.
- Billing must not be embedded in artwork UI components.
- Notification delivery must not contain unrelated business decisions.
- Administrative configuration must not grant access to private artwork content.

Use explicit module interfaces when one domain needs another domain's functionality.

Do not create circular dependencies.

## 4.4 Transaction boundaries

Use database transactions whenever multiple related database changes must succeed or fail together.

Examples:

- Confirming an ownership transfer.
- Creating related ownership records.
- Creating a duplicate flag and its associated review state.
- Applying a recorded dispute resolution.

Do not leave partially completed business operations.

Enforce important invariants at the database level wherever possible.

---

# 5. HOW SHOULD THE CODE LOOK?

## 5.1 General coding principles

Write code that is:

- Clean.
- Readable.
- Maintainable.
- Modular.
- Strictly typed.
- Secure.
- Testable.
- Consistent.
- Suitable for production.

Prefer straightforward implementations over clever abstractions.

Do not optimize for fewer lines of code at the expense of clarity.

Do not create unnecessarily complicated abstractions.

## 5.2 Runtime and dependency versions

Use supported Long-Term Support (LTS) releases wherever an LTS release is available.

Use a supported Node.js LTS runtime.

Use compatible, stable versions of Next.js, TypeScript, Prisma, and their dependencies.

Do not use deprecated APIs.

Do not introduce experimental dependencies without explicit approval.

Pin dependency versions through the project's package manifest and preserve the package lockfile.

Never upgrade major dependencies casually.

Before introducing a new dependency, determine whether the existing stack already provides the required functionality.

## 5.3 TypeScript rules

Use TypeScript strict mode throughout the application.

Never use `any` as a shortcut around type safety.

Prefer:

- Explicit interfaces.
- Clear domain types.
- Typed function arguments.
- Typed return values.
- Discriminated unions where appropriate.
- Narrowing and validation for external input.

Validate all untrusted data at system boundaries.

Do not assume that browser-submitted values are valid because the UI generated them.

## 5.4 Naming conventions

Use consistent naming.

| Item | Convention |
|---|---|
| Components | PascalCase |
| Functions | camelCase |
| Variables | camelCase |
| Constants | UPPER_SNAKE_CASE where appropriate |
| Types and interfaces | PascalCase |
| Database models | Prisma model naming from PRD |
| Database enums | Preserve PRD names |
| Files | Follow the established domain and component conventions |

Use descriptive names.

Avoid meaningless names such as `data1`, `temp2`, `thing`, or `handleStuff`.

## 5.5 React and Next.js rules

Use the Next.js App Router.

Prefer Server Components when client-side interaction is not required.

Use Client Components only when necessary for interactive functionality.

Keep client-side JavaScript small.

Never expose:

- Database credentials.
- Private API keys.
- Payment secrets.
- Internal authorization logic.
- Sensitive user data.

Use server-side operations for protected business actions.

Do not move sensitive business logic into browser components.

## 5.6 Database coding standards

Use Prisma for application database operations.

Do not use raw SQL as the default database access method.

Use raw SQL only when there is a clearly justified technical requirement and the operation preserves all existing security and integrity rules.

Use explicit database transactions for multi-step operations.

Avoid unnecessary database queries.

Avoid N+1 query patterns.

Use pagination for potentially large datasets.

Always consider the required indexes.

Never silently discard historical data.

## 5.7 Error handling

Handle errors explicitly.

Never silently swallow exceptions.

Return useful, safe error messages.

Never expose:

- Database internals.
- Stack traces.
- Secret credentials.
- Private storage keys.
- Sensitive authentication information.

Log technical details securely on the server.

Do not use generic success responses when an operation has failed.

## 5.8 Validation

Validate data on the server.

Use shared schemas where practical.

Validate:

- User input.
- Artwork metadata.
- File types.
- File sizes according to approved limits.
- Transfer requests.
- Ownership actions.
- Role permissions.
- Payment-related input when billing is authorized.

Never trust frontend validation alone.

Do not invent unapproved file size, resolution, or image-count restrictions.

## 5.9 Testing standards

Write tests for business-critical behaviour.

Prioritize tests covering:

- Role permissions.
- Artist identity verification gates.
- Artwork registration.
- Immutable verified records.
- Ownership transfer confirmation.
- Conflicting ownership claims.
- Image hashing.
- Duplicate detection.
- Reviewer-only verification.
- Provenance visibility.
- Private file access.
- Audit logging.

Test negative scenarios, not just successful operations.

For example, verify that a collector cannot register artwork and that an artist cannot directly edit verified artwork core fields.

## 5.10 Security standards

Follow secure development practices.

Never:

- Commit `.env` files containing real credentials.
- Expose secret environment variables to the browser.
- Trust client-provided user roles.
- Trust client-provided payment amounts.
- Expose private storage URLs permanently.
- Disable authorization to make a feature work.
- Remove security checks to simplify testing.
- Log passwords, secret keys, or sensitive identity documents.

Keep `.env.example` updated with variable names and placeholder values only.

## 5.11 Code comments and documentation

Write comments to explain important decisions and non-obvious behaviour.

Do not add comments that simply repeat the code.

Document complex business rules and architectural decisions.

When changing a business rule, update the relevant tests and technical documentation.

Never change a PRD requirement silently.

## 5.12 User interface standards

Build a consistent, professional interface appropriate for an artwork provenance platform.

Prioritize:

- Clear navigation.
- Understandable user feedback.
- Accessible forms.
- Responsive layouts.
- Clear loading and error states.
- Understandable verification indicators.
- Clear ownership and provenance histories.
- Plain-language certificate disclosures.

Never imply that an AI similarity result is a final authenticity verdict.

Never imply that an uploaded certificate has been independently authenticated by ArtVault.

Never hide important warnings or disclosures behind obscure interface elements.

---

# 6. WHAT COUNTS AS DONE?

A task is complete only when the implementation satisfies the applicable requirements and passes the required checks.

Do not mark work complete merely because the UI looks correct.

## 6.1 Functional completion

Verify that:

- The feature implements the correct PRD requirement.
- The feature belongs to the currently authorized phase.
- Business rules are enforced on the server.
- User permissions are correctly checked.
- Database operations preserve data integrity.
- Error cases are handled.
- Existing functionality has not been broken.
- No unauthorized feature or scope has been introduced.

## 6.2 Build requirements

The application must build successfully with no errors.

Before declaring completion, run the available project checks:

1. Dependency and package consistency checks.
2. TypeScript type checking.
3. ESLint or the configured lint command.
4. Relevant automated tests.
5. Production build.

Use the actual scripts defined in `package.json`.

Do not claim a check passed if it was not executed.

Do not ignore existing build errors introduced or exposed by your changes.

Do not suppress TypeScript errors, lint errors, or failed tests merely to obtain a successful build.

## 6.3 Database requirements

When a database change is necessary:

- Update the Prisma schema.
- Generate the appropriate migration.
- Verify migration consistency.
- Preserve existing records.
- Verify relationships and constraints.
- Include indexes for new query patterns.
- Test critical database operations.

Never use destructive database commands as a shortcut.

## 6.4 Acceptance criteria

For each task, identify the relevant PRD requirement IDs.

Verify the acceptance criteria associated with each requirement.

Do not claim that a requirement is complete merely because a related page or button exists.

The underlying business operation must work correctly.

## 6.5 Mandatory completion checklist

At the end of every task, provide a checklist containing:

### Implementation
- [ ] All requested changes implemented.
- [ ] Relevant PRD requirement IDs identified.
- [ ] Applicable business rules preserved.
- [ ] Correct phase boundaries respected.
- [ ] No unauthorized functionality introduced.

### Architecture
- [ ] Correct domain module used.
- [ ] No unnecessary business logic in route handlers.
- [ ] No inappropriate cross-module dependencies.
- [ ] Existing architecture preserved.

### Security and integrity
- [ ] Server-side authorization verified.
- [ ] Input validation implemented.
- [ ] Sensitive information protected.
- [ ] Database integrity preserved.
- [ ] Audit requirements satisfied where applicable.

### Quality checks
- [ ] TypeScript check passed.
- [ ] Lint check passed.
- [ ] Relevant tests passed.
- [ ] Database migration checks passed, if applicable.
- [ ] Production build completed without errors.

### Reporting
- [ ] Files created or modified listed.
- [ ] Relevant tests and commands reported.
- [ ] Any unresolved issues disclosed.
- [ ] Any blocked requirements clearly identified.

Use `[x]` only for checks that were actually completed.

Use `[ ]` for checks that remain incomplete.

Never fabricate successful test results.

## 6.6 Final task report format

Every completed task must end with:

**What was implemented**
- Concise explanation of the changes.

**PRD requirements addressed**
- List the relevant requirement IDs.

**Files changed**
- List created, modified, and deleted files.

**Validation**
- Commands executed.
- Results of each command.

**Completion checklist**
- All applicable checklist items.

**Outstanding issues**
- Anything unresolved, blocked, or requiring owner approval.

---

# 7. WHAT SHOULD YOU DO WHEN UNSURE?

This section governs your behaviour when the PRD, architecture, existing code, or implementation requirements are unclear.

## 7.1 Never invent features

Never introduce a feature that the PRD does not authorize.

Never expand the product scope because you believe an additional feature would be useful.

Never build future-phase functionality prematurely.

A feature that sounds beneficial is not automatically an approved feature.

## 7.2 Never invent business rules

Do not independently decide:

- Payment amounts.
- Subscription pricing.
- Transfer fees.
- Legal ownership status.
- KYC provider requirements.
- Identity verification levels.
- Regional compliance rules.
- Public stolen/lost registry behaviour.
- Unspecified reviewer permissions.
- Unspecified AI decision-making behaviour.

These decisions belong to the product owner.

Keep unresolved decisions configurable or isolated where the PRD requires engineering to proceed.

## 7.3 Do not resolve open PRD questions independently

The following seven questions remain open in PRD Section 14:

1. Legal weight of ArtVault's ownership records.
2. Identity verification provider and verification level.
3. Whether stolen/lost status should exist and whether it should be public.
4. Minimum image requirements and quality thresholds.
5. Paid-tier pricing and per-transfer fee amounts.
6. Initial launch region and applicable legal requirements.
7. Confirmed Year 1 business targets.

Do not treat assumptions as approved decisions.

Flutterwave is the explicitly authorized payment-provider decision and is not an unresolved question.

## 7.4 Never implement unspecified AI capabilities

Metadata anomaly detection is deferred future work.

Do not implement it until the product owner approves a complete specification containing:

- Data model or schema changes.
- Requirement ID.
- Acceptance criteria.
- Authorized implementation phase.

Do not infer that AI should make authenticity decisions.

AI remains detection and flagging only.

## 7.5 Never write spaghetti code

When unsure about implementation:

1. Stop.
2. Identify the affected requirement.
3. Examine the existing architecture.
4. Identify the relevant domain module.
5. Check whether an existing service already solves the problem.
6. Determine whether the missing information is technical or a product decision.
7. Ask for clarification if the decision affects business behaviour, security, financial integrity, or architecture.

Never solve uncertainty by:

- Putting all logic into one file.
- Creating arbitrary dependencies.
- Duplicating business logic.
- Bypassing domain boundaries.
- Adding temporary security exceptions.
- Hardcoding unknown values.
- Creating undocumented database fields.
- Introducing unnecessary abstractions.

## 7.6 Prefer the smallest correct implementation

When multiple implementations satisfy the approved requirement, choose the simplest maintainable solution that respects the locked architecture.

Do not over-engineer.

Do not prematurely optimize.

Do not introduce additional infrastructure without an approved technical need.

## 7.7 Protect existing working functionality

Before modifying existing code:

- Inspect the relevant files.
- Understand existing dependencies.
- Identify existing business rules.
- Check affected routes and modules.
- Understand relevant database relationships.

Make focused changes.

Do not rewrite unrelated working functionality.

Do not delete files or database fields simply because they appear unused without confirming their purpose.

## 7.8 Ask before making consequential assumptions

Ask the project owner when uncertainty affects:

- Money.
- Payment processing.
- User permissions.
- Identity verification.
- Ownership.
- Provenance.
- Data privacy.
- Security.
- Database structure.
- Phase boundaries.
- External integrations.

For minor implementation details that do not change product behaviour, use the simplest conventional approach consistent with the locked stack and existing codebase.

Document consequential technical decisions.

## 7.9 Final instruction

Your responsibility is to implement ArtVault exactly as specified, not to redesign the product.

The PRD defines what the product must do.

This `AGENTS.md` defines how you must build it.

Do not confuse the two.

Do not sacrifice business correctness for implementation speed.

Do not sacrifice security for convenience.

Do not sacrifice architectural consistency for a quick solution.

Do not introduce features simply because you can.

**When in doubt, stop, inspect, and ask. Never guess your way into a business rule or architectural decision.**

---

**END OF AGENTS.md**

**Project:** ArtVault  
**Authoritative PRD:** ArtVault PRD v2.0  
**Initial implementation target:** Phase 1 — Core Registration & Ownership  
**Locked payment provider:** Flutterwave  
**Document purpose:** Mandatory instructions for AI coding agents working on ArtVault.
