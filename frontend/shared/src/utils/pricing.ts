import type { CustomSizeStep } from '../models/product.model';

/**
 * A sale price that looks like a real price (same rule as the API): to the nearest 10 ден, and
 * onto the nearest 50 when within 10 of it — 840 / 860 → 850, 810 / 790 → 800, 820 stays 820.
 */
export function roundSalePrice(price: number): number {
  const tens = Math.round(price / 10) * 10;
  const fifty = Math.round(tens / 50) * 50;
  return Math.abs(tens - fifty) <= 10 && fifty > 0 ? fifty : tens;
}

/** The price after a percentage sale, rounded like the shop rounds it. */
export function salePrice(regular: number, percent: number): number {
  return roundSalePrice((regular * (100 - percent)) / 100);
}

/** The fee for a customer-chosen amount: its step, or the flat fee when there are no steps. */
export function customFee(quantity: number, steps: CustomSizeStep[] | null | undefined, flatFee: number | null | undefined): number {
  const list = [...(steps ?? [])].sort((a, b) => a.upTo - b.upTo);
  if (!list.length) return flatFee ?? 0;
  return (list.find((s) => quantity <= s.upTo) ?? list[list.length - 1]).fee;
}

/** amount × unit price + the fee for that amount (same as the API's ProductPricing.CustomPrice). */
export function customPrice(quantity: number, unitPrice: number | null | undefined, steps: CustomSizeStep[] | null | undefined, flatFee: number | null | undefined): number {
  return (unitPrice ?? 0) * quantity + customFee(quantity, steps, flatFee);
}
