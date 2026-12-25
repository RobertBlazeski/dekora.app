// How words are compared everywhere: the same folding the API uses (SearchMatcher.cs), so Cyrillic,
// Latin typing ("mece", "ruzi"), Albanian ("arush") and brand names typed by ear all meet.
const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ѓ: 'gj', ђ: 'dj', е: 'e', ж: 'zh', з: 'z', ѕ: 'dz', и: 'i', ј: 'j', й: 'j', к: 'k', л: 'l',
  љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ќ: 'kj', ћ: 'kj', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch',
  џ: 'dzh', ш: 'sh', щ: 'sh', ѐ: 'e', ѝ: 'i', š: 'sh', ž: 'zh', č: 'ch', ć: 'kj', đ: 'dj', ç: 'ch',
};

export function fold(text: string | null | undefined): string {
  if (!text) return '';
  let s = '';
  for (const c of text.toLowerCase()) s += MAP[c] ?? c.normalize('NFD').replace(/\p{M}/gu, '');
  return s
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/tch/g, 'ch').replace(/kj/g, 'k').replace(/q/g, 'k').replace(/gj/g, 'g')
    .replace(/ch/g, 'c').replace(/sh/g, 's').replace(/zh/g, 'z').replace(/ph/g, 'f').replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1')
    .trim();
}

export const words = (text: string | null | undefined): string[] => fold(text).split(' ').filter(Boolean);

/** "кутија" → "kuti", "букети" → "buke": word forms meet at their stem; short words stay whole. */
export const stem = (w: string): string => (w.length >= 5 ? w.slice(0, Math.max(4, w.length - 2)) : w);

/** Letters to change, add, drop or swap to get from a to b, up to `max` (then max + 1). */
export function distance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      row.push(v);
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}
