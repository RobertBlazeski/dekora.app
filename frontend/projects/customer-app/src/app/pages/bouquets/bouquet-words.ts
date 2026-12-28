/** Numbers of roses and the ribbon's words in the three languages. */
type Loc = 'mk' | 'en' | 'sq';
const loc = (l: string): Loc => (l === 'en' || l === 'sq' ? l : 'mk');

/** „1 роза, 21 роза, 101 роза“ but „11 рози, 25 рози“. */
export function roses(l: string, n: number): string {
  const one = n % 10 === 1 && n % 100 !== 11;
  const w = { mk: one ? 'роза' : 'рози', en: n === 1 ? 'rose' : 'roses', sq: n === 1 ? 'trëndafil' : 'trëndafila' }[loc(l)];
  return `${n}\u00a0${w}`;
}
/** „15, 25 или 35 рози“. */
export function orList(l: string, n: number[]): string {
  const or = { mk: 'или', en: 'or', sq: 'ose' }[loc(l)], last = n[n.length - 1];
  const head = n.length < 2 ? '' : n.slice(0, -1).join(', ') + ` ${or} `;
  return head + roses(l, last).replace(/^\d+/, String(last));
}

/** The words suggested for the ribbon, written once in Macedonian. */
const SAYS: Record<string, { en: string; sq: string }> = {
  'Те сакам': { en: 'I love you', sq: 'Të dua' },
  'Те сакаме': { en: 'We love you', sq: 'Të duam' },
  'Среќен роденден': { en: 'Happy birthday', sq: 'Gëzuar ditëlindjen' },
  'Среќна годишнина': { en: 'Happy anniversary', sq: 'Gëzuar përvjetorin' },
  'Ти благодарам': { en: 'Thank you', sq: 'Faleminderit' },
  'Само за тебе': { en: 'Just for you', sq: 'Vetëm për ty' },
  'Мојата кралица': { en: 'My queen', sq: 'Mbretëresha ime' },
  'Засекогаш твој': { en: 'Forever yours', sq: 'Përgjithmonë i yti' },
  'Мојот свет': { en: 'My world', sq: 'Bota ime' },
  'Наши моменти': { en: 'Our moments', sq: 'Momentet tona' },
  'Најдобрата мама': { en: 'The best mum', sq: 'Mami më e mirë' },
  'Најдобрата ќерка': { en: 'The best daughter', sq: 'Vajza më e mirë' },
  'Најдобрата сестра': { en: 'The best sister', sq: 'Motra më e mirë' },
  'Најдобрата другарка': { en: 'The best friend', sq: 'Shoqja më e mirë' },
  'Браво': { en: 'Well done', sq: 'Bravo' },
  'Среќен 8 март': { en: "Happy Women's Day", sq: 'Gëzuar 8 Marsin' },
  'Мојата светлина': { en: 'My light', sq: 'Drita ime' },
};
export function says(l: string, mk: readonly string[]): string[] {
  const k = loc(l);
  return mk.map((w) => (k === 'mk' ? w : SAYS[w]?.[k] ?? w));
}
