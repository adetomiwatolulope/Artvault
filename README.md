# ArtVault

Phase 1 scaffold (Core Registration & Ownership) using Next.js App Router, TypeScript, PostgreSQL, and Prisma.

## Status
- Phase 1 implements artist registration, private image/certificate uploads, cryptographic and perceptual hashing, duplicate flagging with reviewer verdicts, reviewer-only verification, immutable verified records with linked addenda, two-party ownership transfers, timestamped provenance, and append-only audit logging.
- Out-of-phase workflows (gallery-assisted registration, disputes, billing/Flutterwave activation, public stolen/lost registry) are not active.

## Setup
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`.
3. Generate Prisma client: `npm run prisma:generate`
4. Apply development migrations: `npm run prisma:migrate:dev`
5. Seed demo accounts and artworks: `npm run db:seed`
6. Start app: `npm run dev`

## Scripts
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run build`
- `npm run prisma:validate`
- `npm run prisma:migrate:status`
- `npm run db:seed`
- `npm run dev:verification -- <email> <PENDING|PASSED|FAILED>`

## Demo seed data

`npm run db:seed` is idempotent and creates:

- `reviewer@artvault.local` — platform reviewer (verification queue)
- `artist@artvault.local` — verified artist with demo artworks
- `collector@artvault.local` — collector with a transferred artwork

Default demo password: `ArtVault#2026` (override with `SEED_DEMO_PASSWORD`). Dusk/Lagos-style demo records include a verified artwork with a certificate and addendum, a pending artwork with an unresolved duplicate flag, and a verified artwork with a two-record provenance chain.

## Verification review

Only `PLATFORM_REVIEWER` accounts can resolve duplicate flags or approve artwork. Reviewers work from `/review`; similarity scores are advisory and never change artwork status automatically. Verified artwork core fields and ownership history are protected by database triggers, and corrections are recorded as linked addenda.


## Local development: identity verification

Identity verification is a provider-agnostic status gate (`User.verificationStatus`). No KYC provider is implemented in Phase 1, so a newly registered artist starts as `PENDING` and cannot register their first artwork. Onboarding step 2 exposes a local simulation provider that records the status without collecting identity documents; a production provider and verification level remain product-owner decisions.

For local testing only, set a status directly:

```bash
npm run dev:verification -- artist@example.com PASSED
```

This utility refuses to run when `NODE_ENV=production`, changes only the account's verification status, and does not simulate a real KYC decision. Refresh or sign in again after running it.
