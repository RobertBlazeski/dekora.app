// Which colours belong together. One table for the product page, the bag, the sets and the search,
// the same rules as GiftVersions.cs. Pink never goes with red.
export type Tone = 'red' | 'pink' | 'purple' | 'gold' | 'beige' | 'cream' | 'brown' | 'blue';

/** Best partner first. What isn't listed doesn't suit. */
const SUITS: Record<Tone, Tone[]> = {
  red: ['red', 'cream', 'beige', 'gold', 'brown'],
  pink: ['pink', 'beige', 'cream', 'purple'],
  // Violet and lilac: with calm colours or pink, never red, gold or brown.
  purple: ['purple', 'cream', 'beige', 'pink'],
  gold: ['gold', 'brown', 'beige', 'cream', 'red'],
  beige: ['beige', 'cream', 'brown', 'red', 'pink', 'gold', 'blue', 'purple'],
  cream: ['cream', 'beige', 'pink', 'red', 'gold', 'brown', 'blue', 'purple'],
  brown: ['brown', 'beige', 'cream', 'gold', 'red'],
  blue: ['blue', 'cream', 'beige'],
};
const CALM: Tone[] = ['cream', 'beige'];
const WARM: Tone[] = ['red', 'gold', 'brown'];

export const isTone = (t: string | null | undefined): t is Tone => !!t && t in SUITS;

/** 0 = doesn't suit, 1 = fine, 2 = good, 3 = made for each other. An unknown colour is neutral (2). */
export function toneFit(a: string | null | undefined, b: string | null | undefined): 0 | 1 | 2 | 3 {
  if (!isTone(a) || !isTone(b)) return 2;
  if (a === b) return 3;
  const i = SUITS[a].indexOf(b);
  if (i < 0 || !SUITS[b].includes(a)) return 0;
  return i <= 2 || CALM.includes(a) || CALM.includes(b) ? 2 : 1;
}

/** Every colour with every other: the weakest pair decides. */
export function setFit(tones: (string | null | undefined)[]): 0 | 1 | 2 | 3 {
  let worst: 0 | 1 | 2 | 3 = 3;
  for (let i = 0; i < tones.length; i++) for (let j = i + 1; j < tones.length; j++) worst = Math.min(worst, toneFit(tones[i], tones[j])) as 0 | 1 | 2 | 3;
  return worst;
}

/** Why two colours go together, as a key for the words ("Во иста боја"). Null when they don't. */
export function toneReason(a: string | null | undefined, b: string | null | undefined): 'same' | 'calm' | 'warm' | null {
  if (!isTone(a) || !isTone(b) || toneFit(a, b) === 0) return null;
  if (a === b) return 'same';
  if (CALM.includes(a) || CALM.includes(b)) return 'calm';
  return WARM.includes(a) && WARM.includes(b) ? 'warm' : null;
}
