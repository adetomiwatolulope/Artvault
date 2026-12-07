# ArtVault — Coding Standards

> MANDATORY RULES FOR ALL AI CODING AGENTS
>
> Follow these rules together with the root `AGENTS.md` and ArtVault PRD v2.0.
> A task that violates these rules is incomplete even if the application builds.

## 1. Source of truth

1. Follow the root `AGENTS.md` for locked architecture, stack, scope, and business constraints.
2. Follow the PRD for product behaviour, acceptance criteria, role permissions, and phase boundaries.
3. Follow existing repository configuration for formatting, linting, scripts, and installed dependencies.
4. Do not invent requirements to fill gaps in the PRD.
5. If two authoritative instructions conflict, stop and request clarification unless `AGENTS.md` explicitly resolves the conflict.

## 2. Locked technology

- Use Next.js App Router.
- Use TypeScript in strict mode.
- Use PostgreSQL.
- Use Prisma for database access and schema migrations.
- Keep business logic in `/modules/*`, organized by domain.
- Use Flutterwave as the exclusive payment provider when Phase 3 billing is authorized.
- Do not introduce replacement frameworks, ORMs, databases, or payment providers without approval.

Do not add a dependency when the existing stack can reasonably solve the problem.

Before adding a dependency:
1. Check whether the repository already has an equivalent.
2. Check whether the dependency is compatible with the current stack.
3. Explain why it is needed.
4. Avoid adding it if it creates unnecessary security, maintenance, or bundle-size risk.

## 3. Architecture and separation of concerns

Organize business logic by domain.

Expected domains include:

- `artists`
- `artworks`
- `ownership`
- `verification`
- `disputes`
- `billing`
- `notifications`
- `ai`

Keep route handlers, Server Components, and UI components thin.

They may:
- Receive and validate input.
- Obtain authenticated context.
- Call the appropriate domain operation.
- Map results to an HTTP response or UI state.

They must not independently implement business rules that belong in domain modules.

Do not place database queries, ownership-transfer rules, payment calculations, or reviewer decisions directly inside presentation components.

Keep domain boundaries explicit. A domain must not bypass another domain's rules by directly modifying its protected records.

## 4. TypeScript requirements

- Keep TypeScript strict mode enabled.
- Do not use `any` to avoid defining a type.
- Do not suppress type errors merely to make a build pass.
- Do not use non-null assertions unless the invariant is proven and documented.
- Prefer explicit types for public module inputs and outputs.
- Use discriminated unions for operations with materially different outcomes.
- Represent nullable database fields honestly.
- Validate untrusted input at runtime; TypeScript types alone do not validate external data.

Do not duplicate domain types in multiple places when a single shared type or schema is appropriate.

Do not expose internal database models directly as public API contracts when doing so would leak private fields or couple clients to persistence details.

## 5. Naming and readability

Use descriptive names that communicate business meaning.

- Use `PascalCase` for types, interfaces, classes, and React components.
- Use `camelCase` for variables, functions, and object properties.
- Use the repository's existing naming conventions for files and folders.
- Keep names consistent with PRD domain terms, including `Artwork`, `OwnershipRecord`, `TransferRequest`, `DuplicateFlag`, and `DisputeCase`.

Avoid:
- Cryptic abbreviations.
- Names that conceal side effects.
- Generic names such as `handleData` when a domain-specific name is possible.
- Boolean names that do not clearly communicate true/false meaning.

Prefer small functions with one clear responsibility. Do not split code into excessive abstractions that make the actual business flow harder to understand.

## 6. Validation and error handling

Validate all untrusted input at the application boundary.

This includes:
- Form submissions.
- Route parameters.
- Query parameters.
- Uploaded file metadata.
- Webhook payloads.
- External provider responses.
- Data received from third-party services.

Validation must happen on the server for security-sensitive operations.

Return errors that are useful to the caller without exposing:
- Secrets.
- Stack traces.
- Internal database details.
- Private user information.
- Provider credentials.

