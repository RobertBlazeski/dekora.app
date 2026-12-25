import { Locale } from '../i18n/locale';
import * as E from './engine';

/**
 * Ready, harmonious decorations made only from what Dekora really builds. A "look" chooses the
 * structure, a palette dresses it, the words follow the occasion; `surprise()` mixes them anew.
 */
export type Occ = 'bday' | 'first' | 'christ' | 'wed' | 'baby' | 'grad' | 'biz' | 'other';
export type Kid = 'girl' | 'boy' | null;
export type Base = 'arch1' | 'arch2' | 'ring' | 'sign' | 'mirror' | 'door' | 'pillars';
export interface Line { k: 'name' | 'big' | 'small' | 'italic' | 'date'; t: string }
export interface Picture { s: number; x: number; y: number }
export interface Panel { fill: string; art: 'plain' | 'sbow' | 'wbow' | 'green' | 'img'; acol: string; img: string | null; tf: Picture }
export interface Lettering { lines: Line[]; font: Font; col: string; pos: 'top' | 'mid' | 'low'; auto: number }
export type Font = 'script' | 'hand' | 'serif' | 'modern';
/** The design object of the drawing engine (and of the full editor). */
export interface Design {
  base: Base;
  style: Record<Base, string>;
  orient: 'portrait' | 'landscape';
  cols: string[];
  dens: 'light' | 'full' | 'lush';
  seed: number;
  panel: { big: Panel; small: Panel };
  sign: { bg: 'bow' | 'sbow' | 'white' | 'greenery' | 'gold' | 'img'; img: string | null; tf: Picture; lines: Line[]; font: Font; tcol: string; auto: number };
  vin: Lettering;
  vin2: Lettering;
  mirror: { side: 'auto' | 'left' | 'right'; on: boolean; bal: boolean; lines: Line[]; l4: string; font: Font; col: string; auto: number };
  drape: { col: string };
  curtain: string | null;
  ringBack: 'none' | 'cloth' | 'print' | 'drape';
  ringPrint: { fill: string; img: string | null; tf: Picture };
  ringBal: boolean;
  ringCol: string;
  neon: { on: boolean; t: string; col: string; sz: number };
  num: string;
  numKind: 'foil' | 'balloon';
  numCol: string;
  numPos: { dx: number; dy: number; s: number };
  numBase: boolean;
  peds: { n: number; kind: 'gold' | 'white'; top: 'mix' | 'flowers' | 'cake' | 'none'; /** places moved by hand (x of each, in units); empty: placed by themselves */ at?: number[] };
  flowers: string;
  flo: { pal: string; kind: 'mix' | 'tulip' | 'rose' };
  fstrokes: Partial<Record<Base, number[][][]>>;
  /** Rubbed out with the eraser: [x, y, radius, lines drawn before it, also the ready garland (1/0)]. */
  rub?: Partial<Record<Base, number[][]>>;
  /** The flowers were drawn by hand: nothing moves them any more. */
  hand?: boolean;
  strokes: Record<Base, number[][][]>;
  floPreI: number;
  biz: { h: number; topper: boolean; bow: boolean; bowcol: string };
  /** Own pictures standing in front (a figure, a photo cut out): x of the middle and height in units, width = h × ar. */
  props: { id: number; img: string | null; ar: number; h: number; x: number; flip?: boolean; lift?: number }[];
  scene: 'paper' | 'garden' | 'night';
  wall: string;
  txt: { ev: string; name: string; num: string; date: string; lang: Locale; sup: string };
  form: Record<string, string>;
}
/** What we know about the celebration. */
export interface Ask { occ: Occ; kid: Kid; age: string; name: string; lang: Locale; out?: boolean }

type N3 = [mk: string, en: string, sq: string];
export interface Palette { k: string; n: N3; c: string[]; fill: string; small: string; bow: string; drape: string; flo: string; tags: string }

