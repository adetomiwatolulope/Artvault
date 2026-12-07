# ArtVault — AI Pipeline Rules

> MANDATORY AI PROCESSING RULES
>
> ArtVault uses AI-assisted duplicate detection. AI is advisory only.
> AI must never make a final authenticity or ownership decision.

## 1. Authority and scope

Follow:
1. Root `AGENTS.md`.
2. ArtVault PRD v2.0, especially Sections 5.5 and 6.
3. Approved project-owner decisions.

The active Phase 1 AI scope is:
- Image hashing.
- Similarity comparison.
- Duplicate flag creation.
- Human reviewer verdict tracking.

Do not turn ArtVault into an automated artwork-authenticity adjudication system.

## 2. AI's permitted role

AI and similarity processing may:
- Compare image representations.
- Identify potential duplicate or near-duplicate images.
- Produce an advisory similarity score.
- Create a `DuplicateFlag`.
- Route the flag for human review.

AI must not:
- Declare an artwork authentic.
- Declare an artwork forged.
- Decide who owns an artwork.
- Resolve a conflicting ownership claim.
- Resolve a dispute.
- Automatically approve an artwork.
- Automatically reject an artwork as inauthentic.
- Change an artwork's status without the required human reviewer action.

Only an authorized `PLATFORM_REVIEWER` may make the applicable human verification decision.

## 3. Image hashing

Follow PR-ART-004 and PR-AI-001.

Every uploaded artwork image must receive:
- A cryptographic hash.
- A perceptual hash.

The PRD's `ArtworkImage` model contains:
- `cryptoHash`
- `perceptualHash`

Calculate hashes from the actual uploaded file bytes on the server or independently verify any value produced elsewhere.

Do not trust a hash supplied only by the browser.

Preserve the relationship between the uploaded image and its artwork.

## 4. Similarity comparison

When a new image is uploaded:

1. Validate and store the image through the approved upload flow.
2. Calculate its cryptographic and perceptual hashes.
3. Compare its perceptual hash against the existing artwork-image hash set.
4. Apply the configured similarity threshold.
5. Create a duplicate flag when the threshold is exceeded.
6. Preserve the source image, matched image, and similarity score.
7. Prevent automatic verification while the duplicate flag requires review.
8. Route the flag to an authorized `PLATFORM_REVIEWER`.

Do not invent a final similarity threshold if the project has not configured or approved one.

Keep the threshold configurable and document the selected value and its rationale when it is approved.

Do not treat a similarity score as a probability of forgery unless the system has a validated basis for that interpretation.

## 5. DuplicateFlag requirements

Follow PR-AI-003.

Every duplicate flag must retain:
- The source `ArtworkImage`.
- The matched `ArtworkImage`.
- The similarity score.
- The reviewer verdict.
- The reviewer identity when reviewed.
- The review timestamp when reviewed.
- The creation timestamp.

Use the PRD's `DuplicateFlagVerdict` values:

- `PENDING`
- `CONFIRMED_MATCH`
- `FALSE_POSITIVE`

The initial verdict is `PENDING`.

Do not silently discard duplicate flags.

Do not treat `PENDING` as a confirmed match.

Do not treat a false positive as proof that the image comparison system is malfunctioning in every case. Preserve the review outcome for later evaluation.

## 6. Human review

A `PLATFORM_REVIEWER` must review duplicate flags.

The reviewer must explicitly record one of the permitted verdicts:
- `CONFIRMED_MATCH`
- `FALSE_POSITIVE`

The review operation must:
1. Authenticate the reviewer.
2. Verify the reviewer role.
3. Confirm the flag exists and is eligible for review.
4. Record the verdict.
5. Record the reviewer identity.
6. Record the review time.
7. Preserve the original flag and similarity information.

Do not allow artists, galleries, collectors, or super administrators to impersonate a reviewer verdict.

Do not silently overwrite an existing verdict.

If a verdict needs correction, preserve the review history through an approved audit or correction mechanism. Do not invent a destructive edit path.

## 7. Artwork verification gate

Follow PR-VER-003.

An artwork may become `VERIFIED` only when:
- Required metadata is complete.
- At least one image exists.
- The duplicate check has passed.
- An authorized `PLATFORM_REVIEWER` explicitly performs the verification action.

A duplicate flag must prevent automatic verification while it is awaiting review.

An AI score alone must never satisfy the human approval requirement.

## 8. Ownership and dispute separation

AI duplicate detection is not ownership adjudication.

Never use an image-similarity result to:
- Assign an owner.
- Remove an owner.
- Finalize a transfer.
- Freeze or unfreeze a transfer without the specified ownership-claim trigger.
- Resolve a dispute.

Ownership and dispute decisions must follow their own domain rules and authorized human workflows.

## 9. Explainability and user communication

Communicate duplicate results as potential matches or review flags.

Do not display AI output as:
- A final authenticity certificate.
- Proof of forgery.
- Proof of ownership.
- A legal determination.

Where similarity information is displayed, explain that it is an advisory result subject to human review.

Do not expose private information about the matched artwork or its owner to a user who is not authorized to see it.

## 10. Deferred functionality

Metadata anomaly flagging is not active scope.

Do not implement automatic detection based on matching:
- Artwork title.
- Medium.
- Creation date.
- Claimed artist.

The PRD explicitly deferred this capability because it lacks a complete schema, requirement ID, and acceptance criteria.

It may be considered only after the project owner approves a complete specification containing:
- Business purpose.
- Data requirements.
- Schema changes, if any.
- Requirement ID.
- Acceptance criteria.
- Reviewer workflow.
- Privacy and false-positive considerations.

Do not quietly reintroduce it as an enhancement to the image pipeline.

## 11. Reliability and failure handling

If hashing or similarity comparison fails:
- Do not report that the duplicate check passed.
- Do not automatically verify the artwork.
- Preserve the artwork's appropriate pending state.
- Return or record an actionable failure.
- Allow a safe retry where appropriate.

Do not silently skip the duplicate check to make registration appear successful.

Avoid duplicate flag creation from repeated processing of the same image and comparison event. Use a reliable idempotency strategy appropriate to the existing schema and approved design.

Do not invent schema fields without approval.

## 12. Performance

The PRD requires image comparison against existing image hashes.

Keep comparison work out of unnecessary UI rendering and avoid blocking unrelated requests.

Use the existing database index on `ArtworkImage.perceptualHash`.

Do not remove or bypass the index without evidence and approval.

Do not introduce an unapproved external AI service or send private artwork images to a third party without explicit approval.

## 13. Metrics

The PRD defines duplicate-flag precision as:

The percentage of non-pending duplicate flags whose reviewer verdict is `CONFIRMED_MATCH`.

Preserve reviewer verdict data so this metric can be calculated.

Do not count pending flags as confirmed matches.

Do not alter historical reviewer verdicts to improve reported precision.

## 14. Testing requirements

Test:
- Cryptographic hash creation.
- Perceptual hash creation.
- Similarity comparison.
- Threshold handling.
- Duplicate flag creation.
- Duplicate flag idempotency.
- Pending reviewer state.
- Reviewer-only verdict updates.
- Confirmed-match verdict.
- False-positive verdict.
- Verification blocked while review is pending.
- AI output cannot change artwork status.
- AI output cannot change ownership.
- Hashing or comparison failure does not result in automatic verification.

A pipeline that produces a similarity score but bypasses human review is incorrect.