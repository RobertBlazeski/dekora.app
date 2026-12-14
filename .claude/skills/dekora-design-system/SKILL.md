---
name: dekora-design-system
description: Dekora's visual system (tokens, type, radii, components, phone minimums, no-go list). Use whenever writing or reviewing any UI in customer-app or admin-app.
---

# Dekora design system

Full docs: `design-handoff/docs/02-design-system.md` and `03-components.md`. Tokens: `design-handoff/design-tokens/_tokens.scss` (install it as `frontend/shared/styles/_tokens.scss`).

## Always
- Use tokens (`var(--color-burgundy)` etc.), never new hex values. If a value is missing, take it from the prototype file and add a token.
- Fonts: Playfair Display (400/500 + italic) for display, Instrument Sans (400/500/600) for UI. Load Latin, Latin-ext and Cyrillic.
- Headlines put **one word in italic** ("Saved *gifts*").
- Primary action = burgundy fill `#8E1330` + paper text `#F7F1EA`, radius 14–16, height 52–56 for CTAs, 44 elsewhere.
- Secondary = transparent + 1px `#D6C6BC` + ink text.
- Cards: `#FFFDF9`, 1px `#E8DCD2`, radius 20. Images radius 16–28. Chips 999px. Sheets 28px top corners.
- Sticky header on every customer page (cream 96% + 10px blur, z 30).
- Phone first (390px design width). Must work from 360 to 430px with no horizontal scroll.

## Phone minimums (non-negotiable)
- Text ≥ 11px (eyebrows/badges only), captions 12px, body ≥ 14px, inputs 16px.
- Tap targets ≥ 40px tall (44px preferred). Text links acting as buttons get padding to 40px.
- Burgundy CTAs never cover content (no absolutely positioned buttons over text; sticky bottom bars reserve padding).

## Never
- Dark brown buttons or details.
- Sharp corners on images, buttons or cards.
- Generic "AI" look: no gradients on buttons, no emoji icons, no stock illustrations.
- Changing or redrawing the logo (`design-handoff/assets/logos/`).
- Copy that promises fast delivery, mentions a shop, or card payment.

## Components to build first (shared)
Primary/secondary/outline/dashed buttons · chip · segmented control · switch (spring knob) · radio card · date chip (incl. disabled Sunday) · input · card · bottom sheet + scrim · owner modal (full-screen on phone) · **save heart** (pop + ring + 8-dot burst only when turning on) · **Dekora coin** (`assets/icons/dekora-coin.svg`, spin/drop variants, never below 18px) · countdown strip · marquee · product card · ribbon preview · stepper · status stepper · tick-off checklist · data rows (stack below 760px) · toast · empty state.

Build a `/dev/components` page showing every component in every state and compare it with the prototype.

## Product photos
- Real photos only, shown as they are: never cut out, never AI-regenerate, never colour-grade a product photo.
- Every product image is 4:5 (cropped by the owner with the existing pan + zoom cropper), `object-fit: cover`, rounded (20px in cards, 28px in the gallery), blush `#F3E3DE` placeholder. Shop grid uses 4:5 too, not the prototype's 3:4.
- Rules: `design-handoff/docs/12-product-photos.md`.
