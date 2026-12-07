# ArtVault — Upload and Storage Rules

> MANDATORY FILE HANDLING AND STORAGE RULES
>
> Artwork images and certificates are evidence-bearing records. Their integrity and
> access permissions must be preserved.

## 1. Authority

Follow:
1. Root `AGENTS.md`.
2. ArtVault PRD v2.0, especially PR-ART-003, PR-ART-004, PR-VER-002, and Section 7.
3. Approved project-owner decisions.

The PRD requires private storage, opaque storage keys, pre-signed access URLs, and file hashing.

It does not select a specific storage vendor or confirm all upload limits.

Do not invent those decisions.

## 2. Private-by-default storage

Artwork images and certificates must be private by default.

- Do not create public-read storage buckets for private artwork or certificate files.
- Do not save permanent public file URLs as the database source of truth.
- Store opaque storage keys.
- Do not expose storage credentials to the browser.
- Do not treat an unguessable storage key as authorization.
- Do not allow direct access to another user's private files.

The storage provider must not be hardcoded throughout the application.

Keep storage operations behind a dedicated server-side storage boundary so the provider can be configured without spreading provider-specific logic across domains.

Do not select or replace a storage provider without approval when the choice affects deployment or cost.

## 3. Authorization before access

Before generating a pre-signed URL or returning a private file:

1. Authenticate the requester.
2. Identify the requested file and its associated artwork or record.
3. Check the requester's role and relationship to the resource.
4. Apply the relevant product access rules.
5. Generate a short-lived pre-signed URL only if access is permitted.

Never rely on frontend checks.

Never issue a pre-signed URL before authorization.

Do not expose private files through predictable public paths.

## 4. Pre-signed URL handling

- Generate URLs on the server.
- Keep their lifetime short.
- Do not store them as permanent database references.
- Do not log complete signed URLs.
- Do not expose signing credentials.
- Do not assume a URL remains valid indefinitely.
- Re-authorize when generating a new URL.

The database should retain the opaque storage key, not a temporary access URL.

## 5. Upload validation

Treat every uploaded file as untrusted input.

Validate on the server:
- Whether the user is authorized to upload to the target record.
- Whether the file type is permitted by the current product requirements.
- Whether the file content matches its claimed type.
- Whether the file is empty or malformed.
- Whether configured upload limits are respected.

Do not trust the browser's filename, extension, MIME type, or reported file size as proof of file content.

Use safe generated storage keys. Do not use a raw user filename as the storage path.

The PRD does not specify final file-size limits, image resolution limits, or a complete allowed-format list. Do not invent these as settled product requirements. Keep technical safeguards configurable and request confirmation for product-facing limits.

## 6. Image requirements and hashing

Follow PR-ART-003 and PR-ART-004.

An artwork must have at least one image before it can move out of `DRAFT`.

A certificate upload is optional.

At upload time, every artwork image must receive:
- A cryptographic hash.
- A perceptual hash.

Store the hashes in the associated `ArtworkImage` record using the PRD's fields:
- `cryptoHash`
- `perceptualHash`

Use the hashes for integrity checking and duplicate-image detection.

Do not calculate a hash only in the browser.

The server must calculate or independently verify the hash from the actual uploaded bytes.

Do not treat a perceptual match as proof of forgery or authenticity.

## 7. Certificate requirements

Follow PR-VER-002.

- Store certificates privately.
- Calculate and store a cryptographic file hash.
- Preserve the relationship between the certificate and its artwork.
- Do not claim that ArtVault has verified the legitimacy of the issuing authority.
- Display the required certificate disclosure wherever a certificate is displayed.

The platform stores and hashes certificates. That is not the same as verifying the certificate issuer.

Do not create an issuer-verification feature unless it is separately specified and approved.

## 8. File integrity on later access

The PRD requires hashes to be compared on later access to detect tampering.

When a file is retrieved for a protected operation:
1. Retrieve the file through the authorized server-side storage path.
2. Calculate the relevant cryptographic hash from the retrieved bytes.
3. Compare it with the stored hash.
4. Do not silently treat a mismatch as a valid file.
5. Record and surface the integrity failure through an appropriate internal error or review process.

Do not overwrite the original stored hash merely because a later hash does not match.

Do not silently replace a corrupted or altered file.

If a recovery or replacement process is needed, preserve the evidence and ask for an approved workflow.

## 9. Storage/database consistency

The database record and stored file must not become silently inconsistent.

For upload operations:
- Validate the user and target record.
- Validate the file.
- Store the file.
- Calculate and persist its hash.
- Create the associated database record.
- Handle failures so orphaned files or dangling database records are not silently ignored.

For deletion or replacement operations, preserve the PRD's immutability and provenance requirements.

Do not delete files associated with verified artwork as an ordinary cleanup task.

If a multi-step upload fails, handle cleanup deliberately and log the outcome without exposing sensitive file contents.

## 10. File access and public provenance

The PRD permits public viewing of provenance for artworks in `VERIFIED` or `DISPUTED` status.

That does not mean every original image, certificate, or identity document must be publicly downloadable.

Separate:
- Publicly viewable artwork metadata and provenance.
- Authorized artwork image access.
- Private certificate access.
- Private identity documents.

Do not infer permission to expose a file from permission to view an artwork's provenance.

## 11. Logging and privacy

Never log:
- Complete file contents.
- Identity-document contents.
- Storage credentials.
- Full pre-signed URLs.
- Private certificate contents.

Log only the metadata needed to investigate upload and access operations.

Follow the audit requirements in `security.md`.

## 12. Phase and scope restrictions

Do not implement a public stolen/lost registry as part of file storage.

Do not introduce image-processing or AI capabilities beyond the approved pipeline.

Do not invent bulk-upload behaviour for Phase 1. Bulk upload is a paid Phase 3 capability in the PRD.

## 13. Testing requirements

Test:
- Unauthorized upload.
- Unauthorized file retrieval.
- Access to another user's private file.
- Invalid file content.
- Incorrect MIME declaration.
- Hash creation.
- Hash mismatch detection.
- Missing artwork image preventing progression out of `DRAFT`.
- Optional certificate handling.
- Pre-signed URL expiry.
- Private storage configuration.
- Upload failure and cleanup behaviour.

A file being successfully uploaded is not sufficient if it can be accessed by an unauthorized user.