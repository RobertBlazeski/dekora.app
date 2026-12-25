import { setFit, toneFit, toneReason } from './harmony';
import { Thing, isFlowers, kindOf, namesTeddy, teddyCm } from './traits';

/** A short, true reason, as a key for the words (ui.why.*). */
export type Why = 'delivery' | 'same' | 'calm' | 'warm' | 'bear' | 'flowers' | 'sweets' | 'occasion';
export interface Match<T extends Thing = Thing> { item: T; score: number; why: Why[]; closesDelivery: boolean }
export interface MatchContext {
  /** The bag's products total, and where delivery becomes free (null = never). */
  subtotal: number;
  freeOver: number | null;
  /** The occasion coming up, by category name. */
  season?: string | null;
  /** Category names that are occasions, not types. */
  occasions?: readonly string[];
}

/** Full marks from about a quarter to two thirds of what's in the bag, then falling (AddonRanker.PriceFit). */
export function priceFit(ratio: number, target = 0.45): number {
  const r = Math.max(ratio, 0.01);
  const lo = target * 0.55, hi = target * 1.45;
  if (r < lo) return 26 - 12 * Math.log(lo / r);
  if (r > hi) return 26 - 20 * Math.log(r / hi);
  return 30 - (4 * Math.abs(Math.log(r / target))) / Math.log(1.45);
}

/** Do these two belong in one gift? Colours suit, never a teddy to a teddy, never flowers to flowers. */
export function belongs(a: Thing, b: Thing): boolean {
  if (a.id === b.id || toneFit(a.colorFamily, b.colorFamily) === 0) return false;
  if (a.familyKey && a.familyKey === b.familyKey) return false;
  if (namesTeddy(a) && namesTeddy(b)) return false;
  return !(kindOf(a) === 'bouquet' && kindOf(b) === 'bouquet') && !(isFlowers(a) && isFlowers(b));
}

/** The best next thing for what's already in the bag, best first, each with its reasons. */
export function bestNext<T extends Thing>(bag: readonly Thing[], pool: readonly T[], ctx: MatchContext, take = 3): Match<T>[] {
  if (!bag.length) return [];
  const left = ctx.freeOver && ctx.subtotal < ctx.freeOver ? ctx.freeOver - ctx.subtotal : 0;
  const kinds = new Set(bag.map(kindOf));
  const main = [...bag].sort((a, b) => b.lowestPrice - a.lowestPrice)[0];
  const occ = new Set((ctx.occasions ?? []).filter((o) => bag.some((b) => b.categories?.includes(o))));
  const base = ctx.subtotal || main.lowestPrice;
  const out: Match<T>[] = [];
  for (const p of pool) {
    if (p.soldOut || p.primaryImageUrl === null || p.lowestPrice <= 0) continue;
    if (!bag.every((b) => belongs(b, p)) || setFit([...bag.map((b) => b.colorFamily), p.colorFamily]) === 0) continue;
    // A small gift (a teddy alone) goes with something of its own weight or more; a big one with an extra.
    const small = base < 900;
    const ratio = p.lowestPrice / base;
    if (ratio > (small ? 2.8 : 1.3)) continue;
    const closes = left > 0 && p.lowestPrice >= left;
    const shared = (p.categories ?? []).filter((c) => occ.has(c)).length;
    let s = priceFit(ratio, small ? 1.5 : 0.55) + toneFit(main.colorFamily, p.colorFamily) * 9 + Math.min(shared, 3) * 4;
    if (!kinds.has(kindOf(p))) s += 10;
    if (closes) s += p.lowestPrice <= left * 1.6 && ratio <= 0.9 ? 20 : 6;
    if (p.isFeatured) s += 8;
    if (p.isTrending) s += 6;
    if (ctx.season && p.categories?.includes(ctx.season)) s += 5;
    const why: Why[] = [];
    if (closes) why.push('delivery');
    const t = toneReason(main.colorFamily, p.colorFamily);
    if (t) why.push(t);
    const k = kindOf(p);
    if (!kinds.has(k)) {
      if (k === 'bear') why.push('bear');
      else if (k === 'bouquet') why.push('flowers');
      else if (k === 'sweets') why.push('sweets');
    }
    if (!why.length && shared) why.push('occasion');
    out.push({ item: p, score: Math.round(s * 10) / 10, why, closesDelivery: closes });
  }
  out.sort((a, b) => b.score - a.score || a.item.lowestPrice - b.item.lowestPrice || a.item.id.localeCompare(b.item.id));
  // The first is the answer; the others offer another kind or another size of step.
  const picked: Match<T>[] = [];
  for (const m of out) {
    if (picked.length >= take) break;
    if (picked.some((x) => x.item.familyKey && x.item.familyKey === m.item.familyKey)) continue;
    if (picked.length && picked.length < 3 && picked.every((x) => kindOf(x.item) === kindOf(m.item)) && out.some((x) => kindOf(x.item) !== kindOf(m.item))) continue;
    picked.push(m);
  }
  for (const m of out) if (picked.length < take && !picked.includes(m) && !picked.some((x) => x.item.familyKey && x.item.familyKey === m.item.familyKey)) picked.push(m);
  return picked.sort((a, b) => b.score - a.score);
}

/** Why this pair, for a set or a version that is already chosen (colour first, then the kind). */
export function whyTogether(main: Thing, other: Thing): Why[] {
  const why: Why[] = [];
  const t = toneReason(main.colorFamily, other.colorFamily);
  if (t) why.push(t);
  const k = kindOf(other);
  if (k !== kindOf(main)) why.push(k === 'bear' ? 'bear' : k === 'bouquet' ? 'flowers' : k === 'sweets' ? 'sweets' : 'occasion');
  return why.filter((w) => w !== 'occasion').slice(0, 2);
}

export interface Upgrade<T extends Thing = Thing> { from: Thing; to: T; extra: number; closesDelivery: boolean }
/**
 * When the bag already has its flowers and its teddy there is nothing left to add that suits, but
 * a bigger teddy of the same colour can be the nicer gift. Offered when it costs at most four fifths
 * of the bag more (a little over that when it also brings free delivery). The step that just reaches free delivery comes first.
 */
export function upgrades<T extends Thing>(bag: readonly Thing[], pool: readonly T[], ctx: Pick<MatchContext, 'subtotal' | 'freeOver'>): Upgrade<T>[] {
  const out: Upgrade<T>[] = [];
  for (const b of bag) {
    const cm = teddyCm(b);
    if (!cm) continue;
    for (const p of pool) {
      const c = teddyCm(p);
      if (!c || c <= cm || p.soldOut || p.colorFamily !== b.colorFamily) continue;
      const extra = p.lowestPrice - b.lowestPrice;
      const closes = !!ctx.freeOver && ctx.subtotal < ctx.freeOver && ctx.subtotal + extra >= ctx.freeOver;
      if (extra > 0 && extra <= ctx.subtotal * (closes ? 0.95 : 0.8)) out.push({ from: b, to: p, extra, closesDelivery: closes });
    }
  }
  return out.sort((a, b) => +b.closesDelivery - +a.closesDelivery || a.extra - b.extra);
}
