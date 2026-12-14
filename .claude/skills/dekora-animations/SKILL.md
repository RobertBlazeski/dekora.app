---
name: dekora-animations
description: How to implement Dekora's motion exactly (parcel add-to-bag, bag sheet, save heart, Dekora coin, wizard, toasts, drawers). Use when adding or reviewing any animation or transition.
---

# Dekora animations

Choreography and timings: `design-handoff/docs/04-animations.md`. Every keyframe, copied verbatim: `design-handoff/docs/animations-extracted.md`. Reference motion: `design-handoff/motion/*.gif` and the two website previews.

## Rules
1. **Copy keyframes and easing exactly** from the prototype. Do not "improve" durations, curves or distances.
2. Use plain CSS keyframes in component styles (preferred) or the Web Animations API for measured paths. Angular `@angular/animations` is optional; don't mix styles for the same element.
3. Animate only `transform`, `opacity`, `stroke-dashoffset`.
4. Retrigger one-shot animations by toggling a class or re-mounting with `@if` (the prototype re-mounts burst elements via `sc-if`).
5. Respect `prefers-reduced-motion: reduce`: replace movement with ≤150ms fades; stop marquees, spinning coins and confetti.
6. Sequence with `setTimeout` only when the prototype does (e.g. parcel: count +1 at 1560ms, sheet at 1900ms). Clear timers in `ngOnDestroy` / `DestroyRef`.

## Key choreographies
- **Parcel add-to-bag** (product page): rise .42s → vertical band at 450ms → horizontal band 620ms → bow 820ms → fly to the bag 950ms (X and Y on separate wrappers with different easings + shrink/rotate) → bag squash + count flip 1560ms → bag sheet 1900ms (line draw, staggered items). **Measure** the button→bag-icon distance at runtime instead of the prototype's fixed 171px / −494px.
- **Add-on wrap** in the bag sheet: press .5s spring, bands at 100/250ms, bow at 420ms, label "Wrapped ✓".
- **Save heart**: on only: `hrtPop` .5s, `hrtRing` .5s, 8 × `hrtDot` .55s (burgundy/gold).
- **Coin**: `coinSpin` 2.4s infinite on feature coins; `coinDrop` .6s once when coins are earned.
- **Menu drawer** (Home): `hmDrawer` .45s `cubic-bezier(.16,1,.3,1)` from the left, staggered `hmItem` links; **search** drops from the top (`hmDrop`).
- **Owner**: `adIn` stagger, `adSlide` detail panel, `adBar` chart bars, `adPulse` unread dot, wizard step slide + progress width .4s, publish dialog (`pbIn`, `pbPop`, `pbDraw` tick, `pbConf` confetti).

## Check
Record the build and the preview at the same route (Playwright video or frame screenshots every 60ms) and compare frame by frame for the parcel, heart and publish dialog.

## Reviews and coins (added later, same rules)
- Review thank-you, coin fall, own-review glow, checkout coin meter and coins pour: timings in `design-handoff/docs/04-animations.md` (sections "Reviews → thank-you → coins" and "Checkout coins").
- Reference recordings: `design-handoff/motion/review-thanks-coins.gif`, `review-appears.gif`, `checkout-coins.gif`, `order-coins-earned.gif`. Record yours at the same moments and compare side by side before ticking the task.
- Replay trick: animations that must replay on every tap use two identical keyframes (A/B) and swap the class; keep that.
