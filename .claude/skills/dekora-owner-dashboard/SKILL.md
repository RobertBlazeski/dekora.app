---
name: dekora-owner-dashboard
description: Rules for the Dekora owner dashboard (admin-app): responsive shell, roles, page structure, orders workflow, product wizard, auto-translation. Use for any admin-app work.
---

# Dekora owner dashboard

Full spec: `design-handoff/docs/06-owner-screens.md`. Prototypes: `design-handoff/prototype/Admin*.dc.html` (computer) and `Admin*Phone.dc.html` (same markup at 390px). Preview: `design-handoff/website-preview/owner.html`.

## Shell
- ≥760px: 230px sidebar (emblem + wordmark, nav with order badge, View shop, signed-in name), fluid main `padding: 28px clamp(16px,3vw,40px) 60px`.
- <760px: sidebar hidden; small top bar; **sticky bottom tab bar** (Home, Orders, Products, Shop, People, Settings) with red dot for unopened orders; tables become stacked rows; order detail opens full-screen with "← All orders"; modals become full-screen.
- One codebase for both — media queries, no separate phone pages.

## Roles
`OrdersOnly` (Overview + Orders), `OrdersAndProducts` (+ Products), `Owner` (everything). Hide nav items and guard routes + API.

## Must-haves
- Overview: live new-order toast (SignalR or polling), stat tiles, Needs attention list, sale switch, chart (Sales/Orders/Visitors × 7d/30d/Year), top products, by category.
- Orders: status tabs, search, filter chips, unread dot, detail with product photos, big lettering/card text, tick-off checklist (persisted), confirmation-call toggle, ELS vs Tetovo statuses, print slip, copy for ELS, edit, cancel/restore/delete, New order with **paste DM link** prefill.
- Products: categories manager, filters, quick toggles (sold out, top pick), duplicate, delete with confirm.
- Product wizard: 6 steps, sticky Back/Next, live preview (desktop), name required before step 2, colour gallery with "Add & save to gallery", per-size sale price, quantity calculator, extras with "ask for text", publish → full-screen "It's *live*!" dialog with "See it in the shop".
- Storefront, Customers & reviews, Settings (7 sections) as in the doc.

## Auto-translation
Owner writes in Macedonian. On save, the API fills EN and AL for any field whose `*IsManual` flag is false (MyMemory via the existing TranslationController, server-side). Editing a translation chip sets the flag. No per-field "Translate" buttons.

## Plain words
"Handed to ELS" not "Shipped", "Wrapping" not "Preparing", "Ready for pickup" / "Picked up" for Tetovo, "Dekora coins" not "points".
