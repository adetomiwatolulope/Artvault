
# ArtVault — Design System Rules

> **Mandatory rules for all AI coding agents.** Follow the root `AGENTS.md` and ArtVault PRD v2.0. The supplied Figma token export is the visual source of truth. Use the actual CSS custom properties generated from that export; do not invent a competing design system.

## 1. Authority

1. Inspect the repository's token stylesheet before styling any component.
2. Use its existing CSS variable names. The source token labels below describe the design values; they are not permission to invent CSS variable names.
3. Do not duplicate token values in component styles, inline styles, Tailwind configuration, or one-off constants.
4. Do not create a second palette, spacing scale, typography scale, shadow system, or radius system.
5. If a required token is missing, identify the gap and request approval for a token addition.
6. If repository variables differ in name from the source labels here, map to the existing variables; do not rename tokens merely to match this document.

## 2. Visual identity

ArtVault's supplied identity uses deep green-teal, teal accents, dark green tertiary colour, neutral greys, and distinct semantic status colours.

- Primary green-teal is the main brand/action colour.
- Secondary teal supports accents and emphasis.
- Tertiary deep green supports secondary brand surfaces and contrast.
- Neutral colours establish text, border, and background hierarchy.
- Error, warning, success, and info colours communicate semantic states only.

Do not replace the palette with generic blue SaaS styling, arbitrary purple gradients, or unrelated colour trends.

## 3. Colour tokens

### Key colours

| Token role | Supplied value |
|---|---|
| Primary key | `#012624` |
| Secondary key | `#04958d` |
| Tertiary key | `#003330` |
| Neutral key | `#1e1e1e` |
| Neutral variant key | `#444444` |
| Error key | `#ba0d10` |
| Info key | `#0d2aba` |
| Warning key | `#ba7b0d` |
| Success key | `#04802e` |

### Primary tonal palette

| Tone | Value |
|---:|---|
| 0 | `#000000` |
| 10 | `#01322f` |
| 20 | `#03635e` |
| 30 | `#04958d` |
| 40 | `#05c7bc` |
| 50 | `#07f8eb` |
| 60 | `#38faef` |
| 70 | `#6afbf3` |
| 80 | `#9cfcf7` |
| 90 | `#cdfefb` |
| 95 | `#e6fefd` |
| 98 | `#f5fffe` |
| 99 | `#faffff` |
| 100 | `#ffffff` |

The supplied secondary tonal scale currently follows the same values as the primary scale. The tertiary scale has its own values: always read it from the source token export; do not derive it from the primary scale.

### Neutral palette

The exported neutral and neutral-variant scales include tones `0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 98, 99, 100`.

Supplied neutral values:

| Tone | Value |
|---:|---|
| 0 | `#000000` |
| 10 | `#1a1a1a` |
| 20 | `#333333` |
| 30 | `#4d4d4d` |
| 40 | `#666666` |
| 50 | `#808080` |
| 60 | `#999999` |
| 70 | `#b3b3b3` |
| 80 | `#cccccc` |
| 90 | `#e6e6e6` |
| 95 | `#f2f2f2` |
| 98 | `#fafafa` |
| 99 | `#fcfcfc` |
| 100 | `#ffffff` |

The neutral-variant scale is separately defined. Use its actual exported variables; do not assume neutral and neutral-variant tokens are interchangeable.

### Semantic colour roles

The token export includes a `Color Roles` collection. Prefer semantic role tokens over primitive palette values for normal component styling.

- Page and container backgrounds: surface roles.
- Text: matching on-surface roles.
- Primary controls: primary and matching on-primary roles.
- Secondary controls: secondary and matching on-secondary roles.
- Borders and separators: outline roles.
- Inverse surfaces: matching inverse text roles.
- Status messages: semantic error, warning, success, or info roles.

Never pair foreground and background colours by guesswork. Use matching on-colour roles and verify contrast. Do not use status colours decoratively or communicate status through colour alone.

## 4. Typography

The supplied system uses **Lora** for display styles and **DM Sans** for all other text styles. Do not substitute another font without approval.

### Display

