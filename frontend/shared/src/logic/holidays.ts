import { isoDay } from './dates';

/** Orthodox Easter Sunday (Meeus, Julian calendar + 13 days: right until 2099). */
export function orthodoxEaster(y: number): Date {
  const d = (19 * (y % 19) + 15) % 30, e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7;
  const f = d + e + 114;
  return new Date(y, Math.floor(f / 31) - 1, (f % 31) + 1 + 13, 12);
}
/** By the moon, announced by the state each year: add the next one when it's known. */
const BAJRAM = ['2027-03-09'];
/** State holidays; one on a Sunday makes the Monday after it a day off too. */
const STATE: [number, number][] = [[1, 1], [1, 7], [5, 1], [5, 24], [8, 2], [9, 8], [10, 11], [10, 23], [12, 8]];
/** Big Orthodox days: Badnik, Vodici, Golema Bogorodica. */
const CHURCH: [number, number][] = [[1, 6], [1, 19], [8, 28]];
const years = new Map<number, Set<string>>();

function of(y: number): Set<string> {
  const known = years.get(y);
  if (known) return known;
  const s = new Set<string>(BAJRAM.filter((x) => x.startsWith(`${y}-`))), add = (d: Date) => s.add(isoDay(d));
  for (const [m, n] of STATE) {
    const d = new Date(y, m - 1, n, 12);
    add(d);
    if (d.getDay() === 0) add(new Date(y, m - 1, n + 1, 12));
  }
  for (const [m, n] of CHURCH) add(new Date(y, m - 1, n, 12));
  // Good Friday, Easter and its Monday, the Friday before Pentecost (Duhovden).
  const e = orthodoxEaster(y);
  for (const k of [-2, 0, 1, 47]) add(new Date(y, e.getMonth(), e.getDate() + k, 12));
  years.set(y, s);
  return s;
}
/** Public and big Christian holidays in North Macedonia: no delivery and no pickup. The same list is in Holidays.cs. */
export const isHoliday = (d: Date): boolean => of(d.getFullYear()).has(isoDay(d));
