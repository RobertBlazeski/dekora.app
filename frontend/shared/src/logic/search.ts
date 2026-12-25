import { Category } from '../models/category.model';
import { ListSize, ProductListItem } from '../models/product.model';
import { distance, fold, stem, words } from './fold';
import { Tone } from './harmony';
import { sizesOf } from './sizes';
import { Kind, isFlowers, kindOf, namesSweets } from './traits';

/** What the shop understood from the words, shown back to the customer as chips. */
export interface Understood { tone?: Tone; kind?: Kind; occasion?: string; max?: number; min?: number; /** "комплет", "комбинација", "set": wants several things together. */ combo?: boolean }
export interface SearchResult {
  items: ProductListItem[];
  /** The same search just above the budget that was typed, the cheapest first: shown apart, never mixed in. */
  over: OverItem[];
  understood: Understood;
  /** Set when a word was read as another one ("бует" → "букет"). */
  corrected: string | null;
  /** Nothing had every word: these have most of them. */
  close: boolean;
}

const TONES: [string, Tone][] = [
  ['crven', 'red'], ['bord', 'red'], ['kuk', 'red'], ['red', 'red'], ['roze', 'pink'], ['rozov', 'pink'], ['rozev', 'pink'], ['pink', 'pink'], ['zlat', 'gold'], ['gold', 'gold'], ['kremast', 'cream'],
  ['krem', 'cream'], ['bel', 'cream'], ['white', 'cream'], ['bardh', 'cream'], ['cream', 'cream'], ['bezov', 'beige'], ['beige', 'beige'], ['kafe', 'brown'], ['brown', 'brown'], ['plav', 'blue'], ['sin', 'blue'], ['blue', 'blue'], ['kalt', 'blue'],
];
const KINDS: [string, Kind][] = [
  ['mece', 'bear'], ['mecin', 'bear'], ['medo', 'bear'], ['tedi', 'bear'], ['bear', 'bear'], ['ari', 'bear'], ['arus', 'bear'], ['plis', 'bear'],
  ['buket', 'bouquet'], ['bouk', 'bouquet'], ['cvek', 'bouquet'], ['cvet', 'bouquet'], ['flower', 'bouquet'], ['lule', 'bouquet'],
  ['kuti', 'box'], ['box', 'box'],
];
/** One way only: what people type → what the shop calls it (as in SearchMatcher.cs, and a few more). */
const SYN: [string, string[]][] = [
  ['ruz', ['roz']], ['trend', ['roz', 'rose']], ['majk', ['zena']], ['mama', ['zena']], ['mami', ['zena']], ['nena', ['zena']], ['mom', ['zena']], ['mother', ['zena']],
  ['devojk', ['vljub', 'godis']], ['sopruga', ['vljub', 'godis']], ['zena', ['zena']], ['valentin', ['vljub', 'valent']], ['svadb', ['godis']],
  ['rogjenden', ['rodenden']], ['rodjendan', ['rodenden']], ['slatk', ['slatk']], ['cokol', ['cokol', 'feero', 'fero', 'rafa', 'kinder']], ['smink', ['smink']], ['kozmet', ['kozmet', 'balea']],
  ['cvek', ['buket', 'roz']], ['cvet', ['buket', 'roz']], ['lule', ['buk', 'roz']], ['medo', ['mece']], ['medv', ['mece']], ['tedi', ['mece']],
];
const FILLER = new Set(['za', 'so', 'vo', 'na', 'i', 'od', 'do', 'nad', 'pod', 'den', 'denari', 'mkd', 'for', 'the', 'with', 'per', 'me', 'nje', 'a', 'poklon', 'podarok', 'podaroci', 'gift', 'dhurat', 'dhurate', 'moja', 'mojata', 'mojot', 'eden', 'edna']);

const ROSES = /^(roz|ruz|rose|trend)/;
/** Words for "several things together": read, never searched for. */
const COMBO = /^(kompl|kombin|combo|paket|pako|set|setovi|bundle|bashke)/;

const starts = (hay: string, s: string) => (' ' + hay).includes(' ' + s);
const money = (s: string) => +s.replace(/[.\s,]/g, '');