const W = '#F7F2EC', IVORY = '#EFE3CF', POWDER = '#EBC2C5', WINE = '#8E1330', RED = '#B3202E', BLUE = '#B9D0E8';
/** g girl · b boy · s soft (christening, baby) · w wedding · p party · c chic (grown-ups) · m prom · z business */
export const PALETTES: Palette[] = [
  { k: 'powder', n: ['Пудра', 'Powder', 'Pudër'], c: ['#F6F2EC', '#EBC2C5', '#E58FA7'], fill: W, small: POWDER, bow: '#E8B4BE', drape: POWDER, flo: 'match', tags: 'gswpcz' },
  { k: 'bonbon', n: ['Бонбони', 'Bonbon', 'Bonbone'], c: ['#F06BA0', '#F4D6D8', '#F6F2EC'], fill: W, small: POWDER, bow: '#E8B4BE', drape: POWDER, flo: 'pink', tags: 'gpz' },
  { k: 'pastel', n: ['Пастел', 'Pastel', 'Pastel'], c: ['#F2A5A0', '#F2D16B', '#A8DCC8', '#B9A6D8'], fill: W, small: IVORY, bow: '#F3B9A0', drape: W, flo: 'match', tags: 'gbpz' },
  { k: 'coral', n: ['Корал', 'Coral', 'Koral'], c: ['#F2A5A0', '#F6F2EC', '#E2CDB2'], fill: W, small: POWDER, bow: '#F3B9A0', drape: POWDER, flo: 'peach', tags: 'gspcz' },
  { k: 'sunny', n: ['Сончево', 'Sunny', 'Me diell'], c: ['#F2D16B', '#F6F2EC', '#F08A3C'], fill: W, small: IVORY, bow: '#F3B9A0', drape: W, flo: 'white', tags: 'gbpz' },
  { k: 'baby', n: ['Бебе сина', 'Baby blue', 'Blu bebe'], c: ['#F6F2EC', '#AFCBE8', '#C3C6CB'], fill: W, small: IVORY, bow: '#F7F2EC', drape: BLUE, flo: 'white', tags: 'bs' },
  { k: 'boy', n: ['Море', 'Sea', 'Det'], c: ['#7FB3E0', '#F6F2EC', '#1F2E55'], fill: W, small: IVORY, bow: '#F7F2EC', drape: BLUE, flo: 'white', tags: 'bpmz' },
  { k: 'sage', n: ['Жалфија', 'Sage', 'Sherebelë'], c: ['#8FAE8B', '#EFE3CF', '#F6F2EC'], fill: W, small: IVORY, bow: '#F7F2EC', drape: W, flo: 'white', tags: 'bgswcz' },
  { k: 'euca', n: ['Евкалиптус', 'Eucalyptus', 'Eukalipt'], c: ['#A7BBA6', '#EFE3CF', '#F6F2EC', '#C9A36A'], fill: W, small: IVORY, bow: '#C9A36A', drape: '#EFE3CF', flo: 'white', tags: 'swc' },
  { k: 'nude', n: ['Нуд', 'Nude', 'Nude'], c: ['#F6F2EC', '#D9B39A', '#C9A36A'], fill: W, small: IVORY, bow: '#EADBC8', drape: IVORY, flo: 'peach', tags: 'gbswcz' },
  { k: 'champ', n: ['Шампањ', 'Champagne', 'Shampanjë'], c: ['#F6F2EC', '#DCC9A4', '#E2CDB2'], fill: W, small: IVORY, bow: '#C9A36A', drape: IVORY, flo: 'white', tags: 'swcm' },
  { k: 'rosegold', n: ['Розево злато', 'Rose gold', 'Ar rozë'], c: ['#F4D6D8', '#F6F2EC', '#D8A39A'], fill: W, small: POWDER, bow: '#E8B4BE', drape: POWDER, flo: 'peach', tags: 'gwcm' },
  { k: 'wine', n: ['Бордо', 'Burgundy', 'Bordo'], c: [WINE, '#F6F2EC', '#C9A36A'], fill: W, small: IVORY, bow: WINE, drape: W, flo: 'red', tags: 'wcmpz' },
  { k: 'red', n: ['Црвено', 'Red', 'E kuqe'], c: ['#C8102E', '#C9A36A', '#F6F2EC'], fill: W, small: IVORY, bow: RED, drape: RED, flo: 'red', tags: 'cpmz' },
  { k: 'lavender', n: ['Лаванда', 'Lavender', 'Livando'], c: ['#B9A6D8', '#F4D6D8', '#F6F2EC', '#C3C6CB'], fill: W, small: POWDER, bow: '#F7F2EC', drape: W, flo: 'lilac', tags: 'gpc' },
  { k: 'mint', n: ['Мента', 'Mint', 'Mente'], c: ['#A8DCC8', '#F6F2EC', '#C9A36A'], fill: W, small: IVORY, bow: '#F7F2EC', drape: W, flo: 'white', tags: 'gbspz' },
  { k: 'fuchsia', n: ['Фуксија', 'Fuchsia', 'Fuksia'], c: ['#C2185B', '#F06BA0', '#F6C1A4', '#F6F2EC'], fill: W, small: POWDER, bow: WINE, drape: POWDER, flo: 'pink', tags: 'gpcz' },
  { k: 'terra', n: ['Теракота', 'Terracotta', 'Terrakota'], c: ['#C1684A', '#E2CDB2', '#F6F2EC', '#8A5A3C'], fill: IVORY, small: '#E3C9B0', bow: '#EADBC8', drape: IVORY, flo: 'peach', tags: 'wcb' },
  { k: 'navy', n: ['Морнарско', 'Navy', 'Blu marine'], c: ['#1F2E55', '#F6F2EC', '#C9A36A'], fill: W, small: IVORY, bow: '#C9A36A', drape: BLUE, flo: 'white', tags: 'bcmz' },
  { k: 'prom', n: ['Црна', 'Black', 'E zezë'], c: ['#262224', '#C9A36A', '#F6F2EC'], fill: W, small: IVORY, bow: '#C9A36A', drape: W, flo: 'white', tags: 'mc' },
  { k: 'vinnude', n: ['Вино', 'Wine', 'Verë'], c: ['#5C1A2B', '#D9B39A', '#EFE3CF'], fill: IVORY, small: '#E3C9B0', bow: WINE, drape: IVORY, flo: 'red', tags: 'wcm' },
  { k: 'safari', n: ['Сафари', 'Safari', 'Safari'], c: ['#6E8F3A', '#E2CDB2', '#C99A6E'], fill: W, small: IVORY, bow: '#EADBC8', drape: W, flo: 'white', tags: 'bp' },
  { k: 'jungle', n: ['Џунгла', 'Jungle', 'Xhungël'], c: ['#3F6B4A', '#B8D45A', '#E2CDB2'], fill: W, small: IVORY, bow: '#F7F2EC', drape: W, flo: 'white', tags: 'bp' },
  { k: 'winter', n: ['Сребрена', 'Silver', 'Argjend'], c: ['#C3C6CB', '#F6F2EC', '#AFCBE8'], fill: W, small: IVORY, bow: '#F7F2EC', drape: BLUE, flo: 'white', tags: 'bsw' },
];
const TAG: Record<Occ, string> = { bday: 'p', first: 'p', christ: 's', wed: 'w', baby: 's', grad: 'm', biz: 'z', other: 'pc' };

