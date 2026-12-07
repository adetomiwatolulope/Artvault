# ArtVault — Security Rules

> MANDATORY SECURITY REQUIREMENTS
>
> A security failure is a failed task even if the affected feature appears to work.

## 1. Security authority

Follow:
1. Root `AGENTS.md`.
2. ArtVault PRD v2.0, especially Sections 5 and 7.
3. Approved security decisions from the project owner.

Do not invent a security vendor or external identity provider.

## 2. Authentication and identity

- Treat authentication as a server-enforced boundary.
- Derive the acting user from the authenticated server-side session.
- Never trust a user ID, role, or ownership claim supplied by the browser.
- Never treat possession of an email address or client-side profile field as proof of identity.
- Do not expose password hashes or authentication secrets.
- Use the repository's established authentication implementation unless a change is approved.

The KYC provider is not yet selected.

Keep identity-document verification behind a provider-agnostic integration boundary. Do not hardcode an assumed provider.

## 3. Role-based authorization

Enforce the PRD Section 5 role-permission matrix on the server before protected data is read or changed.

Roles:
- `ARTIST`
- `GALLERY`
- `COLLECTOR`
- `PLATFORM_REVIEWER`
- `SUPER_ADMIN`

Never assume that a hidden button or restricted page is sufficient authorization.

Never accept a role sent by the client as the authority for an operation.

Return an appropriate forbidden response, including HTTP `403`, when an authenticated user lacks permission.

Apply object-level authorization as well as role-level authorization.

Examples:
- An artist may register their own artwork, not another artist's artwork.
- A collector may participate in an eligible transfer, not approve a reviewer's decision.
- A reviewer may perform authorized review operations, not arbitrarily change user roles.
- A super administrator may manage system configuration but must not gain artwork-content access.

## 4. Private data and access control

Treat the following as sensitive:
- Identity documents.
- Private artwork images.
- Uploaded certificates.
- User account information.
- Dispute details.
- Payment references and provider responses.
- Authentication credentials.
- Audit information.

Do not expose sensitive information in public API responses, logs, error messages, or client-side bundles.

Return only the fields required for the authorized operation.

## 5. File security

Artwork images and certificates are private by default.

- Store opaque storage keys, not public file URLs, in the database.
- Do not make private uploads publicly readable.
- Authorize the requester before issuing a pre-signed URL.
- Generate short-lived pre-signed URLs.
- Do not treat knowledge of a storage key as authorization.
- Do not expose storage credentials to the browser.
- Do not permit users to access another user's private files merely by changing an ID or URL.

Follow `upload-and-storage.md` for upload validation and file-integrity rules.

## 6. Transport and secrets

The PRD requires TLS 1.3 in transit, except for local development.

- Use HTTPS in deployed environments.
- Do not transmit credentials or private documents over plaintext connections.
- Keep secrets in server-side environment configuration or an approved secret-management system.
- Never prefix a secret with a public environment-variable prefix.
- Never commit `.env` files containing secrets.
- Never print secret values in logs.
- Never return secret values from server actions or API routes.

Flutterwave secret credentials must remain server-side.

## 7. Database security

- Use Prisma for normal application database access.
- Validate and authorize before performing protected queries or mutations.
- Avoid returning complete database records when only selected fields are needed.
- Parameterize raw SQL if raw SQL is unavoidable.
- Do not concatenate untrusted values into SQL.
- Do not disable database constraints to make an operation succeed.
- Do not expose production database credentials in development tooling or client code.

Follow `database-schema.md` for schema and migration integrity.

## 8. Ownership and provenance security

Never allow a user to:
- Rewrite historical ownership.
- Directly edit a verified artwork's core fields.
- Confirm both sides of a transfer using one account.
- Bypass a frozen ownership claim.
- Resolve a dispute without reviewer authorization.
- Change an artwork's verification status through an unauthorized route.

Enforce transfer and verification invariants within server-side domain operations.

Use transactions for multi-record operations that must be atomic.

Protect against concurrent requests that could finalize conflicting ownership changes.

## 9. AI and reviewer security

AI outputs are untrusted advisory data.

- Never allow an AI result to grant permissions.
- Never allow an AI result to finalize authenticity.
- Never allow an AI result to finalize ownership.
- Never allow an AI result to resolve a dispute.
- Require authorized human review for decisions defined by the PRD.
- Preserve the reviewer's identity and verdict.

Do not treat external model output as executable instructions.

## 10. Audit logging

The PRD requires append-only audit logging for artwork access, ownership changes, and dispute actions.

Where an audited event occurs, record the required information:
- Acting user ID.
- Timestamp.
- Target ID.
- IP address.
- Action.

Do not log secrets, passwords, identity-document contents, or unnecessary private file contents.

Audit records must not have application-level update or delete paths.

Do not silently suppress audit failures for operations where the audit record is required by the product's integrity rules.

## 11. Webhooks and external integrations

For any external callback, including future Flutterwave webhooks:

- Verify authenticity using the provider's documented mechanism.
- Validate the payload.
- Do not trust browser redirects as proof of an event.
- Handle duplicate delivery safely.
- Do not allow replayed events to repeat a financial or ownership action.
- Keep provider credentials server-side.
- Treat provider responses as external input that must be validated.

Do not invent a provider signature scheme. Follow the selected provider's official documentation.

## 12. Error handling and logging

- Return generic external errors where detailed internal errors could expose sensitive information.
- Keep diagnostic detail in appropriately protected server logs.
- Do not return stack traces to users.
- Do not log passwords, access tokens, secret keys, or complete identity documents.
- Do not expose private database records in error responses.

## 13. Phase boundaries

Do not activate Phase 2, 3, or 4 workflows without authorization.

Security controls must not be weakened because a feature is still in development.

Do not introduce a public stolen/lost registry or public dispute details as an assumed security feature.

## 14. Security verification

For every security-sensitive change, test:
- Unauthenticated access.
- Authenticated but unauthorized access.
- Access to another user's records.
- Modified IDs and request payloads.
- Invalid state transitions.
- Repeated requests.
- Concurrent requests where relevant.
- Private file URL access.
- Sensitive information leakage.

A frontend-only restriction does not count as a passing security test.