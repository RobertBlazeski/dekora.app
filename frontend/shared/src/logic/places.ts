import { distance, fold } from './fold';

/** Cities for what was typed, in any script and with a slip: "skopje", "Skoplje", "битола" → Скопје, Битола. Best first. */
export function matchCity<T extends { name: string }>(typed: string, cities: readonly T[], take = 4): T[] {
  const q = fold(typed);
  if (!q) return [];
  return cities
    .map((c) => {
      const n = fold(c.name);
      const s = n === q ? 0 : n.startsWith(q) ? 1 : n.split(' ').some((w) => w.startsWith(q)) ? 2 : q.length >= 4 ? 3 + distance(q, n.slice(0, Math.max(q.length, n.length > q.length + 2 ? q.length : n.length)), 2) : 99;
      return { c, s };
    })
    .filter((x) => x.s <= (q.length >= 6 ? 5 : 4))
    .sort((a, b) => a.s - b.s || a.c.name.length - b.c.name.length)
    .slice(0, take)
    .map((x) => x.c);
}

/** "070123456" → "070 123 456", "+38970123456" → "+389 70 123 456"; anything else stays as typed. */
export function formatMkPhone(raw: string): string {
  const plus = raw.trim().startsWith('+');
  const d = raw.replace(/\D/g, '');
  if (plus && '389'.startsWith(d.slice(0, 3))) return ('+' + [d.slice(0, 3), d.slice(3, 5), d.slice(5, 8), d.slice(8, 11)].filter(Boolean).join(' ')).trim();
  if (d.startsWith('0')) return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join(' ') + (d.length > 9 ? d.slice(9) : '');
  return raw;
}