/** Palettes that suit this celebration, the best first; the others after them. */
export function palettesFor(a: Ask): Palette[] {
  const age = +a.age || 0;
  const want = a.occ === 'bday' && age >= 16 ? 'c' : TAG[a.occ];
  const score = (p: Palette) => {
    let s = [...want].some((t) => p.tags.includes(t)) ? 4 : 0;
    if (a.kid === 'girl') s += p.tags.includes('g') ? 3 : -3;
    if (a.kid === 'boy') s += p.tags.includes('b') ? 3 : -4;
    if (!a.kid && (a.occ === 'first' || a.occ === 'baby' || a.occ === 'christ') && p.tags.includes('g') && p.tags.includes('b')) s += 2;
    return s;
  };
  return PALETTES.map((p, i) => ({ p, s: score(p) - i * 0.01 })).sort((x, y) => y.s - x.s).map((x) => x.p);
}
/** The customer's own colours as a palette; the quiet parts stay white so anything goes with them. */
export const ownPalette = (c: string[]): Palette => ({ k: 'own', n: ['Мои бои', 'My colours', 'Ngjyrat e mia'], c: [...c], fill: W, small: IVORY, bow: '#F7F2EC', drape: W, flo: 'match', tags: '' });
/** A palette by its key, the customer's own included. */
export const palOf = (k: string, d: Design): Palette | null => (k === 'own' ? ownPalette(d.cols) : (PALETTES.find((p) => p.k === k) ?? null));
export const paletteOf = (d: Design): Palette | null => PALETTES.find((p) => p.c.join() === d.cols.join()) ?? null;

