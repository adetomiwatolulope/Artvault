---
name: pipeline-job-builder
description: Use for worker code, processing stages, job types, queue processors, batch handling, or exports.
---

# Pipeline Job Builder

## Trigger
Anything executing in a worker: pipeline stages, job types, queue processors, batches, or exports.

## Scope guard
The supplied PRD describes a Phase 1 image-hash/similarity-and-review flow, not a general-purpose AI job pipeline. Respect authorized phase and don't invent worker architecture, queues, export functionality, or job types where the repo/product has not approved them.

## Job design
- One job should represent a bounded, retryable unit with explicit inputs, outputs, and durable state transitions.
- Separate orchestration from domain operations; use modules and typed contracts.
- Make retries safe; persist enough state to prevent duplicate side effects. Do not silently swallow exceptions.
- Avoid splitting into tiny jobs without a meaningful retry, isolation, or resource boundary.
- For image upload flow, cryptographic/perceptual hashing and duplicate comparison create advisory DuplicateFlag records; threshold matches block auto-verification and route to PLATFORM_REVIEWER.
- Reviewer verdict is required (`PENDING`, `CONFIRMED_MATCH`, `FALSE_POSITIVE`); AI must never finalize authenticity, ownership, disputes, or artwork status.

## Cost gates
The prompt specifies “three cost gates in order before any AI spend,” but the supplied PRD/AGENTS files do not define their names, order, conditions, thresholds, or R-rules. Before invoking a paid AI provider:
1. Locate the approved three-gate contract in repo rules/docs/tests.
2. Apply gates in the exact documented sequence, fail closed on a gate rejection, and record auditable outcomes.
3. If the canonical gates cannot be found, pause and request owner clarification. Do not make up three gates or substitute generic heuristics.
No paid AI call may occur before all approved gates pass.

## PARTIAL batch semantics
The requested `PARTIAL` behavior is not specified in the supplied authoritative documents. Inspect existing worker contract and tests for exact status definition, successful/failed item accounting, retry semantics, and completion behavior. Preserve it exactly. If absent, ask for owner-approved semantics; don't guess whether PARTIAL is terminal, retryable, or billable.

## Export watermark and diagram edges
The brief mentions an export-stage watermark and diagram edges, but the PRD/AGENTS do not define an export stage, watermark policy, or pipeline diagram edge contract. Do not implement or infer these. Locate authoritative repository rules; if unavailable, request clarification before creating export behavior.

## Reliability and tests
Test duplicate delivery, retry, timeout, partial failure, idempotency, cancellation if supported, and human-review routing. Report actual worker status transitions and checks.