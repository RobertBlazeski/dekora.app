#!/usr/bin/env node
// Compare a built page with the approved preview.
// Usage:
//   node .claude/skills/dekora-visual-check/scripts/compare.mjs Checkout
//   node .claude/skills/dekora-visual-check/scripts/compare.mjs Main --state "button:has-text('Add to bag')" --wait 2400
//   node .claude/skills/dekora-visual-check/scripts/compare.mjs --all
// Needs: npm i -D playwright pixelmatch pngjs && npx playwright install chromium
import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(resolve(here, 'routes.json'), 'utf8'));
const root = process.cwd();
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const state = flag('--state');
const waitMs = Number(flag('--wait') || 900);
const pages = args.includes('--all') ? Object.keys(cfg.pages) : [args.find(a => !a.startsWith('--') && a !== state && a !== flag('--wait'))];
if (!pages[0]) { console.error('Give a page name (e.g. Checkout) or --all'); process.exit(1); }

const previewUrl = (name, app) => pathToFileURL(resolve(root, 'design-handoff/website-preview', app === 'admin' ? 'owner.html' : 'customer.html')).href + '#' + name;
const buildUrl = (p) => (p.app === 'admin' ? cfg.adminBase : cfg.customerBase) + p.build;

const browser = await chromium.launch();
let worst = 0;
for (const name of pages) {
  const p = cfg.pages[name];
  if (!p) { console.warn(`Unknown page ${name}`); continue; }
  for (const width of p.widths) {
    const height = width < 800 ? 844 : 900;
    const dir = resolve(root, 'visual-check', `${name}-${width}${state ? '-state' : ''}`);
    mkdirSync(dir, { recursive: true });
    const shots = {};
    for (const [label, url] of [['preview', previewUrl(name, p.app)], ['build', buildUrl(p)]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      try {
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1200);
        if (state) { await page.locator(state).first().click(); await page.waitForTimeout(waitMs); }
        shots[label] = await page.screenshot({ path: resolve(dir, `${label}.png`) });
      } catch (e) {
        console.error(`${name} ${width}px ${label}: ${e.message}`);
      }
      await page.close();
    }
    if (!shots.preview || !shots.build) continue;
    const a = PNG.sync.read(shots.preview), b = PNG.sync.read(shots.build);
    const w = Math.min(a.width, b.width), h = Math.min(a.height, b.height);
    const crop = (img) => { const o = new PNG({ width: w, height: h }); PNG.bitblt(img, o, 0, 0, w, h, 0, 0); return o; };
    const diff = new PNG({ width: w, height: h });
    const n = pixelmatch(crop(a).data, crop(b).data, diff.data, w, h, { threshold: 0.12 });
    writeFileSync(resolve(dir, 'diff.png'), PNG.sync.write(diff));
    const pct = (100 * n / (w * h));
    worst = Math.max(worst, pct);
    console.log(`${name.padEnd(18)} ${String(width).padStart(4)}px  ${pct.toFixed(2)}% different  → ${dir}`);
  }
}
await browser.close();
console.log(`\nWorst: ${worst.toFixed(2)}%. Open diff.png files; text from placeholders vs real data is expected to differ.`);