// ---------- words ----------
const L = (k: Line['k'], t: string): Line => ({ k, t });
/** Two names on a narrow panel stand one under the other. */
function couple(n: string, big: boolean): Line[] {
  const m = big ? /^(.{2,}?)\s+(и|&|\+|and|dhe)\s+(.{2,})$/i.exec(n) : null;
  return m ? [L('name', m[1]), L('italic', m[2]), L('name', m[3])] : [L('name', n)];
}
/** What can be written, for a panel or for a welcome board, with the name if we know it. */
export function ideas(a: Ask, surf: 'panel' | 'board', date = ''): Line[][] {
  const n = a.name.trim(), age = a.occ === 'first' ? 1 : Math.min(120, +a.age || 0), D = date ? [L('date', E.fmtDate(date))] : [], big = surf === 'panel';
  const N = n ? couple(n, big) : [], yr = (date || '').slice(0, 4) || String(new Date().getFullYear() + (new Date().getMonth() > 7 ? 1 : 0));
  const o: Line[][] = [];
  const add = (...l: Line[]) => o.push(l);
  if (a.lang === 'mk') {
    const od = age ? E.ordMk(age, 0) : '';
    if (a.occ === 'bday' || a.occ === 'first') {
      const s = od && age <= 3 ? od[0].toUpperCase() + od.slice(1) : od;
      if (big) {
        if (a.occ === 'first') add(L('name', 'Прв'), L('name', 'роденден'), ...N);
        add(L('name', 'Среќен'), L('name', 'роденден'), ...N);
        if (age > 1) add(L('italic', 'Среќен'), L('big', s), L('italic', 'роденден'), ...N);
        if (n && age) add(...N, L('italic', age === 1 ? 'полни една' : 'полни'), ...(age === 1 ? [] : [L('big', String(age))]));
        if (n) add(...N, L('italic', 'слави роденден'));
        if (n) add(...N);
      } else {
        add(L('small', 'Добредојдовте на'), L('italic', age ? `${E.ordMk(age, 1)} роденден${n ? ' на' : ''}` : `роденден${n ? 'от на' : ''}`), ...N, ...D);
        add(L('name', 'Среќен роденден'), ...N, ...D);
        if (n && age > 1) add(...N, L('italic', 'полни'), L('big', String(age)), ...D);
      }
    } else if (a.occ === 'christ') {
      if (big) add(L('italic', n ? 'Крштевка на' : ''), ...(n ? N : [L('name', 'Крштевка')]), ...D); else add(L('small', 'Добредојдовте на'), n ? L('italic', 'крштевката на') : L('name', 'крштевка'), ...N, ...D);
      add(L('small', 'Свето крштевање'), ...(n ? N : [L('name', 'Добредојдовте')]), ...D);
      if (n) add(...N, ...D);
      add(L('italic', 'Нека ме чува'), L('name', 'Господ'), ...N);
    } else if (a.occ === 'wed') {
      if (big) add(L('italic', n ? 'Засекогаш' : ''), ...(n ? N : [L('name', 'Засекогаш'), L('name', 'заедно')]), ...D); else add(L('small', 'Добредојдовте на'), n ? L('italic', 'свадбата на') : L('name', 'нашата свадба'), ...N, ...D);
      add(L('name', 'Вечна љубов'), ...N, ...D);
      if (n) add(...N, ...D);
      add(L('italic', 'Рече'), L('name', 'ДА!'), ...N);
    } else if (a.occ === 'baby') {
      add(L('name', 'Добредојде'), ...(n ? N : [L('italic', 'мало чудо')]), ...D);
      add(L('italic', 'Наскоро ќе стигне'), ...(n ? N : [L('name', 'бебето')]));
      if (!big) add(L('small', 'Добредојдовте на'), L('italic', `бебешката забава${n ? ' за' : ''}`), ...N, ...D);
      if (n) add(...N);
    } else if (a.occ === 'grad') {
      add(L('name', 'Матура'), L('big', yr), ...N);
      add(L('italic', 'Честита матура'), ...N, ...(n ? [] : [L('big', yr)]));
      if (!big) add(L('small', 'Добредојдовте на'), L('italic', `матурската вечер${n ? ' на' : ''}`), ...N, ...D);
      if (n) add(...N);
    } else {
      add(L('name', 'Добредојдовте'), ...N, ...D);
      if (n) { add(...N, ...D); add(L('italic', 'За тебе,'), ...N); }
      add(L('name', 'Честито'), ...N);
      add(L('italic', 'Среќна'), L('name', 'годишнина'), ...N);
    }
  } else if (a.lang === 'en') {
    const po = n ? E.possEn(n) : '', od = age ? E.ordEn(age) : '';
    if (a.occ === 'bday' || a.occ === 'first') {
      if (big) {
        if (a.occ === 'first') add(L('name', po || 'First'), L('name', po ? 'first' : ''), L('name', 'birthday'));
        add(L('name', 'Happy'), L('name', 'birthday'), ...N);
        if (age > 1) add(L('italic', 'Happy'), L('big', od), L('italic', 'birthday'), ...N);
        if (n && age) add(L('name', po), L('big', od), L('name', 'birthday'));
        if (n) add(...N, ...(age ? [L('italic', `turns ${age}`)] : []));
      } else {
        add(L('small', 'Welcome to'), ...(n ? [L('name', po)] : []), L('italic', age ? `${od} birthday` : 'birthday party'), ...D);
        add(L('name', 'Happy birthday'), ...N, ...D);
      }
    } else {
      const w = ({ christ: ['Christening', 'the christening of', 'God bless'], wed: ['Forever', 'the wedding of', 'Love is sweet'], baby: ['Welcome', 'the baby party for', 'Oh, baby!'], grad: ['Class of ' + yr, 'the graduation of', 'Well done'], other: ['Welcome', 'the celebration of', 'Cheers'], biz: ['Now open', '', ''] } as Record<Occ, string[]>)[a.occ];
      if (big) add(L(n ? 'italic' : 'name', w[0]), ...N, ...D); else add(L('small', 'Welcome to'), L('italic', n ? w[1] : 'our celebration'), ...N, ...D);
      add(L('name', w[2]), ...N);
      if (n) add(...N, ...D);
    }
  } else {
    if (a.occ === 'bday' || a.occ === 'first') {
      if (big) {
        add(L('name', 'Gëzuar'), L('name', 'ditëlindjen'), ...N);
        if (age) add(L('italic', 'Gëzuar'), L('big', String(age)), L('italic', age === 1 ? 'vjetorin' : 'vjetët'), ...N);
        if (n) { add(...N, ...(age ? [L('italic', `${age} vjeç`)] : [])); add(L('italic', 'Urime,'), ...N); }
      } else { add(L('small', 'Mirë se vini'), ...N, L('italic', age ? `${age} vjeç` : 'në ditëlindje'), ...D); add(L('name', 'Gëzuar ditëlindjen'), ...N, ...D); }
    } else {
      const w = ({ christ: ['Pagëzimi', 'në pagëzimin e', 'Zoti të ruajtë'], wed: ['Përgjithmonë', 'në dasmën e', 'Dashuri e përjetshme'], baby: ['Mirë se erdhe', 'në festën për', 'Së shpejti'], grad: ['Matura ' + yr, 'në maturën e', 'Urime'], other: ['Mirë se vini', 'në festën e', 'Urime'], biz: ['Mirë se vini', '', ''] } as Record<Occ, string[]>)[a.occ];
      if (big) add(L(n ? 'italic' : 'name', w[0]), ...N, ...D); else add(L('small', 'Mirë se vini'), ...(n ? [L('italic', w[1])] : [L('name', 'në festë')]), ...N, ...D);
      add(L('name', w[2]), ...N);
      if (n) add(...N, ...D);
    }
  }
  return o.map((x) => x.filter((l) => l.t)).filter((x) => x.length);
}

