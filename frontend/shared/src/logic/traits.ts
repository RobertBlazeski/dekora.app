import { ProductListItem } from '../models/product.model';
import { fold } from './fold';

/** The parts of a product the shop's thinking needs; list items and suggestions both have them. */
export type Thing = Pick<ProductListItem, 'id' | 'name' | 'lowestPrice'> &
  Partial<Pick<ProductListItem, 'nameEn' | 'nameSq' | 'categories' | 'kind' | 'colorFamily' | 'soldOut' | 'isTrending' | 'trendingOrder' | 'isFeatured' | 'isAddon' | 'familyKey' | 'primaryImageUrl'>>;

const has = (p: Thing, ...stems: string[]) => {
  const n = ' ' + fold(p.name);
  return stems.some((s) => n.includes(' ' + s));
};
const cat = (p: Thing, c: string) => !!p.categories?.includes(c);

/** Said in its name. "Букет 101 роза" yes, "Букет со Киндер" no. */
export const namesRoses = (p: Thing): boolean => has(p, 'roz', 'ruz');
export const namesTeddy = (p: Thing): boolean => has(p, 'mece', 'mecin', 'meck', 'plisan') || p.kind === 'bear';
export const namesSweets = (p: Thing): boolean => has(p, 'fero', 'fere', 'rafa', 'kinder', 'bueno', 'nutel', 'milka', 'cokol', 'bonbon') || cat(p, 'Слатки подароци');

export type Kind = 'bear' | 'bouquet' | 'box' | 'sweets' | 'other';
/** What it looks like next to other things: a teddy, a bouquet, a box… */
export function kindOf(p: Thing): Kind {
  if (p.kind === 'bear' || p.kind === 'bouquet' || p.kind === 'box' || p.kind === 'sweets') return p.kind;
  if (cat(p, 'Мечиња') && !cat(p, 'Букети') && !cat(p, 'Кутии')) return 'bear';
  if (cat(p, 'Букети') || has(p, 'buket')) return 'bouquet';
  if (cat(p, 'Кутии') || has(p, 'kutij', 'kutii')) return 'box';
  if (has(p, 'mece')) return 'bear';
  return namesSweets(p) ? 'sweets' : 'other';
}
/** Flowers in the wide sense: a bouquet, a box (Dekora's boxes are roses with something), or roses in the name. */
export const isFlowers = (p: Thing): boolean => kindOf(p) === 'bouquet' || kindOf(p) === 'box' || (namesRoses(p) && kindOf(p) !== 'bear');
/** A teddy's height in cm from its name ("1.6м" → 160, "40цм" → 40), else null. */
export function teddyCm(p: Thing): number | null {
  if (kindOf(p) !== 'bear') return null;
  const m = /(\d+(?:[.,]\d+)?)\s*(цм|см|cm|м|m)(?!\p{L})/iu.exec(p.name);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  return Math.round(/^(м|m)$/i.test(m[2]) ? n * 100 : n);
}