/** "до 2000", "под 1.500 ден", "над 1000", "1000-2000". */
export function readPrice(q: string): { rest: string; min?: number; max?: number } {
  const N = '(\\d{1,2}[.\\s]\\d{3}|\\d{3,5})';
  const D = '\\s*(?:ден\\p{L}*|den\\p{L}*|mkd)?';
  let m = new RegExp(`${N}\\s*[-–]\\s*${N}${D}`, 'iu').exec(q);
  if (m) return { rest: q.replace(m[0], ' '), min: money(m[1]), max: money(m[2]) };
  m = new RegExp(`(?:^|\\s)(?:до|под|do|pod|under|up to|deri|nën)\\s+${N}${D}`, 'iu').exec(q);
  if (m) return { rest: q.replace(m[0], ' '), max: money(m[1]) };
  m = new RegExp(`(?:^|\\s)(?:над|од|nad|over|mbi)\\s+${N}${D}`, 'iu').exec(q);
  if (m) return { rest: q.replace(m[0], ' '), min: money(m[1]) };
  return { rest: q };
}

/** How far "a little over" goes: a fifth above the budget. */
export const littleOver = (max: number): number => Math.round(max * 1.2);

/** A gift, or one size of it, that costs a little more than the budget. */
export interface OverItem { p: ProductListItem; size: ListSize | null; price: number }
/** The cheapest first; each gift once, in its first size above the budget. */
export function overBudget(l: readonly ProductListItem[], max: number): OverItem[] {
  const top = littleOver(max);
  return l
    .filter((p) => !p.soldOut && !!p.primaryImageUrl)
    .flatMap((p): OverItem[] => {
      const z = sizesOf(p).find((s) => s.price > max);
      return z ? (z.price <= top ? [{ p, size: z, price: z.price }] : []) : !sizesOf(p).length && p.lowestPrice > max && p.lowestPrice <= top ? [{ p, size: null, price: p.lowestPrice }] : [];
    })
    .sort((a, b) => a.price - b.price);
}

interface Doc { p: ProductListItem; name: string; cats: string; vocab: string[] }

/**
 * Search in the browser over the loaded catalogue. `server` is what the API found (it also reads
 * descriptions and tags); its finds are kept, the order gets the colour, kind and price the
 * customer asked for. Deterministic, nothing is stored.
 */