// ---------- the surface people write on ----------
export type Surf = 'vin' | 'vin2' | 'sign' | 'mirror';
export function mainSurface(d: Design): Surf | null {
  if (d.base === 'sign') return 'sign';
  if (d.base === 'mirror') return 'mirror';
  if (d.base === 'ring') return d.ringBack === 'print' ? 'vin' : d.mirror.on ? 'mirror' : null;
  return E.isBiz(d.base) ? null : 'vin';
}
export const letteringOf = (d: Design, s: Surf): { lines: Line[]; font: Font; auto: number } => d[s];
export function setLines(d: Design, s: Surf, lines: Line[], auto = -1): void {
  d[s].lines = lines.map((l) => ({ ...l })).slice(0, 5);
  d[s].auto = auto;
}
/** Writes the chosen idea again with the new facts, unless the words were changed by hand. */
export function rewrite(d: Design, a: Ask, date = ''): void {
  for (const s of ['vin', 'vin2', 'sign', 'mirror'] as Surf[]) {
    const o = d[s];
    if (o.auto < 0) continue;
    const l = ideas(a, s === 'sign' ? 'board' : 'panel', date);
    setLines(d, s, s === 'vin2' ? second(a) : (l[o.auto] ?? l[0]), l[o.auto] ? o.auto : 0);
  }
  const t = d.txt;
  t.ev = a.occ === 'biz' ? 'other' : a.occ;
  t.name = a.name;
  t.num = a.occ === 'bday' ? a.age : '';
  t.date = date;
  t.lang = a.lang;
}
/** The small panel of the pair says one short thing. */
/** Short words for the small panel of a double arch: the age first (what is written there by itself). */
export function smallIdeas(a: Ask, date = ''): Line[][] {
  const o = [second(a)], n = a.name.trim().split(/\s+/)[0];
  if (n) o.push([L('name', n)]);
  if (date) o.push([L('date', E.fmtDate(date))]);
  return o.filter((l) => l.length);
}
function second(a: Ask): Line[] {
  const age = a.occ === 'first' ? '1' : a.occ === 'bday' ? a.age : '';
  if (age) return [L('big', age)];
  return a.occ === 'wed' ? [L('italic', 'love')] : [];
}

