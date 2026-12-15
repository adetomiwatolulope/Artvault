# ArtVault

ArtVault is a digital artwork registration, ownership verification, and provenance management platform. It gives physical artworks a verifiable digital identity, lets artists register work with supporting images/certificates, and maintains a timestamped ownership/provenance history for buyers and collectors.

## What It Does (Phase 1)

- Artist account registration with email verification and identity-verification gating before first artwork registration.
- Artist-only artwork registration (draft, edit draft, submit for verification).
- Private artwork image and certificate uploads (opaque storage keys, signed access URLs).
- Cryptographic (SHA-256) and perceptual image hashing for duplicate detection.
- Duplicate flags routed to human review; AI/similarity is advisory only.
- Reviewer-only artwork verification decisions (`PLATFORM_REVIEWER`).
- Immutable verified artwork core records; corrections via linked addenda.
- Two-party ownership transfer requests (both parties must confirm).
- Timestamped provenance history and append-only audit logging.
- Role-based access control enforced server-side.

## Roles

- **ARTIST**: Registers own artwork, manages permitted records, participates in transfers.
- **GALLERY**: Account type supported; gallery-assisted registration is not active in Phase 1.
- **COLLECTOR**: Views provenance and participates in transfers.
- **PLATFORM_REVIEWER**: Reviews verification submissions and duplicate flags.
- **SUPER_ADMIN**: Platform configuration role; no artwork-content access by design.

## Tech Stack

- Next.js (App Router) + TypeScript (strict)
- PostgreSQL + Prisma
- Domain-based modules in `src/modules/*`
- Flutterwave is the locked payment provider (billing not active in Phase 1)

## Project Status

Current implementation target: **Phase 1 - Core Registration & Ownership**.

Not active in Phase 1: gallery-assisted registration/consent workflows as live features, dispute resolution workflows, billing/Flutterwave payment activation, public stolen/lost registry, and unapproved AI capabilities.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set required values (`DATABASE_URL`, `AUTH_SECRET`, SMTP, app URL).
3. Generate Prisma client:
   ```bash
   npm run prisma:generate
   ```
4. Apply migrations:
   ```bash
   npm run prisma:migrate:dev
   ```
5. (Optional) Seed demo data:
   ```bash
   npm run db:seed
   ```
6. Start the app:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` - start development server
- `npm run lint` - run ESLint
- `npm run typecheck` - run TypeScript checks
- `npm run test` - run tests
- `npm run build` - production build
- `npm run prisma:validate` - validate Prisma schema
- `npm run prisma:migrate:status` - check migration status
- `npm run db:seed` - seed demo accounts/data (idempotent)

## Demo Accounts (after seed)

- `reviewer@artvault.local` (PLATFORM_REVIEWER)
- `artist@artvault.local` (ARTIST)
- `collector@artvault.local` (COLLECTOR)

Default demo password: `ArtVault#2026` (override with `SEED_DEMO_PASSWORD`).

## Local Notes

- Identity verification is a provider-agnostic gate in Phase 1 (no real KYC provider integrated). For local development only, you can set a user's verification status:
  ```bash
  npm run dev:verification -- artist@example.com PASSED
  ```
  This does not run in production and does not simulate a real KYC decision.
- Private files are stored locally under `.artvault-private-storage/` in development and served only through authorized signed routes.

## Security & Integrity Principles

- Server-side authorization and validation for protected actions.
- Private-by-default artwork files/certificates.
- No client-trusted roles or payment amounts.
- Verified records and ownership/provenance history are protected from silent mutation.
- Audit log is append-only for critical actions.
