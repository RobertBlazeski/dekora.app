/**
 * What the bouquets page knows on top of the API. Prices, photos, names, sizes, stock and colours always come from the API.
 * A bouquet that is not here must still work: see `lookOf` and the rules in BUKETI_PAGE.md, section 5.
 */
export type SizeKey = 'S' | 'M' | 'L' | 'X';
export type BouquetShape = 'round' | 'heart';
export type RibbonColour = 'red' | 'wine' | 'pink' | 'mauve' | 'cream' | 'hot' | 'blue' | 'gold' | 'violet';
/** Colours for the drawing: a ready pair, or the roses and the paper as the shop has them. */
export type DrawColours = 'red' | 'wine' | 'pink' | 'cham' | 'royal' | 'val' | { r: string[]; p: string; ring?: boolean };
export interface BouquetLook {
  /** Size for a bouquet whose sizes have no rose count (judged from its photo). */
  size?: SizeKey;
  shape?: BouquetShape;
  /** Which part of the photo stays visible when it is cropped, in % from the top. */
  y: number;
  ribbon?: RibbonColour;
  /** Colours of the drawing next to the person: a key in bouquet-drawing.ts. */
  draw?: DrawColours;
  /** Has a soft toy in it already: no teddy is offered with it. */
  toy?: true;
}
/** In the order they are shown when nobody is chosen. */
export const LOOKS: Record<string, BouquetLook> = {
  'buket-srce': { size: 'M', shape: 'heart', y: 12, ribbon: 'red' },
  'kralski-buket-so-kruna': { y: 45, ribbon: 'wine', draw: 'royal' },
  'buket-srce-od-satenski-rozi': { size: 'M', shape: 'heart', y: 10, ribbon: 'mauve' },
  'crven-buket-so-zlatna-peperutka': { y: 22, ribbon: 'wine', draw: 'wine' },
  'buket-so-shminka': { size: 'L', y: 30 },
  'rozov-buket-so-plishana-igrachka': { size: 'S', y: 40, ribbon: 'hot', toy: true },
  'buket-happy-birthday': { y: 50, ribbon: 'red', draw: 'red' },
  'valentajn-buket-srce-so-mashna': { shape: 'heart', y: 40, ribbon: 'pink', draw: 'val' },
  'buket-so-kozmetika-balea': { size: 'S', y: 30 },
  'buket-so-crveni-ruzhi-i-meche': { y: 25, ribbon: 'red', draw: 'red', toy: true },
  'buket-so-vashi-fotografii': { size: 'M', y: 35, ribbon: 'cream' },
  'buket-so-kinder': { y: 25 },
  'buket-so-hello-kitty': { size: 'S', y: 15, toy: true },
  'buket-blagodaram': { y: 20 },
  'edna-roza-vo-hartija': { y: 25 },
  'mini-buket-so-meche': { y: 60, toy: true },
  'mini-buket-vo-kutija': { y: 50, toy: true },
  'pink-elegance': { y: 60 },
  'buket-od-7-ili-11-rozi': { y: 50, ribbon: 'red', draw: 'red' },
  // Added 28 Dec 2026. Sizes without a rose count were judged from the photo.
  'bel-buket-so-peperutki': { y: 35, ribbon: 'cream', draw: 'cham' },
  'buket-srekjen-rodenden': { y: 50, ribbon: 'red', draw: 'red' },
  'rozevo-crn-buket': { y: 50, ribbon: 'pink', draw: { r: ['#e8a4bc', '#262224'], p: '#262224' } },
  'sin-buket': { y: 45, ribbon: 'blue', draw: { r: ['#7FB3E0'], p: '#F6F2EC' } },
  'buket-so-pari': { size: 'M', shape: 'heart', y: 40, ribbon: 'red' },
  'buket-so-rozi-i-raffaello': { size: 'M', y: 50, ribbon: 'wine' },
  'buket-so-crveno-meche-i-raffaello': { size: 'L', y: 35, ribbon: 'red', toy: true },
  'buket-za-diplomiranje': { size: 'M', y: 40, ribbon: 'red' },
  'buket-so-parfem': { size: 'S', y: 30 },
  'violetov-buket-so-mashna': { size: 'S', y: 40, ribbon: 'violet' },
  'zlaten-buket': { size: 'S', y: 35, ribbon: 'gold' },
  'sladok-buket': { size: 'S', y: 45 },
  'buket-so-tri-dalii': { size: 'S', y: 35 },
};

