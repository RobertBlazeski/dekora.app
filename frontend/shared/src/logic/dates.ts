import { isHoliday } from './holidays';

export type Day = 'home' | 'office' | 'none';
export interface DeliveryRules {
  /** Monday…Saturday. Sunday never. */
  weekdays?: readonly Day[] | null;
  /** Closed dates, yyyy-MM-dd (on top of the holidays). */
  closed?: readonly string[] | null;
  /** ELS: working span in days. */
  from?: number;
  to?: number;
}
const at = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dayKind(d: Date, r: DeliveryRules): Day {
  const w = d.getDay();
  if (w === 0 || isHoliday(d) || r.closed?.includes(isoDay(d))) return 'none';
  return (r.weekdays?.length === 6 ? r.weekdays[w - 1] : w === 6 ? 'office' : 'home') ?? 'home';
}

/** Ordered today: the honest range it arrives in (home-delivery days only). */
export function arrival(today: Date, r: DeliveryRules): { from: Date; to: Date } {
  const next = (n: number) => {
    let d = at(today, n);
    for (let i = 0; i < 30 && dayKind(d, r) !== 'home'; i++) d = at(d, 1);
    return d;
  };
  return { from: next(r.from ?? 3), to: next(r.to ?? 7) };
}

/** The last day to order so that even the slowest delivery is there by `target`. Null = too late for sure. */
export function orderBy(target: Date, today: Date, r: DeliveryRules): Date | null {
  const goal = at(target, 0);
  for (let d = at(target, -(r.to ?? 7)); +d >= +at(today, 0); d = at(d, -1)) if (+arrival(d, r).to <= +goal) return d;
  return null;
}

/** For an occasion: does an order placed today make it? 'sure' (the whole range), 'likely' (its start), 'ask' (too close: call us). */
export function makesIt(target: Date, today: Date, r: DeliveryRules): 'sure' | 'likely' | 'ask' {
  const a = arrival(today, r), t = +at(target, 0);
  return +a.to <= t ? 'sure' : +a.from <= t ? 'likely' : 'ask';
}
