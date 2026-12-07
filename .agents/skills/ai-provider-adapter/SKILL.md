---
name: ai-provider-adapter
description: Apply to any code in src/services/ai or ArtVault AI adapters, prompts, confidence mapping, or provider switching.
---

# AI Provider Adapter

## Trigger
Anything inside `src/services/ai`: provider adapters, prompts, confidence mapping, normalization, or provider switching. AGENTS currently locates AI domain under `src/modules/ai/{services,hashing,similarity}`; do not create a parallel `src/services/ai` architecture without inspecting and reconciling the actual repo layout.

## Non-negotiable product boundary
ArtVault AI is detection/flagging only. It cannot:
- declare authenticity or forgery;
- make ownership decisions or resolve disputes;
- automatically approve/reject artwork or mutate Artwork/OwnershipRecord status.
Outputs are advisory and routed to authorized PLATFORM_REVIEWER. DuplicateFlag verdicts are human-set.

## Adapter contract
- Inspect the existing `AiService` interface and tests before changes. The user brief references an `AiService` contract, but the uploaded PRD/AGENTS do not define its signature; preserve repository-established signatures, do not invent a replacement.
- Keep provider-specific SDKs, credentials, request/response mapping, and transport failures behind an adapter boundary.
- Provider choice must remain replaceable; KYC provider-agnostic architecture is separate and must not be conflated with AI.
- Validate provider payloads at runtime; reject malformed, missing, non-finite, or out-of-range scores instead of coercing silently.
- Normalize provider-specific output into the canonical domain type with explicit provenance/version and predictable error taxonomy.
- Keep secrets server-side; no provider credentials in client bundles or logs.
- Confidence/similarity mapping must be grounded in approved thresholds and calibration. Do not invent threshold values or imply probability/authenticity from similarity scores.

## Two dated human sign-offs
The prompt calls for “two dated human sign-offs” but no identities, dates, sign-off artifacts, or approval workflow are specified in PRD/AGENTS. Treat them as an explicit release/merge gate:
- Locate the two approved sign-offs in repository policy or project records.
- Record signer identity/role, date, artifact/reference, and scope as actually provided.
- Never fabricate dates, names, approvals, or claim sign-off completed.
- If missing, ask the owner; do not activate provider switching or production AI behavior requiring those approvals.

## Fabrication net / R11
R11 is not defined in the uploaded authoritative documents. The “fabrication net” must be located in existing rules/tests before implementing it. Do not invent an R11 detector or claim enforcement.
At minimum, keep all model output schema-constrained and validated; distinguish evidence from generated claims; do not allow model text to create ungrounded artwork facts, verdicts, or status changes. Treat this as baseline safety, not a substitute for canonical R11.

## Tests
Contract tests for adapters; malformed response tests; normalization and score-bound tests; timeout/retry handling; no-auto-verdict tests; secret redaction; provider-switch regression tests.