export function searchCatalogue(query: string, all: readonly ProductListItem[], cats: readonly Category[], server: readonly ProductListItem[] = []): SearchResult {
  const price = readPrice(query);
  const understood: Understood = {};
  if (price.max) understood.max = price.max;
  if (price.min) understood.min = price.min;
  const inPrice = (p: ProductListItem) => (!price.max || p.lowestPrice <= price.max) && (!price.min || p.lowestPrice >= price.min);
  const justOver = (l: readonly ProductListItem[]) => (price.max ? overBudget(l, price.max) : []);
  const every = price.rest.split(/[^\p{L}\p{N}]+/u).filter((w) => fold(w) && !FILLER.has(fold(w)));
  const said = every.filter((w) => !COMBO.test(fold(w)));
  if (said.length < every.length) understood.combo = true;
  const raw = said.map((w) => w.toLowerCase());
  const asked = said.map((w) => fold(w));
  if (!asked.length) {
    const items = price.max || price.min || understood.combo ? [...all].filter(inPrice).sort((a, b) => +a.soldOut - +b.soldOut || b.lowestPrice - a.lowestPrice) : [];
    return { items, over: justOver(all), understood, corrected: null, close: false };
  }
  const byName = new Map(cats.map((c) => [c.name, c]));
  const catText = (c: string) => { const x = byName.get(c); return x ? `${x.name} ${x.nameEn ?? ''} ${x.nameSq ?? ''}` : c; };
  const docs: Doc[] = all.map((p) => {
    const name = fold(`${p.name} ${p.nameEn ?? ''} ${p.nameSq ?? ''}`);
    const c = fold(p.categories.map(catText).join(' '));
    return { p, name, cats: c, vocab: name.split(' ') };
  });
  // Every word of the shop, folded, with how it is really written (in the customer's own script).
  const vocab = new Map<string, string>();
  const cyr = /\p{Script=Cyrillic}/u.test(query);
  for (const p of all)
    for (const w of `${p.name} ${p.nameEn ?? ''} ${p.nameSq ?? ''} ${p.categories.map(catText).join(' ')}`.split(/[^\p{L}\p{N}]+/u)) {
      const f = fold(w);
      if (f.length > 2 && (!vocab.has(f) || /\p{Script=Cyrillic}/u.test(w) === cyr)) vocab.set(f, w.toLowerCase());
    }
  const serverIds = new Set(server.map((p) => p.id));

  const tone = (w: string) => TONES.find(([t]) => w.startsWith(t))?.[1];
  const kind = (w: string) => KINDS.find(([k]) => w.startsWith(k))?.[1];
  const known = (w: string) => {
    const s = stem(w);
    return !!tone(w) || !!kind(w) || SYN.some(([t]) => s.startsWith(t)) || [...vocab.keys()].some((v) => v.startsWith(s));
  };
  // A word nothing knows is read as the closest one in the shop (one slip, two in long words).
  let corrected = false;
  const read = asked.map((w) => {
    if (w.length < 4 || /^\d+$/.test(w) || known(w) || server.length) return w;
    const max = w.length >= 7 ? 2 : 1;
    let best = '', d = max + 1;
    for (const v of vocab.keys()) {
      // Also against the start of a longer word, so "ferer" meets "ferero".
      const n = Math.min(distance(w, v, max), v.length > w.length ? distance(w, v.slice(0, w.length), max) : max + 1) + (v[0] === w[0] ? 0 : 0.5);
      if (n < d) { d = n; best = v; }
    }
    if (best && d <= max) { corrected = true; return best; }
    return w;
  });
  for (const w of read) {
    understood.tone ??= tone(w);
    understood.kind ??= kind(w);
    understood.occasion ??= cats.find((c) => !c.isProductType && words(catText(c.name)).some((x) => x.length > 3 && stem(x) === stem(w)))?.name;
  }

  const scored = docs.map((d) => {
    let score = 0, hit = 0;
    const hits: boolean[] = [];
    for (const w of read) {
      const s = stem(w);
      const alts = [s, ...SYN.filter(([t]) => s.startsWith(t)).flatMap(([, m]) => m)];
      const t = tone(w), k = kind(w);
      let got = 0;
      if ((' ' + d.name + ' ').includes(' ' + w + ' ')) got = 12;
      else if (alts.some((a) => starts(d.name, a))) got = 10;
      else if (t && d.p.colorFamily === t && !!d.p.colorFamily) got = 8;
      else if (alts.some((a) => starts(d.cats, a))) got = 6;
      // Dekora's bouquets and boxes are made of roses, also when the name doesn't say so.
      else if (ROSES.test(s) && isFlowers(d.p) && !namesSweets(d.p)) got = 4;
      // "црвено мече" isn't a pink box: a colour or a kind that is another one doesn't count.
      if (got && t && d.p.colorFamily && d.p.colorFamily !== t && !starts(d.name, s)) got = 0;
      if (got && k && kindOf(d.p) === k) got += 4;
      if (got) hit++;
      hits.push(got > 0);
      score += got;
    }
    const onServer = serverIds.has(d.p.id);
    if (onServer) score += hit === read.length ? 3 : 4;
    return { p: d.p, score, full: hit === read.length || onServer, hits };
  });
  let list = scored.filter((x) => x.full && inPrice(x.p));
  let close = false, over = justOver(scored.filter((x) => x.full).map((x) => x.p));
  if (!list.length && read.length > 1) {
    // The rarest word says the most: "Фереро Роше" is about Ferrero, not about roses.
    const rare = read.map((_, i) => ({ i, n: scored.filter((x) => x.hits[i]).length })).filter((x) => x.n > 0).sort((a, b) => a.n - b.n)[0];
    if (rare) { list = scored.filter((x) => x.hits[rare.i] && inPrice(x.p)); over = justOver(scored.filter((x) => x.hits[rare.i]).map((x) => x.p)); close = true; }
  }
  const rank = (p: ProductListItem) => (p.isFeatured ? 2 : 0) + (p.isTrending ? 1 : 0);
  list.sort((a, b) => +a.p.soldOut - +b.p.soldOut || b.score - a.score || rank(b.p) - rank(a.p) || b.p.lowestPrice - a.p.lowestPrice);
  return { items: list.map((x) => x.p), over, understood, corrected: corrected ? read.map((w, i) => (w === asked[i] ? raw[i] : (vocab.get(w) ?? w))).join(' ') : null, close };
}

/** Finishing words while typing: the shop's own names and categories, most used first. */
export function completions(query: string, all: readonly ProductListItem[], cats: readonly { label: string }[], locale: 'mk' | 'en' | 'sq', take = 4): string[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const last = q.split(' ').pop()!;
  if (FILLER.has(last) || /^\d+$/.test(last)) return [];
  const count = new Map<string, number>();
  const see = (label: string, n: number) => {
    for (const w of label.toLowerCase().split(/[^\p{L}\p{N}]+/u)) if (w.length > 3 && fold(w).startsWith(last) && fold(w) !== last) count.set(w, (count.get(w) ?? 0) + n);
  };
  for (const c of cats) see(c.label, 3);
  for (const p of all) see((locale === 'en' ? p.nameEn : locale === 'sq' ? p.nameSq : null) ?? p.name, 1);
  const lead = query.trim().split(/\s+/).slice(0, -1).join(' ');
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).slice(0, take).map(([w]) => (lead ? `${lead} ${w}` : w));
}
