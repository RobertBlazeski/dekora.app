import { Category, ProductDetail } from '@dekora/shared';

/**
 * Personalisation rules (design-handoff/docs/01-brief-and-rules.md › Personalisation).
 * These become Settings › Storefront values in redesign Phase 2; until then they live here.
 */
export const PERSONALISATION = {
  freeUntil: '2027-02-15T00:00:00', // free up to and including 14 February 2027
  price: 100, // ден, after the free period
  ribbonMaxLetters: 28,
  balloonMaxLetters: 16,
} as const;

/** Coins for a review (Settings › Coins in Phase 2). */
export const REVIEW_COINS = 50;
export const REVIEW_PHOTO_COINS = 100;

export type LetteringType = 'ribbon' | 'balloon' | 'none';

export function personalisationIsFree(now = Date.now()): boolean {
  return now < new Date(PERSONALISATION.freeUntil).getTime();
}

const BALLOON_WORDS = ['balloon', 'балон', 'balon'];

/**
 * Lettering goes on the ribbon for bouquets and boxes, on the balloon for balloon products —
 * never both. Until each product has its own setting (owner wizard, Phase 5), it's inferred from
 * the product's type category / name.
 */
export function inferLetteringType(p: ProductDetail, categories: Category[]): LetteringType {
  const typeNames = p.categories
    .map((n) => categories.find((c) => c.name === n))
    .filter((c): c is Category => !!c && c.isProductType)
    .flatMap((c) => [c.name, c.nameEn ?? '', c.nameSq ?? '']);
  const hay = [...typeNames, p.name, p.nameEn ?? ''].join(' ').toLowerCase();
  return BALLOON_WORDS.some((w) => hay.includes(w)) ? 'balloon' : 'ribbon';
}

/** Combines lettering, card and note into the order line's free-text field (owner-facing). */
export function buildPersonalNote(type: LetteringType, lettering: string, card: string, note: string): string | null {
  const parts: string[] = [];
  if (lettering) parts.push(`${type === 'balloon' ? 'Натпис на балонот' : 'Натпис на лентата'}: “${lettering}”`);
  if (card) parts.push(`Честитка: “${card}”`);
  if (note.trim()) parts.push(note.trim());
  return parts.length ? parts.join('\n') : null;
}
