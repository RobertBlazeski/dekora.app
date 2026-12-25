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
