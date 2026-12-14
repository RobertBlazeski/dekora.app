#!/usr/bin/env node
// Usage: node .claude/skills/dekora-prototype-port/scripts/extract-page.mjs Checkout
// Prints the page's CSS, initial state, template and logic from design-handoff/prototype/<Page>.dc.html
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const page = process.argv[2];
if (!page) { console.error('Usage: extract-page.mjs <Page>  (e.g. Checkout, Main, AdminOrdersDesk)'); process.exit(1); }
const file = resolve(process.cwd(), 'design-handoff/prototype', `${page}.dc.html`);
const src = readFileSync(file, 'utf8');

const helmet = (src.match(/<helmet>([\s\S]*?)<\/helmet>/) || [])[1] || '';
const css = [...helmet.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1].trim()).join('\n\n');
const tpl = src.slice(src.indexOf('</helmet>') + 9, src.indexOf('</x-dc>')).trim();
const code = (src.match(/data-dc-script[^>]*>([\s\S]*?)<\/script>/) || [])[1] || '';
const state = (code.match(/this\.state\s*=\s*(\{[\s\S]*?\});/) || [])[1] || '(none)';
const holes = [...new Set([...tpl.matchAll(/\{\{\s*([\w.$]+)\s*\}\}/g)].map(m => m[1]))].sort();
const placeholders = [...new Set([...tpl.matchAll(/\[[A-Z][A-Z .#0-9]*\]/g)].map(m => m[0]))].sort();
const keyframes = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]);

const line = t => `\n${'='.repeat(8)} ${t} ${'='.repeat(8)}\n`;
console.log(line(`${page}: CSS (${keyframes.length} keyframes: ${keyframes.join(', ')})`) + css);
console.log(line('Initial state → signals') + state);
console.log(line('Template bindings') + holes.join('\n'));
console.log(line('API placeholders to replace with real data') + (placeholders.join('  ') || '(none)'));
console.log(line('Logic (renderVals → computed / methods)') + code.trim());
console.log(line('Template') + tpl);