Do not silently swallow errors.

Do not report success when a database transaction or required external operation failed.

Use consistent error handling patterns already established in the repository.

## 7. Business logic

Treat the following as invariants, not optional implementation details:

- An artist must pass identity verification before their first artwork registration.
- Only the permitted role may perform each operation in the PRD role-permission matrix.
- A verified artwork's core fields are immutable.
- Corrections to verified artwork use linked addenda.
- Ownership history must not be overwritten or deleted.
- Ownership transfers require both parties' explicit acceptance.
- Conflicting ownership claims must freeze and follow the review process.
- AI output is advisory and cannot make final decisions.
- Certificate storage must not be represented as verification of the issuing authority.
- Payment amounts and fees must be computed authoritatively on the server.
- Flutterwave is the exclusive payment provider when billing is active.

Do not duplicate these rules inconsistently across routes and UI components. Implement them in the responsible domain service and enforce authorization at the server boundary.

## 8. Database access

- Use Prisma for application database access.
- Keep queries close to the domain that owns the data.
- Avoid exposing Prisma operations directly to client components.
- Select only the fields required by the operation.
- Use transactions when multiple database changes must succeed or fail together.
- Do not use raw SQL unless Prisma cannot reasonably express the required operation.
- If raw SQL is necessary, parameterize values and explain why it is needed.
- Add appropriate indexes for new query patterns in the same migration.

Do not perform destructive database operations to make development easier.

## 9. React and Next.js

- Follow the App Router architecture already in the repository.
- Prefer Server Components when client-side interactivity is not required.
- Use Client Components only when browser interaction or client state requires them.
- Do not expose server-only modules, secrets, or privileged database operations to client bundles.
- Keep data access and authorization on the server.
- Do not use client-side visibility as a substitute for authorization.
- Avoid unnecessary client-side state when the server can remain the source of truth.
- Handle loading, empty, error, and success states for user-facing operations.

Do not place business rules inside JSX or presentation-only components.

## 10. Testing

Add or update tests when changing behaviour.

At minimum, test the relevant success and failure paths for:
- Role authorization.
- Artist identity-verification gates.
- Artwork registration validation.
- Verified-artwork immutability.
- Two-party transfer confirmation.
- Conflicting ownership claims.
- Duplicate flag creation and reviewer verdicts.
- Payment verification and entitlement changes when billing is active.
- Private file access.

Tests must verify business outcomes, not merely that a function was called.

Include negative tests for unauthorized and invalid operations.

Do not weaken or delete a test simply because the implementation fails it. Determine whether the test or implementation is wrong and explain the evidence.

## 11. Phase discipline

Current build scope is Phase 1.

Do not implement Phase 2, Phase 3, or Phase 4 functionality unless the project owner authorizes it.

In particular:
- Do not activate gallery-assisted registration in Phase 1.
- Do not activate dispute-resolution workflows in Phase 1.
- Do not activate billing or paid subscriptions in Phase 1.
- Do not implement metadata anomaly detection as an active AI feature.
- Do not create a public stolen/lost registry.

A model or enum appearing in the PRD does not, by itself, authorize its workflow.

## 12. Completion requirements

Before declaring a task complete:

1. Run the relevant lint command.
2. Run the relevant type-check command.
3. Run the relevant tests.
4. Run the production build when practical and supported by the repository.
5. Review the diff for unrelated changes.
6. Confirm that no secrets or private data were added.
7. Confirm that no PRD or `AGENTS.md` invariant was violated.
8. Report checks that could not be run and why.

Never claim a check passed if it was not run.

## 13. Uncertainty

If a requirement is unclear:
- Do not silently invent a business rule.
- Do not guess legal, financial, identity-verification, or security policy.
- Inspect the PRD and `AGENTS.md` first.
- Identify the exact ambiguity.
- Ask the project owner when the decision changes data meaning, permissions, money, user trust, or product scope.

For low-risk implementation details, choose the simplest reversible approach consistent with the existing codebase and document the assumption.