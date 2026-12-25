import { ListSize, ProductListItem } from '../models/product.model';
import { setFit } from './harmony';
import { belongs } from './match';
import { sizesOf } from './sizes';
import { kindOf, namesTeddy } from './traits';

/** Two or three gifts that make one, at their own prices. */
export interface Combo {
  /** Set for one of the owner's own sets, with its name. */
  setId?: string;
  name?: string;
  items: ProductListItem[];
  /** The size of each, in the same order; null when it has only one. */
  sizes: (string | null)[];
  total: number;
}
export interface ComboWish {
  max?: number;
  min?: number;
  /** Category name every piece should be in. */
  occasion?: string;
  /** What the words were about: at least one piece is one of these, the flowers if they can be. */
  about?: readonly ProductListItem[] | null;
  /** How well one gift suits the person asked for. */
  likes?: (p: ProductListItem) => number;
}

/**
 * Combinations made for a wish ("роденден до 2000"): flowers or a box with a teddy and, when there's
 * money left, something small. Never over the budget and mostly close to it, colours always suit
 * (never pink with red), no teddy with a teddy, and each one starts from another gift. A gift that
 * comes in sizes takes part in every one of them, so more money buys a bigger bouquet, not only the smallest.
 */
export function combos(all: readonly ProductListItem[], w: ComboWish, take = 6): Combo[] {
  const max = w.max ?? Infinity, min = w.min ?? 0;
  const ok = all.filter((p) => !p.soldOut && !!p.primaryImageUrl && p.lowestPrice > 0 && p.lowestPrice < max && (!w.occasion || p.categories.includes(w.occasion)));
  const about = w.about ? new Set(w.about.map((p) => p.id)) : null;
  const bears = ok.filter((p) => kindOf(p) === 'bear'), carriers = ok.filter((p) => kindOf(p) !== 'bear' && p.lowestPrice >= 300);
  const mains = about && carriers.some((p) => about.has(p.id)) ? carriers.filter((p) => about.has(p.id)) : carriers;
  // With no budget: a gift of about 2.000 ден is what most people mean.
  const aim = w.max ? w.max * 0.93 : Math.max(min * 1.2, 2000), soft = w.max ? w.max * 0.55 : 1100;
  const one = (p: ProductListItem) => (p.isTrending ? 1.2 : 0) + (p.isFeatured ? 1.2 : 0) + (w.likes?.(p) ?? 0) * 0.9 + (about?.has(p.id) ? 2 : 0);
  /** One product in one of its sizes. */
  interface Piece { p: ProductListItem; size: string | null; price: number }
  const only = (p: ProductListItem): Piece => ({ p, size: (sizesOf(p)[0] as ListSize | undefined)?.name ?? null, price: p.lowestPrice });
  const each = (p: ProductListItem): Piece[] => (sizesOf(p).length ? sizesOf(p).map((s) => ({ p, size: s.name, price: s.price })) : [only(p)]);
  const value = (l: Piece[], total: number) =>
    l.reduce((n, x) => n + one(x.p), 0) / l.length + setFit(l.map((x) => x.p.colorFamily)) * 2.2 - (Math.abs(total - aim) / soft) * 9 - (l[1].price > l[0].price * 1.6 ? 4 : 0);
  const out: { l: Piece[]; total: number; s: number }[] = [];
  const put = (l: Piece[]) => {
    const total = l.reduce((n, x) => n + x.price, 0);
    if (total > max || total < min || (about && !l.some((x) => about.has(x.p.id)))) return;
    out.push({ l, total, s: value(l, total) });
  };
  for (const m of mains) for (const b of bears) if (belongs(m, b)) for (const x of each(m)) put([x, only(b)]);
  // Room for a third, small thing: only on the best pairs.
  const little = ok.filter((p) => !namesTeddy(p) && p.lowestPrice <= 600);
  for (const x of [...out].sort((a, b) => b.s - a.s).slice(0, 60))
    for (const l of little) if (!x.l.some((y) => y.p.id === l.id) && l.lowestPrice <= x.l[0].price * 0.7 && setFit([...x.l.map((y) => y.p), l].map((p) => p.colorFamily)) > 1) put([...x.l, only(l)]);
  out.sort((a, b) => b.s - a.s || b.total - a.total || a.l[0].p.id.localeCompare(b.l[0].p.id));
  // Another main gift every time; a teddy at most twice.
  const picked: Combo[] = [], used = new Map<string, number>();
  const key = (p: ProductListItem) => p.familyKey || p.id;
  for (const x of out) {
    if (picked.length >= take) break;
    if (used.has(key(x.l[0].p)) || x.l.slice(1).some(({ p }) => (used.get(p.id) ?? 0) >= 2)) continue;
    for (const { p } of x.l) used.set(p.id, (used.get(p.id) ?? 0) + 1);
    used.set(key(x.l[0].p), 9);
    picked.push({ items: x.l.map((y) => y.p), sizes: x.l.map((y) => y.size), total: x.total });
  }
  return picked;
}
