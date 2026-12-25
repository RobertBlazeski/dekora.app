import { ProductListItem } from '../models/product.model';
import { fold } from './fold';
import { kindOf } from './traits';

export interface RankContext {
  /** The owner's own picks, in her order. They always come first. */
  pins: readonly string[];
  /** The occasion this list is for (a category name), and all occasions. */
  occasion?: string | null;
  /** The occasion in the other languages ("Birthday"): a gift's address or name may say it that way. */
  occasionAlso?: readonly (string | null | undefined)[];
  occasions?: readonly string[];
  /** The occasion coming up. */
  season?: string | null;
}

/** 1.000–2.500 ден first, then above, 600–999, below 600 (the owner's order). */
const band = (n: number) => (n >= 1000 && n <= 2500 ? 3 : n > 2500 ? 2 : n >= 600 ? 1 : 0);

/**
 * The recommended order. The owner's picks, then everything else by how well it fits: price band,
 * made for this occasion (few occasions beat "every occasion"), the season, the owner's stars.
 * Placed one by one so the first rows show different kinds, colours and prices: a repeat waits a
 * little, it is never hidden. Sold out last. Same input, same order.
 */
export function recommend(list: readonly ProductListItem[], ctx: RankContext): ProductListItem[] {
  const occ = new Set(ctx.occasions ?? []);
  const inStock = list.filter((p) => !p.soldOut);
  const said = [ctx.occasion?.replace(/^Ден(от)? на /i, ''), ...(ctx.occasionAlso ?? [])].map((x) => fold(x).slice(0, 6)).filter((x) => x.length >= 4);
  const worth = (p: ProductListItem) => {
    let s = band(p.lowestPrice) * 10 + Math.min(p.lowestPrice, 4000) / 400;
    const n = p.categories.filter((c) => occ.has(c)).length;
    if (ctx.occasion && p.categories.includes(ctx.occasion)) {
      s += Math.max(0, 7 - n);
      const text = ' ' + fold(`${p.name} ${p.slug ?? ''}`);
      if (said.some((w) => text.includes(' ' + w))) s += 16;
    }
    if (ctx.season && p.categories.includes(ctx.season)) s += 2;
    return s + (p.isFeatured ? 5 : 0) + (p.isTrending ? 4 : 0);
  };
  const result: ProductListItem[] = [];
  const place = (pool: { p: ProductListItem; s: number }[], strict: boolean) => {
    while (pool.length) {
      const last = result.slice(-3);
      let best = 0, top = -Infinity;
      pool.forEach(({ p, s }, i) => {
        let v = strict ? -i * 4 : s;
        const k = kindOf(p);
        last.forEach((q, j) => {
          const near = j === last.length - 1 ? 1 : 0.45;
          if (kindOf(q) === k) v -= 13 * near;
          if (q.colorFamily && q.colorFamily === p.colorFamily) v -= 2.5 * near;
          if (q.familyKey && q.familyKey === p.familyKey) v -= 4 * near;
          if (Math.abs(Math.log(q.lowestPrice / p.lowestPrice)) < 0.12) v -= 1.5 * near;
        });
        if (v > top) { top = v; best = i; }
      });
      result.push(pool.splice(best, 1)[0].p);
    }
  };
  const byId = new Map(inStock.map((p) => [p.id, p]));
  const pins = [...new Set(ctx.pins)].map((id) => byId.get(id)).filter((p): p is ProductListItem => !!p);
  place(pins.map((p) => ({ p, s: 0 })), true);
  const pinned = new Set(pins.map((p) => p.id));
  place(inStock.filter((p) => !pinned.has(p.id)).map((p) => ({ p, s: worth(p) })).sort((a, b) => b.s - a.s || b.p.lowestPrice - a.p.lowestPrice || a.p.id.localeCompare(b.p.id)), false);
  return [...result, ...list.filter((p) => p.soldOut)];
}
