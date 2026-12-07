---
name: api-route-scaffolder
description: Apply when adding or editing any Next.js route, endpoint, API handler, or Server Action in ArtVault.
---

# API Route Scaffolder

## Trigger
Any new or edited route, endpoint, or Server Action.

## Required architecture
- Next.js App Router; TypeScript strict.
- Route/server-action code stays thin and delegates business logic to `src/modules/<domain>`.
- Validate at boundaries, use explicit types, handle errors safely, avoid business logic in handlers.
- Never add an endpoint for a future phase unless the owner explicitly authorizes that phase.

## Opening ritual — exact order
1. **Session:** obtain authenticated server-side session. Treat session identity and role as authoritative; never accept client-supplied role/user identity as proof.
2. **Input:** parse and validate request payload, params, query, and files using established schemas. Reject malformed/untrusted input before business operations.
3. **Ownership:** verify resource ownership/relationship and role permission against PRD Section 5 matrix before touching protected data. For denial return HTTP 403, not filtered/empty data.
4. **Limits:** apply approved limits, plan gates, rate/abuse controls, and phase constraints. Do not invent numeric limits or silently introduce paid gates; ask when a consequential limit is unspecified.

Only after these gates may the route call the domain service.

## Thin-handler discipline
- Handler: session → input → ownership → limits → module call → safe response.
- Business rules, transactions, Prisma access, and state transitions belong in domain modules/services/repositories.
- Use correct status codes; avoid leaking stack traces, database details, secrets, storage keys, or sensitive identity data.
- Audit applicable artwork access, ownership changes, and dispute actions (PR-ADM-002).
- Preserve two-party transfer confirmation; no unilateral finalization.
- Preserve reviewer-only verification; AI outputs never change status automatically.
- Avoid generic success on failure and swallowed exceptions.

## R31 blocked-message pattern
The user-specified brief names “R31 blocked-message pattern,” but neither supplied PRD nor AGENTS.md defines R31 or its exact canonical wording. Do not invent or claim a project-approved R31 message.
- Inspect existing repository rules/tests/docs for R31 before implementation.
- If found, reproduce its established blocked-message contract verbatim and add route-level tests for the blocking condition and response shape.
- If absent, stop and ask the owner for the authoritative R31 pattern. Do not substitute a guessed message or response envelope.

## Validation
Test unauthenticated, invalid-input, wrong-role, wrong-owner, blocked/limit, success, and unexpected-error paths. Confirm handler remains thin and module owns behavior.