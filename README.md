# ArtVault

Phase 1 scaffold (Core Registration & Ownership) using Next.js App Router, TypeScript, PostgreSQL, and Prisma.

## Status
- This scaffold implements foundation, PRD-aligned schema/migration artifacts, and initial UI/auth/onboarding shells as authorized.
- Out-of-phase workflows (gallery-assisted registration, disputes, billing/Flutterwave activation, public stolen/lost registry) are not active.

## Setup
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`.
3. Generate Prisma client: `npm run prisma:generate`
4. Apply development migration: `npm run prisma:migrate:dev`
5. Start app: `npm run dev`

## Scripts
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run build`
- `npm run prisma:validate`
- `npm run prisma:migrate:status`