| Style | Font | Weight | Size | Line height | Letter spacing |
|---|---|---:|---:|---:|---:|
| Display large | Lora | 600 | 64px | 96px | -4px |
| Display medium | Lora | 600 | 48px | 72px | -3px |
| Display small | Lora | 600 | 32px | 48px | -2px |

Use display typography for prominent brand/editorial moments, not routine form labels or dense dashboard content.

### Headline

| Style | Font | Weight | Size | Line height | Letter spacing |
|---|---|---:|---:|---:|---:|
| Headline large | DM Sans | 500 | 32px | 48px | -1.55px |
| Headline medium | DM Sans | 500 | 28px | 42px | -1.35px |
| Headline small | DM Sans | 500 | 24px | 36px | -1px |

### Title

| Style | Font | Weight | Size | Line height | Letter spacing |
|---|---|---:|---:|---:|---:|
| Title large | DM Sans | 500 | 22px | 33px | -1px |
| Title medium | DM Sans | 600 | 16px | 24px | -0.85px |
| Title small | DM Sans | 500 | 14px | 21px | -0.75px |

### Body

| Style | Font | Weight | Size | Line height | Letter spacing |
|---|---|---:|---:|---:|---:|
| Body large | DM Sans | 500 | 16px | 24px | -0.85px |
| Body medium | DM Sans | 500 | 14px | 21px | -0.75px |
| Body small | DM Sans | 500 | 12px | 20px | -0.75px |

### Label

| Style | Font | Weight | Size | Line height | Letter spacing |
|---|---|---:|---:|---:|---:|
| Label large | DM Sans | 400 | 14px | 21px | -0.9px |
| Label medium | DM Sans | 400 | 12px | 20px | -0.75px |
| Label small | DM Sans | 500 | 11px | 19px | -0.8px |

Do not use the smallest label style for essential legal, security, certificate, or payment disclosures.

### Typography implementation

- Load Lora and DM Sans through the repository's established font-loading mechanism.
- Avoid duplicate font files and unnecessary weights.
- Use defined type styles rather than arbitrary font sizes and weights.
- Preserve the supplied line heights and letter spacing for matching styles.
- Allow headings and labels to wrap on small screens.
- Do not shrink important text to force it into a layout.

## 5. Spacing system

Use the supplied spacing tokens:

| Source token label | Value |
|---|---:|
| No spacing | 0px |
| Extremely small spacing | 2px |
| Extra extra small spacing | 4px |
| Extra small spacing | 8px |
| Small spacing | 12px |
| Medium spacing | 16px |
| Small large spacing | 20px |
| Large spacing | 24px |
| Extra large spacing | 32px |
| Extra extra large spacing | 40px |
| Very large spacing | 48px |
| Extremely large spacing | 64px |

Use these tokens for component padding, form gaps, cards, page sections, grids, lists, dialogs, and navigation. Do not introduce arbitrary margin or padding values when a supplied token fits. Do not use oversized gaps to conceal poor layout structure.

## 6. Elevation and shadows

The supplied effect tokens are:

| Token | Shadow |
|---|---|
| Soft shadow | `2px 2px 20px 0 #0000001f` |
| Medium shadow | `2px 4px 6px 0 #00000047` |
| Hard shadow | `4px 6px 8px 0 #00000052` |

Use soft shadow for subtle separation, and medium or hard shadow only when hierarchy requires stronger elevation. Do not apply shadows to every card, input, or container. Do not invent new shadows when a supplied effect token fits.

## 7. Radius, borders, and other token families

The supplied export may contain additional component, border, radius, or other token collections. Use exact values and CSS variables from the source export and generated application stylesheet.

Do not infer missing radius values from screenshots or substitute arbitrary `border-radius` values. If a required treatment has no token, identify the missing token and request approval before creating a global value.

## 8. Component rules

### Buttons
- Use the shared button component and established variants.
- Use semantic brand roles for primary and secondary actions.
- Provide hover, focus, pressed, disabled, and loading states.
- Do not style destructive actions as ordinary primary actions.
- Do not make an action appear enabled when the server will reject it.

