---
name: dekora-prototype-port
description: Step-by-step procedure for turning a design-handoff prototype page (*.dc.html) into an Angular 21 signals component that looks and behaves identically. Use when building or rebuilding any page from the redesign.
---

# Porting a prototype page to Angular

Syntax reference: `design-handoff/docs/11-reading-the-prototype.md`.

## Procedure (per page)
1. **Read** `design-handoff/prototype/<Page>.dc.html` fully: `<helmet>` styles, markup, and the `Component` class (`constructor` state, `renderVals`, lifecycle).
2. **Open** the page in `design-handoff/website-preview/customer.html#<Page>` (or `owner.html#<Page>`) and click every control. Note every state.
3. **List** the screenshots for it: `screenshots/<area>/…png` and `screenshots/states/<Page>__*.png`.
4. **Split** into shared components (see the design-system skill) and page-specific parts. Reuse existing shared components first.
5. **State**: each `this.state` field → a `signal()`; each derived value in `renderVals` → `computed()`; each handler → a method. Remove style-string building: turn the two branches into CSS classes (`.chip`, `.chip--on`).
6. **Template**: `{{x}}` → `{{ x() }}`, `<sc-for>` → `@for (… ; track id)`, `<sc-if>` → `@if`, `onClick` → `(click)`, `onInput` → `(input)`. Drop `hint-*` attributes.
7. **Styles**: move inline styles into the component SCSS using tokens; keep exact px values for sizes, radii, gaps. Copy `@keyframes` verbatim.
8. **Data**: replace every `[PLACEHOLDER]` and sample list with API data (`design-handoff/docs/07-backend-and-data.md`). Keep sample data only in Storybook/dev pages.
9. **i18n**: every visible string goes to the MK/EN/AL translation files; English copy from the prototype is final.
10. **Accessibility**: keep `aria-label`s, `aria-pressed`, labels for inputs, focus rings, 40px targets.
11. **Verify** with the `dekora-visual-check` skill at 390px (and 1280px for owner pages) before marking it done.

## Page map
| Prototype | Angular target |
|---|---|
| Home | customer-app `pages/home` |
| Shop | `pages/shop` |
| Main | `pages/product-detail` |
| Cart | `pages/cart` |
| Checkout | `pages/checkout` |
| Success | checkout confirmation view (route `/checkout/success`) |
| Track | new `pages/track` (`/track`) |
| Account | `pages/profile` |
| Wishlist | `pages/wishlist` |
| SignIn | `pages/login`, `signup`, `forgot-password` (one page, three modes) + `reset-password` |
| FAQ | `pages/faq` |
| Legal | `pages/legal` (`/terms`, `/privacy`, `/refund-policy`) |
| NotFound | `**` route |
| HomeDesktop | computer layout of home (Phase 6) |
| AdminLogin | admin-app `pages/login` |
| AdminDash | `pages/overview` (absorbs `pages/analytics`) |
| AdminOrdersDesk | `pages/orders` |
| AdminProductsDesk | `pages/products` |
| AdminProduct | new `pages/product-editor` (wizard; replaces the product form modal) |
| AdminStorefront | `pages/homepage` (rename route label to Storefront) |
| AdminPeople | `pages/customers` + `pages/reviews` (tabs) |
| AdminSettings | new `pages/settings` (absorbs `notifications`, `faq`, team, saved colours) |

Helper: `scripts/extract-page.mjs <Page>` prints a page's CSS, state, and template separately for easier porting.