// ---------- looks ----------
/** The bow printed on a welcome board is powder pink: only next to colours that go with it. */
export const softBow = (p: Palette): boolean => p.small === POWDER;
type R = () => number;
interface Look { ok(a: Ask): boolean; make(d: Design, a: Ask, p: Palette, r: R): void }
const pick = <T>(r: R, l: readonly T[]): T => l[Math.floor(r() * l.length) % l.length];
/** Satin and watercolour bows read as girly: not for a boy, a neutral baby, a prom or a business. */
const bowOk = (a: Ask) => a.kid !== 'boy' && a.occ !== 'grad' && !((a.occ === 'first' || a.occ === 'christ' || a.occ === 'baby') && !a.kid);
export const spray = (d: Design, p: Palette, kind: Design['flo']['kind'], pal = p.flo) => { d.flo = { pal, kind }; d.hand = false; d.fstrokes[d.base] = [[]]; };
export const stand = (d: Design, n: number, top: Design['peds']['top'] = 'mix') => { d.peds = { n, kind: 'gold', top, at: [] }; };
export const number = (d: Design, a: Ask) => {
  const n = a.occ === 'first' ? '1' : a.occ === 'bday' ? a.age.replace(/\D/g, '').slice(0, 2) : '';
  if (n) { d.num = n; d.numKind = 'balloon'; d.numCol = 'auto'; }
};
export const neon = (d: Design, a: Ask) => {
  const t = a.occ === 'wed' ? 'Just Married' : a.occ === 'bday' || a.occ === 'first' ? 'Happy Birthday' : '';
  if (t) { d.neon = { on: true, t, col: '#FFF1D6', sz: 1 }; if (d.scene === 'paper') d.scene = 'night'; }
};
export const LOOKS: Record<string, Look> = {
  bowArch: {
    ok: bowOk,
    make(d, a, p, r) { d.base = 'arch1'; d.style.arch1 = pick(r, ['columns', 'columns', 'base']); d.panel.big.art = 'sbow'; d.panel.big.acol = p.bow; d.vin.pos = 'mid'; stand(d, r() < 0.45 ? 2 : 0); },
  },
  cleanArch: {
    ok: () => true,
    make(d, a, p, r) { d.base = 'arch1'; d.style.arch1 = pick(r, ['corner', 'corner', 'sides', 'columns']); if (r() < 0.75) spray(d, p, pick(r, ['tulip', 'mix', 'rose'])); if (r() < 0.6) number(d, a); else stand(d, 2); },
  },
  tintArch: {
    ok: () => true,
    make(d, a, p, r) { d.base = 'arch1'; d.panel.big.fill = p.small; d.style.arch1 = pick(r, ['corner', 'columns', 'full']); stand(d, pick(r, [0, 2, 2])); if (r() < 0.5) spray(d, p, 'rose', 'white'); },
  },
  greenArch: {
    ok: (a) => a.occ !== 'grad',
    make(d, a, p, r) { d.base = 'arch1'; d.style.arch1 = pick(r, ['columns', 'base', 'sides']); d.panel.big.art = 'green'; d.flowers = 'white'; stand(d, r() < 0.5 ? 2 : 0); },
  },
  twin: {
    ok: () => true,
    make(d, a, p, r) { d.base = 'arch2'; d.style.arch2 = pick(r, ['corner', 'corner', 'sides', 'full']); d.vin2.auto = 0; if (r() < 0.6) spray(d, p, pick(r, ['mix', 'tulip'])); },
  },
  twinBow: {
    ok: bowOk,
    make(d, a, p, r) { d.base = 'arch2'; d.style.arch2 = pick(r, ['base', 'corner']); d.panel.big.art = 'sbow'; d.panel.big.acol = p.bow; d.vin2.auto = 0; },
  },
  hoopDrape: {
    ok: () => true,
    make(d, a, p, r) { d.base = 'ring'; d.style.ring = pick(r, ['cascade', 'cascade', 'side']); d.ringBack = 'drape'; d.drape.col = p.drape; spray(d, p, pick(r, ['tulip', 'rose', 'mix'])); if (d.style.ring === 'cascade' && a.name && r() < 0.5) { d.mirror.on = true; d.mirror.bal = r() < 0.5; } else if (r() < 0.55) number(d, a); else stand(d, 2); },
  },
  hoopPrint: {
    ok: () => true,
    make(d, a, p, r) { d.base = 'ring'; d.style.ring = pick(r, ['crescent', 'cascade', 'bottom', 'full']); d.ringBack = 'print'; d.ringPrint.fill = pick(r, [W, p.small === POWDER ? '#F1DCDC' : p.small, W]); if (r() < 0.55) spray(d, p, pick(r, ['rose', 'mix'])); if (r() < 0.4) number(d, a); },
  },
  hoopNeon: {
    ok: (a) => (a.occ === 'bday' || a.occ === 'first' || a.occ === 'wed') && !a.out,
    make(d, a, p, r) { d.base = 'ring'; d.style.ring = pick(r, ['cascade', 'crescent', 'full']); neon(d, a); if (r() < 0.6) spray(d, p, 'rose'); if (r() < 0.6) number(d, a); else stand(d, 2); },
  },
  mirror: {
    ok: (a) => a.occ !== 'biz',
    make(d, a, p, r) { d.base = 'mirror'; d.style.mirror = pick(r, ['side', 'corner', 'corner']); d.mirror.auto = 0; if (r() < 0.6) spray(d, p, pick(r, ['tulip', 'rose'])); stand(d, r() < 0.5 ? 2 : 0); },
  },
  boardBow: {
    ok: bowOk,
    make(d, a, p, r) { d.base = 'sign'; d.style.sign = pick(r, ['cascade', 'pool', 'corners']); d.sign.bg = softBow(p) ? pick(r, ['bow', 'sbow']) : pick(r, ['white', 'gold', 'greenery']); d.flowers = softBow(p) ? 'match' : 'white'; },
  },
  boardGreen: {
    ok: () => true,
    make(d, a, p, r) { d.base = 'sign'; d.style.sign = pick(r, ['pool', 'cascade', 'corners']); d.sign.bg = pick(r, ['greenery', 'gold']); d.flowers = 'white'; d.orient = r() < 0.3 ? 'landscape' : 'portrait'; },
  },
  door: {
    ok: (a) => a.occ === 'biz',
    make(d, a, p, r) { d.base = 'door'; d.style.door = pick(r, ['organic', 'spiral', 'corners']); d.biz.bow = r() < 0.55; d.biz.bowcol = p.bow; },
  },
  pillars: {
    ok: (a) => a.occ === 'biz',
    make(d, a, p, r) { d.base = 'pillars'; d.style.pillars = pick(r, ['spiral', 'stripes']); d.biz.h = 2; d.biz.topper = true; },
  },
};
/** The looks for a celebration, the most convincing first. */
const ORDER: Record<Occ, string[]> = {
  bday: ['cleanArch', 'hoopDrape', 'bowArch', 'twin', 'hoopPrint', 'hoopNeon', 'mirror', 'tintArch', 'twinBow', 'boardBow', 'boardGreen'],
  first: ['cleanArch', 'hoopPrint', 'twin', 'bowArch', 'hoopDrape', 'boardBow', 'tintArch', 'twinBow', 'boardGreen'],
  christ: ['greenArch', 'boardGreen', 'hoopDrape', 'twin', 'cleanArch', 'hoopPrint', 'boardBow', 'mirror'],
  wed: ['hoopDrape', 'mirror', 'twin', 'greenArch', 'hoopNeon', 'bowArch', 'boardGreen', 'hoopPrint'],
  baby: ['hoopPrint', 'boardBow', 'cleanArch', 'twin', 'hoopDrape', 'greenArch', 'bowArch', 'boardGreen'],
  grad: ['cleanArch', 'twin', 'hoopPrint', 'mirror', 'tintArch', 'boardGreen', 'hoopDrape'],
  biz: ['door', 'pillars', 'door', 'boardGreen'],
  other: ['hoopDrape', 'cleanArch', 'twin', 'mirror', 'greenArch', 'bowArch', 'boardGreen', 'tintArch'],
};
export const looksFor = (a: Ask): string[] => ORDER[a.occ].filter((k) => LOOKS[k].ok(a));

