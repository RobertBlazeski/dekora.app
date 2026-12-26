import { ProductListItem } from '@dekora/shared';

/** The four sizes, smallest first. `familyKey` tells a teddy's size. */
export const SIZES = [30, 40, 100, 160] as const;
export type Size = (typeof SIZES)[number];

/**
 * Short names and drawing colours on this page (some product names don't match their photo).
 * The order is the order they are shown in. Prices, photos and stock always come from the API.
 */
export const NAMES: Record<string, { cm: Size; mk: string; en: string; sq: string; c: string }> = {
  'belo-meche-30cm': { cm: 30, mk: 'Бело', en: 'White', sq: 'I bardhë', c: 'w' },
  'meche-30cm': { cm: 30, mk: 'Кафено', en: 'Brown', sq: 'Kafe', c: 'b' },
  'meche-so-srce-od-rozi-40cm': { cm: 40, mk: 'Крем со срце од рози', en: 'Cream with a rose heart', sq: 'Krem me zemër trëndafilash', c: 'w' },
  'meche-crveno-40cm': { cm: 40, mk: 'Црвено со срце', en: 'Red with a heart', sq: 'I kuq me zemër', c: 'r' },
  'meche-40cm': { cm: 40, mk: 'Крем со машна', en: 'Cream with a bow', sq: 'Krem me fjongo', c: 'c' },
  'meche-so-srce-40cm': { cm: 40, mk: 'Крем со срце', en: 'Cream with a heart', sq: 'Krem me zemër', c: 'c' },
  'kafeno-meche-40cm': { cm: 40, mk: 'Кафено', en: 'Brown', sq: 'Kafe', c: 'b' },
  'meche-krem-40cm': { cm: 40, mk: 'Светлокафено', en: 'Light brown', sq: 'Kafe e çelët', c: 'l' },
  'roze-meche-40cm': { cm: 40, mk: 'Розе „Girl“', en: 'Pink “Girl”', sq: 'Rozë “Girl”', c: 'p' },
  'plavo-meche-40cm': { cm: 40, mk: 'Сино „Boy“', en: 'Blue “Boy”', sq: 'Blu “Boy”', c: 's' },
  'golemo-meche-1m-2': { cm: 100, mk: 'Крем', en: 'Cream', sq: 'Krem', c: 'c' },
  'golemo-roze-meche-1m': { cm: 100, mk: 'Розе', en: 'Pink', sq: 'Rozë', c: 'p' },
  'golemo-kafeno-meche-1m': { cm: 100, mk: 'Кафено', en: 'Brown', sq: 'Kafe', c: 'b' },
  'golemo-meche-1m': { cm: 100, mk: 'Светлокафено', en: 'Light brown', sq: 'Kafe e çelët', c: 'l' },
  'ogromno-crveno-meche-1-6m': { cm: 160, mk: 'Црвено', en: 'Red', sq: 'I kuq', c: 'r' },
  'ogromno-belo-meche-1-6m': { cm: 160, mk: 'Крем', en: 'Cream', sq: 'Krem', c: 'c' },
};

/** The three gifts the bear can hold on step 4, with the drawing each one uses. */
export const GIFTS: { slug: string; art: 'rose' | 'heart' | 'dome' }[] = [
  { slug: 'buket-blagodaram', art: 'rose' },
  { slug: 'buket-srce-od-satenski-rozi', art: 'heart' },
  { slug: 'vechna-roza-vo-staklena-kupola', art: 'dome' },
];

const COLOUR: Record<string, string> = { red: 'r', pink: 'p', blue: 's', brown: 'b', cream: 'c' };

/** A teddy's size: from its family, or by its address for the one without a family. */
export function sizeOf(p: ProductListItem): Size | null {
  const n = NAMES[p.slug ?? '']?.cm;
  if (n) return n;
  const m = /^teddy-(\d+)$/.exec(p.familyKey ?? '');
  const v = m ? +m[1] : 0;
  return (SIZES as readonly number[]).includes(v) ? (v as Size) : null;
}

/** The drawing colour of a teddy: from the table, or from its colour family for a new one. */
export function colourOf(p: ProductListItem): string {
  return NAMES[p.slug ?? '']?.c ?? COLOUR[p.colorFamily ?? ''] ?? 'b';
}

/** The order on the page: as in the table, new teddies after them. */
export function orderOf(p: ProductListItem): number {
  const i = Object.keys(NAMES).indexOf(p.slug ?? '');
  return i < 0 ? 999 : i;
}
