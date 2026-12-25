import { Category } from '../models/category.model';
import { ProductListItem } from '../models/product.model';
import { isFlowers } from './traits';

const KIDS = /дец|дете|kid|child|fëmij|femij/i, KIDS_GIFT = /stitch|hello kitty|киндер|kinder/i;
const HER = /жена|мајк|мама|women|mother|mom|gru|nën/i;

/**
 * A real photo for every category, so none is ever left without one: the photo the owner picked, else
 * a gift that says the most about it (their first pinned one, few other categories, much ordered) and
 * isn't on another tile already.
 */
export function covers(cats: readonly Category[], all: readonly ProductListItem[]): Map<string, string> {
  const out = new Map<string, string>(), used = new Set<string>();
  for (const c of cats) if (c.sampleImageUrl) { out.set(c.id, c.sampleImageUrl); used.add(c.sampleImageUrl); }
  for (const c of cats) {
    if (out.has(c.id)) continue;
    const label = `${c.name} ${c.nameEn ?? ''} ${c.nameSq ?? ''}`;
    const score = (p: ProductListItem) =>
      (used.has(p.primaryImageUrl!) ? -50 : 0) + (p.soldOut ? -20 : 0) + (c.pinnedProductIds?.[0] === p.id ? 40 : 0) + (p.isTrending ? 2 : 0) + (p.isFeatured ? 2 : 0) - p.categories.length * 0.6 +
      (KIDS.test(label) && KIDS_GIFT.test(p.name) ? 6 : 0) + (HER.test(label) && isFlowers(p) ? 3 : 0);
    const best = all.filter((p) => p.primaryImageUrl && p.categories.includes(c.name)).sort((a, b) => score(b) - score(a) || b.lowestPrice - a.lowestPrice)[0];
    if (best) { out.set(c.id, best.primaryImageUrl!); used.add(best.primaryImageUrl!); }
  }
  return out;
}
