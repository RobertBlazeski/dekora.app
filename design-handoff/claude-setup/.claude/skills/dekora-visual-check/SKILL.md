---
name: dekora-visual-check
description: Compare a built Dekora screen with the approved preview using Playwright screenshots and a pixel diff, at 390px and 1280px. Use before marking any page, component or phase as done.
---

# Visual check against the preview

The reference is `design-handoff/website-preview/customer.html` and `owner.html` (the real prototype running) plus `design-handoff/screenshots/`.

## One-time setup
```bash
npm i -D playwright pixelmatch pngjs
npx playwright install chromium
```

## Run
1. Start the app(s): customer on `http://localhost:4200`, admin on `http://localhost:4201` (adjust in `scripts/routes.json`).
2. Seed the dev database with the sample data so text lengths match (or accept text differences and focus on layout).
3. Compare one page or all:
```bash
node .claude/skills/dekora-visual-check/scripts/compare.mjs Checkout
node .claude/skills/dekora-visual-check/scripts/compare.mjs --all
```
Outputs go to `visual-check/<Page>-<width>/`: `preview.png`, `build.png`, `diff.png`, and a % difference.

## How to judge
- Placeholders (`[PRICE]`) vs real data will differ: ignore text content, check positions, sizes, colours, radii, spacing, fonts.
- Over 3% different outside text areas = investigate. Open `diff.png` and fix.
- Check interaction states too: open the same sheet/menu/step in both and screenshot (the script's `--state "<css selector to click>"` option clicks before capturing).
- Look at `design-handoff/screenshots/states/` for each state's expected look.
- Phone: 390×844. Also spot-check 360 and 430 for overflow. Owner pages also at 1280×900.

If the Playwright MCP server is installed (see `design-handoff/claude-setup/SETUP.md`), you can also navigate both pages interactively and take screenshots through it.