### Forms
- Use consistent field heights, labels, help text, and validation states.
- Use semantic error roles for invalid fields.
- Associate every input with a visible or programmatic label.
- Keep field spacing consistent with the spacing scale.
- Preserve entered values after validation failures where practical.

### Cards and panels
- Use semantic surface roles.
- Apply elevation only where needed.
- Use consistent internal padding and gaps.
- Avoid nesting elevated cards without a clear hierarchy.

### Tables and data views
- Maintain readable row spacing and clear column hierarchy.
- Keep ownership, provenance, and review information visible.
- Do not use colour alone to distinguish status.
- Support narrow viewports without silently hiding important data.

### Dialogs and overlays
- Use shared dialog and overlay patterns.
- Keep keyboard focus within an open modal and return focus when it closes.
- Provide a clear title and accessible close action.
- Use the correct surface and elevation roles.

## 9. ArtVault trust and status presentation

The interface must accurately represent actual product guarantees.

### Artwork verification
- Show `VERIFIED` only after required checks and authorized reviewer action.
- Do not use green styling to imply verification before that state exists.
- Make `DRAFT` and `PENDING_VERIFICATION` clear and distinguishable.

### Ownership and provenance
- Distinguish current ownership from historical ownership.
- Present timestamps and transfer events clearly.
- Do not hide provenance history for artworks in `DISPUTED` status.
- Make frozen and pending transfers distinct from confirmed transfers.

### Duplicate detection
- Present AI similarity as an advisory flag.
- Never label an AI match as proof of forgery or authenticity.
- Make pending human review clear.

### Certificates
Wherever a certificate is displayed, show the required disclosure: ArtVault stores and hashes the uploaded certificate but does not verify the legitimacy of its issuing authority. Do not bury this disclosure in tiny or low-contrast text.

## 10. Accessibility and interaction

- Use semantic HTML.
- Make all interactive controls keyboard accessible.
- Provide visible focus indicators.
- Meet the project's adopted contrast requirements.
- Never rely on colour alone for status, errors, or success.
- Give icon-only controls accessible names.
- Provide meaningful alt text for informative artwork images.
- Respect reduced-motion preferences.
- Ensure dialogs, menus, and popovers have correct focus behaviour.
- Make touch targets usable on mobile devices.

Do not remove browser focus styles without an accessible replacement.

## 11. Responsive design

- Build for mobile, tablet, and desktop widths.
- Use repository breakpoints or actual breakpoint tokens if supplied.
- Do not invent a competing breakpoint scale.
- Prevent horizontal overflow in ordinary page content.
- Allow typography and layouts to adapt without clipping.
- Keep important actions and trust disclosures visible on small screens.
- Test forms, artwork details, provenance history, tables, and dialogs at narrow and wide viewports.

## 12. Motion

Use motion only when it clarifies a state change or interaction. Prefer existing motion tokens and conventions. Avoid distracting animation, do not delay critical actions, respect reduced-motion settings, and never imply success before the server confirms it.

## 13. Prohibited design shortcuts

AI agents must not:
- Invent new brand colours.
- Replace Lora or DM Sans with unrelated fonts.
- Add arbitrary spacing, shadow, or radius values where tokens exist.
- Create one-off styles that duplicate shared components.
- Use status colours decoratively.
- Use colour as the only status signal.
- Add gradients or effects absent from the supplied system without approval.
- Hide important disclosures in low-contrast or tiny text.
- Create a visual claim that contradicts backend state.
- Present future-phase features as available in Phase 1.

## 14. UI completion checklist

Before marking UI work complete, verify:
1. Existing design-token CSS variables are used.
2. No unnecessary hardcoded visual values were introduced.
3. Lora and DM Sans are used in their defined roles.
4. Typography matches the supplied scale.
5. Spacing follows the supplied scale.
6. Shadows use supplied effect tokens.
7. Semantic surface, text, outline, and status roles are applied correctly.
8. Keyboard focus and accessible labels work.
9. Loading, empty, error, disabled, and success states are handled.
10. Responsive layouts do not clip or hide important information.
11. Certificate and AI disclosures are accurate and readable.
12. No UI implies an unimplemented future-phase feature is live.

A page that functions but ignores the supplied design system is not complete.