/** 'S' up to 15 roses, 'M' up to 25, 'L' up to 50, 'X' above. */
export const sizeKey = (roses: number): SizeKey => (roses <= 15 ? 'S' : roses <= 25 ? 'M' : roses <= 50 ? 'L' : 'X');
/** The roses drawn in the size picker for each of them. */
export const SIZE_ROSES: Record<SizeKey, number> = { S: 15, M: 25, L: 35, X: 101 };

/** Bouquet, roses in the size (null = it has one size) and teddy, matched by colour, best first. The price is always the two prices added together. */
export const PAIRS: readonly (readonly [bouquet: string, roses: number | null, teddy: string])[] = [
  ['buket-srce', null, 'meche-crveno-40cm'],
  ['kralski-buket-so-kruna', 25, 'meche-40cm'],
  ['buket-srce-od-satenski-rozi', null, 'roze-meche-40cm'],
  ['crven-buket-so-zlatna-peperutka', 25, 'meche-so-srce-40cm'],
  ['kralski-buket-so-kruna', 35, 'golemo-kafeno-meche-1m'],
  ['buket-od-7-ili-11-rozi', 11, 'meche-crveno-40cm'],
  ['valentajn-buket-srce-so-mashna', 25, 'roze-meche-40cm'],
  ['buket-happy-birthday', 101, 'golemo-meche-1m-2'],
  ['buket-srce-od-satenski-rozi', null, 'golemo-roze-meche-1m'],
  ['crven-buket-so-zlatna-peperutka', 15, 'belo-meche-30cm'],
  ['buket-srce', null, 'golemo-meche-1m-2'],
  ['kralski-buket-so-kruna', 15, 'meche-40cm'],
  ['buket-so-vashi-fotografii', null, 'meche-crveno-40cm'],
  ['rozevo-crn-buket', 25, 'roze-meche-40cm'],
  ['sin-buket', 25, 'plavo-meche-40cm'],
  ['bel-buket-so-peperutki', 25, 'meche-krem-40cm'],
  ['buket-srekjen-rodenden', 25, 'meche-so-srce-40cm'],
  ['buket-od-7-ili-11-rozi', 7, 'belo-meche-30cm'],
  ['buket-od-7-ili-11-rozi', 7, 'meche-crveno-40cm'],
  ['buket-od-7-ili-11-rozi', 11, 'golemo-meche-1m-2'],
  ['crven-buket-so-zlatna-peperutka', 35, 'meche-crveno-40cm'],
  ['valentajn-buket-srce-so-mashna', 35, 'golemo-roze-meche-1m'],
  ['valentajn-buket-srce-so-mashna', 15, 'roze-meche-40cm'],
  ['kralski-buket-so-kruna', 35, 'meche-40cm'],
  ['buket-so-shminka', null, 'roze-meche-40cm'],
  ['crven-buket-so-zlatna-peperutka', 35, 'golemo-meche-1m-2'],
  ['buket-happy-birthday', 51, 'meche-crveno-40cm'],
  ['buket-srce', null, 'belo-meche-30cm'],
  ['buket-srce-od-satenski-rozi', null, 'belo-meche-30cm'],
  ['buket-happy-birthday', 51, 'golemo-meche-1m-2'],
  ['buket-srce', null, 'ogromno-crveno-meche-1-6m'],
  ['buket-srce-od-satenski-rozi', null, 'ogromno-belo-meche-1-6m'],
  ['buket-happy-birthday', 101, 'ogromno-crveno-meche-1-6m'],
  ['kralski-buket-so-kruna', 15, 'golemo-kafeno-meche-1m'],
  ['crven-buket-so-zlatna-peperutka', 15, 'golemo-meche-1m-2'],
  ['valentajn-buket-srce-so-mashna', 15, 'golemo-roze-meche-1m'],
  ['buket-so-kozmetika-balea', null, 'meche-crveno-40cm'],
  ['buket-so-kinder', null, 'roze-meche-40cm'],
  ['buket-blagodaram', null, 'belo-meche-30cm'],
  ['buket-blagodaram', null, 'meche-crveno-40cm'],
  ['edna-roza-vo-hartija', null, 'roze-meche-40cm'],
  ['edna-roza-vo-hartija', null, 'belo-meche-30cm'],
];

