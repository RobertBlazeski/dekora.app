# Message to paste into Claude Code

Copy everything between the lines.

---

You're rebuilding the Dekora shop (customer site) and owner dashboard (admin) in this repo so they match an approved redesign exactly. Everything you need is in `design-handoff/`.

**Tools set up for you:** `CLAUDE.md` and six project skills in `.claude/skills/` (`dekora-business-rules`, `dekora-design-system`, `dekora-prototype-port`, `dekora-animations`, `dekora-owner-dashboard`, `dekora-visual-check`), plus the Playwright and Angular CLI MCP servers. Use the skills: port every page with `dekora-prototype-port`, and finish every page with `dekora-visual-check` (run `compare.mjs` and fix differences). If a skill or MCP server is missing, tell me and point me to `design-handoff/claude-setup/SETUP.md`.

**Read first, in this order:**
1. `design-handoff/README.md`
2. `design-handoff/docs/01-brief-and-rules.md` (business rules you must not break)
3. `design-handoff/docs/11-reading-the-prototype.md` (how to read the prototype files)
4. `design-handoff/docs/10-build-plan.md` (the phases you'll work through)

**Source of truth, in priority order:**
1. `design-handoff/prototype/*.dc.html`: exact markup, copy, CSS, keyframes and interaction logic for every screen
2. `design-handoff/screenshots/**`: what each screen and state must look like
3. `design-handoff/docs/*.md`: behaviour, data and rules the prototype can't show

**Stack (keep it):** ASP.NET Core 9 API + EF Core/PostgreSQL in `backend/Dekora.Api`, Angular 21 with signals in `frontend/projects/customer-app` (SSR) and `frontend/projects/admin-app`, shared styles in `frontend/shared/styles`, i18n MK / EN / AL. Docker / Caddy deployment stays as is.

**How to work:**
- Go phase by phase as `docs/10-build-plan.md` describes. At the start of each phase, list the files you'll touch. At the end, tick the boxes and tell me what to look at.
- Replace `frontend/shared/styles/_tokens.scss` with `design-handoff/design-tokens/_tokens.scss` first, then build the shared components from `docs/03-components.md` before any page.
- Copy keyframes and timings exactly from the prototype. Don't "improve" easing, durations, radii or colours.
- Every animation must respect `prefers-reduced-motion` (fade instead of move).
- Write EF Core migrations for every data change in `docs/07-backend-and-data.md`. Never drop a column that has data; migrate it.
- Keep every feature in `docs/08-feature-parity.md` working. If something in the old code has no place in the new design, stop and ask me.
- `[PLACEHOLDER]` text in the prototype (`[PRICE]`, `[N]`, `[DATE]`…) means real API data.
- Use the logo files in `design-handoff/assets/logos/` as they are.
- Phone first: every customer page is designed at 390px. Owner pages must work at 390px and 1280px+.
- When a phase is done, run the app and compare each screen with its screenshot side by side. Fix differences before moving on.
- Ask me before anything destructive, before changing payment methods, or if a rule in `01-brief-and-rules.md` seems to conflict with the code.

Start with Phase 0 from the build plan: read everything, audit the current code against `docs/08-feature-parity.md`, and reply with your plan and any questions before writing code.

---