/** Dresses a design in a palette: balloons, panels, satin, flowers and the paper of the room agree. */
export function dress(d: Design, p: Palette, wall = d.wall || E.WALLS[0]): void {
  const was = paletteOf(d);
  d.cols = [...p.c];
  d.wall = wall;
  if (!d.panel.small.img) d.panel.small.fill = p.small;
  if (d.panel.big.art !== 'img' && (!was || d.panel.big.fill === was.fill)) d.panel.big.fill = p.fill;
  else if (d.panel.big.art !== 'img' && was && d.panel.big.fill === was.small) d.panel.big.fill = p.small;
  if (d.panel.big.art === 'sbow') d.panel.big.acol = p.bow;
  d.drape.col = p.drape;
  if ((d.sign.bg === 'bow' || d.sign.bg === 'sbow') && !softBow(p)) d.sign.bg = 'white';
  if (!was || d.flo.pal === was.flo || d.flo.pal === 'match') d.flo.pal = p.flo;
  d.biz.bowcol = p.bow;
}
export function make(look: string, a: Ask, p: Palette, seed: number, date = ''): Design {
  const d = E.newDesign() as Design, r: R = E.rnd(seed * 7919 + 13);
  d.seed = seed;
  d.dens = 'full';
  d.scene = a.out ? 'garden' : 'paper';
  dress(d, p, E.WALLS[0]);
  d.vin.auto = 0;
  d.sign.auto = 0;
  d.mirror.auto = 0;
  d.vin.font = d.sign.font = d.mirror.font = d.vin2.font = pick(r, ['script', 'script', 'hand'] as const);
  LOOKS[look].make(d, a, p, r);
  d.curtain = d.ringBack === 'cloth' ? '#F7F2EC' : null;
  rewrite(d, a, date);
  settle(d);
  return d;
}
/** Flowers and the big number find the free place next to the balloons. */
export function settle(d: Design): void {
  if (d.num && d.numKind === 'balloon') placeNumber(d);
  if (d.fstrokes[d.base]?.length && !d.hand) d.fstrokes[d.base] = E.sprayFlowers(d);
}
export function placeNumber(d: Design): void {
  const b = E.rawNumber(d);
  if (!b) return;
  const w = b.x1 - b.x0, x = E.freeSideOf(d) > 0 ? Math.min(396 - w / 2, 336) : Math.max(w / 2 + 4, 64);
  d.numPos = { dx: Math.round(x - (b.x0 + b.x1) / 2), dy: 0, s: 1 };
}