/** What the ribbon in the photo of a pair says (only bouquets whose ribbon takes text). */
export const SAY: Record<string, string> = {
  'buket-srekjen-rodenden': 'Среќен роденден',
  'rozevo-crn-buket': 'Мојата светлина',
  'bel-buket-so-peperutki': 'Само за тебе',
  'sin-buket': 'Те сакам',
  'buket-srce': 'Те сакам',
  'kralski-buket-so-kruna': 'Мојата кралица',
  'buket-srce-od-satenski-rozi': 'Само за тебе',
  'crven-buket-so-zlatna-peperutka': 'Среќен роденден',
  'valentajn-buket-srce-so-mashna': 'Засекогаш твој',
  'buket-happy-birthday': 'Мојот свет',
  'buket-so-vashi-fotografii': 'Наши моменти',
  'buket-od-7-ili-11-rozi': 'Ти благодарам',
};

/** Who the gift is for: these come first, in this order; nothing is hidden. Then what the ribbon suggests. */
export const FOR: Record<string, { first: string[]; says: string[] }> = {
  gf: { first: ['buket-srce', 'valentajn-buket-srce-so-mashna', 'buket-srce-od-satenski-rozi', 'kralski-buket-so-kruna', 'crven-buket-so-zlatna-peperutka', 'buket-so-vashi-fotografii', 'buket-happy-birthday', 'buket-so-pari', 'rozevo-crn-buket', 'buket-so-rozi-i-raffaello'], says: ['Те сакам', 'Среќен роденден', 'Само за тебе', 'Среќна годишнина'] },
  wife: { first: ['kralski-buket-so-kruna', 'buket-happy-birthday', 'crven-buket-so-zlatna-peperutka', 'buket-so-vashi-fotografii', 'buket-srce', 'buket-srce-od-satenski-rozi', 'bel-buket-so-peperutki', 'buket-so-parfem'], says: ['Те сакам', 'Среќна годишнина', 'Среќен роденден', 'Ти благодарам'] },
  mom: { first: ['kralski-buket-so-kruna', 'crven-buket-so-zlatna-peperutka', 'buket-srce-od-satenski-rozi', 'buket-so-kozmetika-balea', 'buket-blagodaram', 'buket-happy-birthday', 'bel-buket-so-peperutki', 'zlaten-buket', 'buket-so-tri-dalii'], says: ['Најдобрата мама', 'Ти благодарам', 'Среќен роденден', 'Те сакам'] },
  daughter: { first: ['buket-srce-od-satenski-rozi', 'crven-buket-so-zlatna-peperutka', 'rozov-buket-so-plishana-igrachka', 'buket-so-shminka', 'buket-so-hello-kitty', 'kralski-buket-so-kruna', 'buket-za-diplomiranje', 'violetov-buket-so-mashna'], says: ['Среќен роденден', 'Најдобрата ќерка', 'Те сакаме'] },
  kid: { first: ['rozov-buket-so-plishana-igrachka', 'buket-so-hello-kitty', 'buket-so-kinder', 'buket-so-crveni-ruzhi-i-meche', 'mini-buket-so-meche', 'mini-buket-vo-kutija'], says: ['Среќен роденден', 'Те сакаме', 'Браво'] },
  sis: { first: ['buket-so-shminka', 'rozov-buket-so-plishana-igrachka', 'buket-so-kozmetika-balea', 'buket-so-hello-kitty', 'crven-buket-so-zlatna-peperutka', 'buket-srce-od-satenski-rozi', 'violetov-buket-so-mashna', 'buket-so-parfem'], says: ['Најдобрата сестра', 'Среќен роденден', 'Те сакам'] },
  friend: { first: ['buket-so-shminka', 'buket-so-kozmetika-balea', 'rozov-buket-so-plishana-igrachka', 'crven-buket-so-zlatna-peperutka', 'buket-so-kinder', 'pink-elegance', 'sladok-buket', 'buket-za-diplomiranje'], says: ['Најдобрата другарка', 'Среќен роденден', 'Ти благодарам'] },
  him: { first: ['buket-so-vashi-fotografii', 'buket-happy-birthday', 'buket-so-kinder', 'buket-srce', 'buket-so-crveni-ruzhi-i-meche', 'sin-buket', 'sladok-buket', 'buket-so-pari'], says: ['Те сакам', 'Среќен роденден', 'Среќна годишнина'] },
};

/** How much of the picture the teddy's photo takes, so one metre looks like one metre. */
export const teddyWidth = (cm: number): number => (cm >= 160 ? 46 : cm >= 100 ? 44 : cm <= 30 ? 38 : 42);
