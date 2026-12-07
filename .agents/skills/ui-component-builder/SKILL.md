---
name: ui-component-builder
description: Use for anything user-visible: React components, pages, screens, styling, design tokens, and design system changes.
---

# UI Component Builder

## Trigger
Any user-visible component, screen, styling, layout, or design-system work.

## ArtVault UI principles
- Next.js App Router; Server Components by default, Client Components only for necessary interactions.
- Components are presentation-only: no direct Prisma/database access, no authorization decisions, or domain business logic.
- Follow existing component patterns and design tokens; inspect repository tokens and components first.
- Provide accessible forms, clear navigation, loading/error/empty states, responsive layout, and understandable verification indicators.
- Keep certificate disclosure plain-language and visible wherever certificates are displayed: ArtVault stores/hashes uploads but does not authenticate issuing authorities.
- Similarity/duplicate flags are advisory; do not visually present AI as an authenticity verdict.
- Distinguish VERIFIED and DISPUTED history visibility per PRD; only DRAFT and PENDING_VERIFICATION are hidden from public provenance.

## Tokens and missing-token gap fill
The user brief mandates semantic-token discipline and a gap-fill procedure; PRD/AGENTS do not name a token taxonomy or prescribe a gap-fill recipe. Therefore:
1. Inspect existing tokens (CSS variables/theme config), component library, and design decisions.
2. Reuse semantic tokens, never hardcode a one-off color/spacing/type value where an established token exists.
3. If a needed semantic token is absent, identify its semantic purpose and intended states; propose the smallest consistent token addition using the existing naming and scale.
4. Do not invent an entire token system or silently introduce arbitrary values. If token naming/value affects design-system policy, ask for approval.
5. Add/adjust accessible contrast and component tests or visual checks where supported.

## Visible, non-color-only flags
- Use text labels and/or icon plus text for statuses and duplicate/dispute flags; color may reinforce but never be the sole cue.
- Provide accessible name/description and appropriate semantic status markup.
- Clearly explain that similarity flags are preliminary and human-reviewed.

## 360px accessibility floor
The requested 360px floor is a skill-specific constraint not present in PRD/AGENTS. Treat 360 CSS px as minimum viewport target unless an approved project design rule supersedes it:
- No horizontal page overflow at 360px.
- Inputs, actions, disclosures, provenance and status content remain reachable/readable.
- Test narrow layouts, keyboard navigation, focus visibility, labels, contrast, and reduced-motion behavior where relevant.
- Do not claim WCAG conformance without testing.

## Validation
Test responsive behavior at 360px and larger, keyboard-only operation, semantic labels/statuses, visible disclosures, loading/error states, and no frontend-only security gates.