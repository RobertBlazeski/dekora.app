# Dekora: project guide for Claude Code

Dekora is a gift and decor shop in Tetovo, North Macedonia (online only, no physical shop). This repo has an ASP.NET Core 9 API (`backend/Dekora.Api`, EF Core + PostgreSQL) and two Angular 21 apps using signals (`frontend/projects/customer-app` with SSR, `frontend/projects/admin-app`), shared styles in `frontend/shared/styles`, i18n MK (default) / EN / AL, deployed with Docker + Caddy on Hetzner.

## A redesign is in progress
Everything about it is in `design-handoff/`. Start with `design-handoff/README.md`, then `design-handoff/docs/10-build-plan.md`.

Source of truth, in order:
1. `design-handoff/prototype/*.dc.html`: exact markup, copy, CSS, keyframes, logic
2. `design-handoff/website-preview/customer.html` and `owner.html`: the prototype running as two websites (open in a browser)
3. `design-handoff/screenshots/**`
4. `design-handoff/docs/*.md`

## Project skills (in `.claude/skills/`, use them)
| Skill | Use when |
|---|---|
| `dekora-business-rules` | Anything touching delivery, dates, prices, payment, coins, personalisation, orders, checkout |
| `dekora-design-system` | Writing any UI: tokens, components, sizes, the no-go list |
| `dekora-prototype-port` | Turning a prototype page into an Angular component |
| `dekora-animations` | Implementing or checking any motion |
| `dekora-owner-dashboard` | Any admin-app page: shell, responsive rules, roles, auto-translation |
| `dekora-visual-check` | Before calling any screen done: screenshot diff against the preview |

## Hard rules (short version — full list in the business-rules skill)
- ELS Kargo, 3–7 days. No Sunday delivery. Saturday = ELS office pickup only. One delivery fee for all cities.
- Tetovo = no courier; "We'll call you to arrange a pickup time and place"; no fee. Never mention a shop, address or opening hours.
- Cash only. No card payment in the UI. No gift-recipient fields.
- Lettering on the ribbon (bouquets, boxes) or on the balloon (balloon products), never both; free until 14 Feb, then 100 ден.
- Loyalty points are called **Dekora coins** in the UI, always with the coin icon.
- Burgundy `#8E1330` for actions. Never dark-brown buttons. Soft radii everywhere. Text ≥ 11px, tap targets ≥ 40px.
- Remove no old feature (`design-handoff/docs/08-feature-parity.md`).
- Every data change gets an EF migration; never drop a column with data.

## Working agreements
- Work phase by phase; list files before a phase, report and tick boxes after it.
- Ask before destructive changes, payment changes, or when a rule conflicts with the code.
- Commit after each green phase on the `redesign` branch with a clear message.