/** The next design: another look, another palette, none of the last few. */
export function surprise(a: Ask, seed: number, before: { look: string; pal: string }[] = []): { d: Design; look: string; pal: string } {
  const r = E.rnd(seed * 104729 + 7), all = looksFor(a), pals = palettesFor(a).slice(0, a.kid || a.occ !== 'bday' ? 9 : 15);
  const rest = <T>(l: T[], used: (x: T) => boolean) => { const q = l.filter((x) => !used(x)); return q.length ? q : l; };
  // with a name, the sets that carry it come more often
  const looks = rest(all, (k) => before.slice(-Math.min(4, all.length - 1)).some((b) => b.look === k)).filter((k, i, l) => l.length < 3 || !a.name || k !== 'hoopNeon' || r() < 0.4);
  const p2 = rest(pals, (p) => before.slice(-5).some((b) => b.pal === p.k));
  const look = looks[Math.floor(Math.pow(r(), 1.2) * looks.length)], p = p2[Math.floor(Math.pow(r(), 1.2) * p2.length)];
  return { d: make(look, a, p, seed), look, pal: p.k };
}
/** What people see first for a celebration: chosen, not drawn by lot. */
export function opening(a: Ask): { d: Design; look: string; pal: string } {
  const age = +a.age || 0;
  const [look, pal, seed] = (
    {
      bday: a.kid === 'boy' ? ['cleanArch', 'boy', 5] : age >= 16 ? ['bowArch', 'wine', 3] : ['cleanArch', 'powder', 4],
      first: a.kid === 'boy' ? ['cleanArch', 'baby', 2] : a.kid === 'girl' ? ['cleanArch', 'bonbon', 2] : ['cleanArch', 'pastel', 2],
      christ: ['greenArch', a.kid === 'boy' ? 'baby' : a.kid === 'girl' ? 'powder' : 'sage', 3],
      wed: ['hoopDrape', 'champ', 2],
      baby: ['hoopPrint', a.kid === 'boy' ? 'baby' : a.kid === 'girl' ? 'powder' : 'mint', 2],
      grad: ['cleanArch', 'prom', 3],
      biz: ['door', 'bonbon', 1],
      other: ['hoopDrape', 'coral', 1],
    } as Record<Occ, [string, string, number]>
  )[a.occ];
  const p = PALETTES.find((x) => x.k === pal)!, k = LOOKS[look].ok(a) ? look : looksFor(a)[0];
  return { d: make(k, a, p, seed), look: k, pal };
}
