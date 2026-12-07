# Auth Implementation Decision (Checkpoint 1/2 prerequisite)

## Decision (implemented)
- Use **custom email/password authentication with server-side DB-backed sessions** (Prisma `Session` model) for Phase 1.
- No SSO/social providers. No public privileged-role signup.

## Why (and why not Auth.js DB sessions)
- Locked stack: Next.js App Router + TypeScript strict + Prisma/PostgreSQL.
- Auth.js v5 Credentials supports App Router, but **database session strategy is not clean with Credentials** (Credentials does not persist DB sessions by default; common workaround requires manual JWT/callback session creation). This does not satisfy “database-backed session behavior cleanly”.
- Auth.js Credentials + JWT would be clean but not DB-backed/revocable in DB.
- Lucia is deprecated.
- Chosen alternative: minimal custom credentials flow with bcrypt password hashes and DB-backed random session tokens. This is small, auditable, server-side, and maintainable.

## Security model (Phase 1)
- Passwords hashed with `bcryptjs` (cost 12) server-side; never stored/logged in plaintext.
- On sign-in: verify credentials, create cryptographically random session token, store only SHA-256 hash in DB (`Session.tokenHash`), set httpOnly/sameSite=lax/secure-in-prod cookie with raw token; expiry set server-side.
- Session validation: server reads cookie, hashes token, looks up unexpired DB session + user; invalid/expired sessions are rejected.
- Logout: deletes DB session row and clears cookie.
- Role/identity are derived server-side from DB session; protected mutations must re-check DB user role/verification status.
- Public signup allows only `ARTIST`, `GALLERY`, `COLLECTOR`. `PLATFORM_REVIEWER` and `SUPER_ADMIN` are never self-assignable.
- Route protection enforced server-side in layouts/pages; UI hiding is not authorization.
- No identity documents collected; identity verification remains provider-agnostic status gate (`User.verificationStatus`) per PRD.

## PRD/schema impact
- PRD Section 10 models/fields/enums/indexes preserved unchanged.
- **Minimal additive deviation (approved by owner direction for DB-backed sessions):** added `Session` model and `User.sessions` relation for auth session storage/revocation. No existing PRD field renamed/removed/retyped.
- Migration reviewed before apply; no destructive operations.
