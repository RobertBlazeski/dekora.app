import { ListSize, ProductListItem } from '../models/product.model';

type Sized = Pick<ProductListItem, 'lowestPrice' | 'sizes'>;

export const sizesOf = (p: Sized | null | undefined): ListSize[] => (p?.sizes && p.sizes.length > 1 ? p.sizes : []);
/** What a gift starts as, the same as on its own page: the middle one of three or more, the smaller of two. */
export function startSize(p: Sized | null | undefined): ListSize | null {
  const l = sizesOf(p);
  return l.length ? l[l.length >= 3 ? Math.floor((l.length - 1) / 2) : 0] : null;
}
/** The size with this name, else the one it starts as. */
export const sizeOr = (p: Sized | null | undefined, name?: string | null): ListSize | null => sizesOf(p).find((s) => s.name === name) ?? startSize(p);
export const priceIn = (p: Sized, name?: string | null): number => sizeOr(p, name)?.price ?? p.lowestPrice;
/** What's in a size: the owner's words, or the number of roses; null when there is nothing to say. */
export function sizeNote(s: ListSize, locale: string): string | null {
  const own = (locale === 'en' ? s.noteEn : locale === 'sq' ? s.noteSq : s.note)?.trim();
  if (own && /\p{L}{3}/u.test(own)) return own;
  return s.roseCount && !s.name.includes(String(s.roseCount)) ? `${s.roseCount} ${locale === 'en' ? 'roses' : locale === 'sq' ? 'trëndafila' : 'рози'}` : null;
}
/** Every price a gift comes in: each size's, or its one price. */
export const pricesOf = (p: Sized): number[] => (sizesOf(p).length ? sizesOf(p).map((s) => s.price) : [p.lowestPrice]);
/**
 * The sizes that fit a budget, in their own order. A gift with sizes for 1.170, 1.700 and 2.250
 * fits 2.000 because one of them does. Without sizes: the one price. Empty: it doesn't fit.
 */
export function fitsIn(p: Sized, min = 0, max = Infinity): { size: ListSize | null; price: number }[] {
  const l = sizesOf(p);
  if (!l.length) return p.lowestPrice >= min && p.lowestPrice <= max ? [{ size: null, price: p.lowestPrice }] : [];
  return l.filter((s) => s.price >= min && s.price <= max).map((s) => ({ size: s, price: s.price }));
}
/** Any of its sizes is within the budget. */
export const fitsPrice = (p: Sized, min = 0, max = Infinity): boolean => fitsIn(p, min, max).length > 0;
