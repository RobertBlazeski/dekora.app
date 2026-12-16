# Dekora redesign: handoff package

Everything needed to rebuild the Dekora shop and owner dashboard so they look and behave exactly like the approved preview.

**Live previews (the reference):**
- Design canvas with every screen: https://claude.ai/artifact/W2tLgwS3gb4Z6GA2MyE3SL
- Shop as a working website: https://claude.ai/artifact/6mo5nYQjDTVNWbosNy3yp9
- Owner dashboard as a working website: https://claude.ai/artifact/H6BjUK2KDv3FBnRrPpngdx
(private until the owner shares them)

**Run it yourself:** open `website-preview/customer.html` and `website-preview/owner.html` in a browser (no server needed). They run the exact prototype files with every animation and interaction, so you can click through and compare your build with them side by side.

## How to use this

1. Make a new git branch (`redesign`), then copy this whole folder into the root of the repo as `design-handoff/`
   (repo: `github.com/RobertBlazeski/dekora.app`).
2. Follow `claude-setup/SETUP.md`: copy `CLAUDE.md`, the 6 project skills (`.claude/skills/`), `.claude/settings.json` and `.mcp.json` into the repo root; install the TypeScript LSP plugin; approve the Playwright and Angular MCP servers.
3. Open Claude Code in the repo and paste the message in `CLAUDE_CODE_PROMPT.md`.
4. Let it work phase by phase (`docs/10-build-plan.md`). Review each phase against the screenshots before it moves on.

## What's inside

| Folder / file | What it is |
|---|---|
| `CLAUDE_CODE_PROMPT.md` | The exact message to start Claude Code with |
| `claude-setup/` | Copy into the repo root: `CLAUDE.md`, 6 Dekora skills, plugin settings, MCP servers (Playwright, Angular CLI). Instructions in `claude-setup/SETUP.md` |
| `docs/01-brief-and-rules.md` | Business rules that must not be broken (delivery, cash only, Tetovo pickup, coins, languages) |
| `docs/02-design-system.md` | Colours, type, spacing, radii, shadows, tone of voice |
| `docs/03-components.md` | Every reusable piece: buttons, chips, switches, sheets, heart, coin, stepper… |
| `docs/04-animations.md` | The choreography of every animation, with timings and easing |
| `docs/animations-extracted.md` | All 51 keyframes and the classes that use them, copied out of the prototype |
| `docs/05-customer-screens.md` | Every customer screen: layout, states, behaviour, data |
| `docs/06-owner-screens.md` | Every owner (admin) screen, computer and phone |
| `docs/07-backend-and-data.md` | Database and API changes, mapped to the existing .NET entities |
| `docs/08-feature-parity.md` | Old site feature → where it lives now (nothing may be lost) |
| `docs/09-personas-and-stories.md` | Six personas and 30 stories = the acceptance tests |
| `docs/10-build-plan.md` | Phased task list with checkboxes |
| `docs/11-reading-the-prototype.md` | How to read the `.dc.html` prototype files |
| `docs/12-product-photos.md` | How real product photos are framed and cropped (shown as they are: no cutouts, no AI, no colour grade) |
| `photos/` | Example of the approved shop grid with real photos |
| `design-tokens/` | `tokens.css`, `_tokens.scss` (drop-in for `frontend/shared/styles/`), `tokens.json` |
| `website-preview/` | The prototype as two clickable websites (customer, owner). Open in a browser; phone-width works best for the customer one |
| `prototype/` | The source of every preview screen (`*.dc.html`) + `canvas.json`. **Source of truth** for markup, copy, styles, animations and interaction logic |
| `screenshots/customer/` | Full-length captures of every customer page (phone, 390px) + computer home |
| `screenshots/owner-computer/` | Owner pages at 1280px |
| `screenshots/owner-phone/` | Owner pages at 390px |
| `screenshots/states/` | interaction states: open sheets, wizard steps, filled forms, empty states… named `Screen__state.png` |
| `motion/` | GIFs of the key animations: save-heart, Dekora coin, review thank-you + coins, own review appearing, checkout coins, order coins earned. Compare your build against these |
| `assets/logos/` | Wordmark, emblem, badge (SVG + PNG). Never redraw or recolour the logo |
| `assets/icons/` | Dekora coin SVG, heart outline / filled SVG |

## Golden rules

- **Match the screenshots and the prototype, not memory.** If a detail is unclear, open the matching `prototype/*.dc.html` file: its markup and CSS are exact.
- **Remove nothing the old site could do.** `docs/08-feature-parity.md` lists every old feature and where it lives now.
- **Honesty in copy.** Delivery is 3–7 days with ELS Kargo, no Sundays, cash only, Tetovo is pickup by phone arrangement, and there is no physical shop.
- `[PLACEHOLDERS]` in brackets (`[PRICE]`, `[N]`, `[DATE]`, `[PHONE]`) are real data from the API, never literal text.
