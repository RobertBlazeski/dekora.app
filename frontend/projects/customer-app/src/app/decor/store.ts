import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { PeopleService, Rel } from '../core/people.service';
import { TranslationService } from '../i18n/translation.service';
import { Ask, Base, Design, Font, Kid, Line, LOOKS, Occ, PALETTES, Palette, ownPalette, palOf, dress, ideas, looksFor, mainSurface, make, smallIdeas, neon, number, opening, palettesFor, placeNumber, rewrite, setLines, settle, softBow, spray, surprise } from './designs';
import * as E from './engine';
import { LAYOUTS } from './words';

/** A decoration somebody is putting together: the design object of the editor and how it came about. */
export interface Work { d: Design; ask: Ask; look: string; pal: string; seed: number; date: string; /** the name was typed here, so the ribbon's name no longer changes it */ own: boolean }
export type Extra = 'flowers' | 'num' | 'bow' | 'drape' | 'peds' | 'mirror' | 'neon' | 'photo';
export const EXTRAS: readonly Extra[] = ['flowers', 'num', 'bow', 'drape', 'peds', 'mirror', 'neon', 'photo'];
/** Where words can be written: the main surface, the small panel of a double arch, a mirror next to it. */
export type Spot = 'main' | 'vin2' | 'mirror';

const KEY = 'dekora.decor';
const GIRLS: Rel[] = ['gf', 'wife', 'mom', 'daughter', 'friend', 'sis'];

/**
 * The one decoration of this visit. The home page, the decorations page and the designer show the
 * same one, so it travels with the visitor; every change can be taken back.
 */
@Injectable({ providedIn: 'root' })
export class DecorStore {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly people = inject(PeopleService);
  private readonly tr = inject(TranslationService);
  private readonly past = signal<Work[]>([]);
  private before: { look: string; pal: string }[] = [];
  private typing = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** A decoration from an earlier visit is waiting. */
  kept = false;
  readonly work = signal<Work>(this.first());
  readonly design = computed(() => this.work().d);
  readonly ask = computed(() => this.work().ask);
  readonly canUndo = computed(() => this.past().length > 0);
  readonly palettes = computed(() => palettesFor(this.ask()));
  readonly palette = computed<Palette | null>(() => palOf(this.work().pal, this.work().d));
  /** The words tab writes where the customer last pointed: the main surface, the small panel or the mirror. */
  readonly aim = signal<Spot>('main');
  /** Every place on this decoration that can carry words (more than one: the words tab shows a switch). */
  readonly spots = computed<Spot[]>(() => {
    const d = this.design(), m = mainSurface(d), o: Spot[] = m ? ['main'] : [];
    if (d.base === 'arch2') o.push('vin2');
    if (d.mirror.on && hasExtra(d, 'mirror') && m !== 'mirror') o.push('mirror');
    return o;
  });
  readonly surface = computed(() => {
    const a = this.aim(), d = this.design();
    if (a !== 'main' && this.spots().includes(a)) return a;
    return mainSurface(d);
  });

  constructor() {
    // The name on the shop's ribbon and the language of the page are on the decoration too.
    effect(() => {
      const name = this.people.name(), rel = this.people.current()?.rel ?? null, lang = this.tr.currentLocale();
      untracked(() => {
        const w = this.work(), n = w.own ? w.ask.name : w.ask.occ === 'biz' ? '' : name;
        if (w.ask.name === n && w.ask.lang === lang) return;
        const c = copy(w);
        c.ask = { ...c.ask, name: n, lang, kid: c.ask.kid ?? kidOf(rel) };
        rewrite(c.d, c.ask, c.date);
        this.work.set(c);
      });
    });
    effect(() => {
      const w = this.work();
      if (!this.browser) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { try { localStorage.setItem(KEY, pack(w)); } catch { /* private mode */ } }, 400);
    });
  }
  private first(): Work {
    if (this.browser) {
      try {
        const w = unpack(localStorage.getItem(KEY) ?? '');
        if (w) { this.kept = true; return w; }
      } catch { /* nothing kept */ }
    }
    const rel = this.people.current()?.rel ?? null;
    return begin({ occ: rel === 'kid' ? 'bday' : 'bday', kid: kidOf(rel), age: '', name: this.people.name(), lang: this.tr.currentLocale() });
  }

  // ---------- changing ----------
  /** One step that can be taken back. Changes with the same `run` (typing a name) are one step. */
  change(fn: (w: Work) => void, run = ''): void {
    const w = this.work(), c = copy(w);
    fn(c);
    if (!run || run !== this.typing) this.past.update((p) => [...p.slice(-39), w]);
    this.typing = run;
    this.work.set(c);
  }
  rest(): void {
    this.typing = '';
  }
  undo(): boolean {
    const p = this.past();
    if (!p.length) return false;
    this.typing = '';
    this.past.set(p.slice(0, -1));
    this.work.set(p[p.length - 1]);
    return true;
  }
  open(w: Work): void {
    this.past.update((p) => [...p, this.work()]);
    this.work.set(w);
  }

  occasion(occ: Occ): void {
    this.change((w) => {
      // a shop is not a person: the name on the ribbon stays with the parties
      const turned = (occ === 'biz') !== (w.ask.occ === 'biz'), name = turned ? (occ === 'biz' ? '' : this.people.name()) : w.ask.name;
      if (turned) w.own = false;
      const b = begin({ ...w.ask, occ, name }, w.date);
      if (w.d.scene === 'garden') b.d.scene = 'garden';
      Object.assign(w, b, { own: w.own });
    });
  }
  facts(p: Partial<Pick<Ask, 'kid' | 'age' | 'name'>>, run = ''): void {
    this.change((w) => {
      w.ask = { ...w.ask, ...p };
      if ('name' in p) w.own = true;
      if ('kid' in p) {
        // the whole scene answers, unless its colours already say exactly this
        const now = PALETTES.find((x) => x.k === w.pal), g = now?.tags.includes('g'), b = now?.tags.includes('b'), clear = w.ask.kid === 'girl' ? g && !b : w.ask.kid === 'boy' ? b && !g : false;
        const p = PALETTES.find((x) => x.k === opening(w.ask).pal);
        if (p && !clear && w.pal !== 'own') { w.pal = p.k; dress(w.d, p); }
        if (w.ask.kid === 'boy' && w.d.panel.big.art === 'sbow') w.d.panel.big.art = 'plain';
      }
      if ('age' in p && w.d.num) { number(w.d, w.ask); if (w.d.num) placeNumber(w.d); }
      rewrite(w.d, w.ask, w.date);
      settle(w.d);
    }, run);
  }
  /** Another structure, in the same colours and with the same words. */
  shape(b: Base): void {
    if (b === this.design().base) return;
    this.change((w) => reshape(w, b));
  }
  layout(k: string): void {
    this.change((w) => { w.d.style[w.d.base] = k; mend(w.d); settle(w.d); });
  }
  density(k: Design['dens']): void {
    this.change((w) => { w.d.dens = k; mend(w.d); settle(w.d); });
  }
  /** Colours chosen before the ideas were made: every idea and every "another one" keeps them. */
  readonly wanted = signal<Palette | null>(null);
  own(c: string[]): void {
    if (c.length < 2) return;
    const p = ownPalette(c);
    if (this.wanted()) this.wanted.set(p);
    this.change((w) => { w.pal = 'own'; dress(w.d, p); }, 'own');
  }
  recolour(p: Palette): void {
    if (this.wanted()) this.wanted.set(p);
    this.change((w) => { w.pal = p.k; dress(w.d, p); });
  }
  /** A touch on the balloons: the next colours that suit. */
  nextColours(): void {
    const l = this.palettes().slice(0, 12), i = l.findIndex((p) => p.k === this.work().pal);
    this.recolour(l[(i + 1) % l.length]);
  }
  /** Papers of the room that go with the balloons: no pink behind red. */
  readonly walls = computed(() => (E.WALLS as string[]).filter((h) => suits(this.design(), h)));
  wall(h: string): void {
    this.change((w) => { w.d.wall = h; if (w.d.scene !== 'paper') w.d.scene = 'paper'; });
  }
  nextWall(): void {
    const l = this.walls();
    this.wall(l[(l.indexOf(this.design().wall) + 1) % l.length]);
  }
  place(s: Design['scene']): void {
    this.change((w) => { w.d.scene = s; w.ask = { ...w.ask, out: s === 'garden' }; });
  }

  // ---------- words ----------
  /** The ready sentences for the surface this decoration is written on. */
  readonly ideas = computed<Line[][]>(() => {
    const s = this.surface();
    if (s === 'vin2') return smallIdeas(this.ask(), this.work().date);
    return s ? ideas(this.ask(), s === 'sign' ? 'board' : 'panel', this.work().date) : [];
  });
  readonly idea = computed(() => {
    const s = this.surface();
    if (s !== 'vin2') return s ? this.design()[s].auto : -1;
    const now = this.design().vin2.lines.map((l) => l.t).join(' ');
    return this.ideas().findIndex((l) => l.map((x) => x.t).join(' ') === now);
  });
  readonly font = computed<Font>(() => { const s = this.surface(); return s ? this.design()[s].font : 'script'; });
  readonly lines = computed<Line[]>(() => { const s = this.surface(); return s ? this.design()[s].lines : []; });
  say(i: number): void {
    this.change((w) => { const s = this.surface(); if (s) setLines(w.d, s, this.ideas()[i], s === 'vin2' && i > 0 ? -1 : i); });
  }
  write(text: string): void {
    const l = text.replace(/\r/g, '').split('\n').map((t) => t.trim().slice(0, 40)).slice(0, 4);
    this.change((w) => {
      const s = this.surface();
      if (s) setLines(w.d, s, l.filter((t) => t).map((t) => ({ k: /^\d{1,3}$/.test(t) ? 'big' : 'name', t })), -1);
    }, 'own');
  }
  lettering(f: Font): void {
    this.change((w) => { for (const s of ['vin', 'vin2', 'sign', 'mirror'] as const) w.d[s].font = f; });
  }

  // ---------- extras ----------
  readonly extras = computed(() => EXTRAS.filter((k) => fitsExtra(this.work(), k)));
  has(k: Extra): boolean {
    return hasExtra(this.design(), k);
  }
  extra(k: Extra, on: boolean): void {
    this.change((w) => setExtra(w, k, on));
  }

  // ---------- drawn by hand ----------
  readonly drawn = computed(() => { const d = this.design(); return !!(d.strokes[d.base]?.length || d.rub?.[d.base]?.length || d.hand); });
  /** Takes what was drawn, as one step. */
  keep(d: Design): void {
    this.change((w) => (w.d = d));
  }
  undraw(): void {
    this.change((w) => { const d = w.d; if (d.style[d.base] === 'free') d.style[d.base] = LAYOUTS[d.base][0]; d.strokes[d.base] = []; if (d.rub) d.rub[d.base] = []; if (d.hand) { d.hand = false; d.fstrokes[d.base] = []; } });
  }

  // ---------- another one ----------
  dice(): void {
    this.change((w) => {
      this.before.push({ look: w.look, pal: w.pal });
      let seed = 1 + Math.floor(Math.random() * 9000), s = surprise(w.ask, seed, this.before);
      if (s.look === w.look && s.pal === w.pal) s = surprise(w.ask, ++seed, this.before);
      this.before = this.before.slice(-8);
      if (w.d.scene === 'garden' && s.d.scene === 'paper') s.d.scene = 'garden';
      this.paint(s);
      Object.assign(w, { d: s.d, look: s.look, pal: s.pal, seed });
      if (w.date) rewrite(w.d, w.ask, w.date);
    });
  }
  private paint(s: { d: Design; pal: string }): void {
    const p = this.wanted();
    if (p) { s.pal = p.k; dress(s.d, p); }
  }
  /** Three finished decorations to choose from, for exactly this celebration; `page` brings other three. */
  trio(page: number): Work[] {
    const w = this.work(), used: { look: string; pal: string }[] = [];
    // the ones shown before are left out as long as there is something else
    for (let i = 0; i < page * 3 + 3; i++) {
      const s = surprise(w.ask, 40 + i * 17, used);
      used.push({ look: s.look, pal: s.pal });
      this.paint(s);
      if (i < page * 3) continue;
      const x: Work = { d: s.d, ask: { ...w.ask }, look: s.look, pal: s.pal, seed: 40 + i * 17, date: w.date, own: w.own };
      complete(x);
      if (w.date) rewrite(x.d, x.ask, w.date);
      this.three[i % 3] = x;
    }
    return [...this.three];
  }
  private readonly three: Work[] = [];
  take(x: Work): void {
    this.change((w) => { const c = copy(x); Object.assign(w, { d: c.d, look: c.look, pal: c.pal, seed: c.seed }); });
  }
  setDate(date: string): void {
    const w = copy(this.work());
    w.date = date;
    rewrite(w.d, w.ask, date);
    this.work.set(w);
  }
}

/** A finished idea carries both the name and the number. */
function complete(w: Work): void {
  const d = w.d;
  if (E.isBiz(d.base)) return;
  if (w.ask.name && !mainSurface(d)) { d.mirror.on = true; d.mirror.bal = false; d.mirror.auto = 0; d.neon.on = false; if (d.scene === 'night') d.scene = 'paper'; }
  if (!d.num && (w.ask.occ === 'first' || (w.ask.occ === 'bday' && w.ask.age))) { d.peds.n = 0; number(d, w.ask); }
  rewrite(d, w.ask, w.date);
  settle(d);
}
export const kidOf = (r: Rel | null): Kid => (r === 'him' ? 'boy' : r && GIRLS.includes(r) ? 'girl' : null);
export function begin(ask: Ask, date = ''): Work {
  const o = opening(ask);
  if (date) rewrite(o.d, ask, date);
  return { d: o.d, ask, look: o.look, pal: o.pal, seed: o.d.seed, date, own: false };
}
export const copy = (w: Work): Work => ({ ...w, ask: { ...w.ask }, d: E.cloneDesign(w.d) as Design });

const LOOK_OF: Record<Base, string> = { arch1: 'cleanArch', arch2: 'twin', ring: 'hoopDrape', sign: 'boardGreen', mirror: 'mirror', door: 'door', pillars: 'pillars' };
export function reshape(w: Work, b: Base): void {
  const p = palOf(w.pal, w.d) ?? palettesFor(w.ask)[0], was = w.d;
  const look = looksFor(w.ask).find((k) => k === 'boardBow' && b === 'sign') ?? LOOK_OF[b];
  const d = make(look, w.ask, p, w.seed || 3, w.date);
  d.cols = [...was.cols];
  d.wall = was.wall;
  d.scene = E.isBiz(b) || was.scene === 'night' ? 'paper' : was.scene;
  d.dens = was.dens;
  for (const s of ['vin', 'vin2', 'sign', 'mirror'] as const) d[s].font = was.vin.font;
  // words written by hand move to the new surface
  const from = mainSurface(was), to = mainSurface(d);
  if (from && to && was[from].auto < 0) setLines(d, to, was[from].lines);
  w.d = d;
  w.look = look;
}
/** One small picture per shape, in the colours of this decoration. */
export function inShape(w: Work, b: Base): Design {
  if (b === w.d.base) return w.d;
  const c = copy(w);
  reshape(c, b);
  return c.d;
}

export function hasExtra(d: Design, k: Extra): boolean {
  switch (k) {
    case 'flowers': return !!d.fstrokes[d.base]?.length || (!!d.flowers && d.flowers !== 'none');
    case 'photo': return !!(d.panel.big.img || d.panel.small.img || d.sign.img || d.ringPrint.img || d.props?.length);
    case 'num': return !!d.num;
    case 'bow': return d.base === 'door' ? d.biz.bow : d.base === 'sign' ? d.sign.bg === 'sbow' : (d.base === 'arch1' || d.base === 'arch2') && d.panel.big.art === 'sbow';
    case 'drape': return d.base === 'ring' && d.ringBack === 'drape';
    case 'peds': return d.peds.n > 0;
    case 'mirror': return d.mirror.on && ['arch1', 'arch2', 'ring'].includes(d.base);
    case 'neon': return d.neon.on && ['arch1', 'arch2', 'ring', 'sign'].includes(d.base);
  }
}
function fitsExtra(w: Work, k: Extra): boolean {
  const b = w.d.base, panel = b === 'arch1' || b === 'arch2';
  switch (k) {
    case 'flowers': case 'peds': return !E.isBiz(b);
    case 'photo': return true;
    case 'num': return !E.isBiz(b);
    case 'bow': return panel || b === 'door' || (b === 'sign' && softBow(palOf(w.pal, w.d) ?? PALETTES[0]));
    case 'drape': return b === 'ring';
    case 'mirror': return panel || b === 'ring';
    case 'neon': return b === 'ring' && ['bday', 'first', 'wed', 'other'].includes(w.ask.occ);
  }
}
/** Another ready garland is whole again; what was drawn and rubbed out by hand stays so. */
const mend = (d: Design): void => { const r = d.rub?.[d.base]; if (r) d.rub![d.base] = r.map((e) => [e[0], e[1], e[2], e[3], 0]); };
export function setExtra(w: Work, k: Extra, on: boolean): void {
  const d = w.d, p = palOf(w.pal, w.d) ?? PALETTES[0];
  switch (k) {
    case 'flowers':
      if (on) spray(d, p, 'mix');
      else { d.fstrokes[d.base] = []; d.hand = false; d.flowers = 'none'; }
      break;
    case 'num':
      if (on) { d.num = (w.ask.occ === 'first' ? '1' : w.ask.age.replace(/\D/g, '')) || (w.ask.occ === 'bday' ? '18' : '10'); d.numKind = 'balloon'; d.numCol = 'auto'; } else d.num = '';
      break;
    case 'bow':
      if (d.base === 'door') d.biz.bow = on;
      else if (d.base === 'sign') d.sign.bg = on ? 'sbow' : 'white';
      else { d.panel.big.art = on ? 'sbow' : 'plain'; d.panel.big.acol = p.bow; }
      break;
    case 'drape':
      d.ringBack = on ? 'drape' : 'print';
      d.drape.col = p.drape;
      if (!on) { d.ringPrint.fill = '#F7F2EC'; d.neon.on = false; d.vin.pos = 'mid'; }
      break;
    case 'photo':
      if (!on) { for (const P of [d.panel.big, d.panel.small]) { P.img = null; if (P.art === 'img') P.art = 'plain'; } if (d.sign.bg === 'img') d.sign.bg = 'white'; d.sign.img = null; d.ringPrint.img = null; d.props = []; }
      break;
    case 'peds': d.peds = { n: on ? 2 : 0, kind: 'gold', top: 'mix', at: [] }; break;
    case 'mirror': d.mirror.on = on; d.mirror.bal = true; if (on && d.mirror.auto < 0) d.mirror.auto = 0; rewrite(d, w.ask, w.date); break;
    case 'neon':
      d.neon.on = false;
      if (on) {
        neon(d, w.ask);
        d.neon = { ...d.neon, on: true, t: d.neon.t || 'Happy Birthday', col: '#FFF1D6' };
        if (d.ringBack === 'print') d.ringBack = 'none';
        if (d.scene === 'paper') d.scene = 'night';
      } else if (d.scene === 'night') d.scene = 'paper';
      break;
  }
  settle(d);
}

// ---------- colours that go together ----------
const hsl = (h: string): [number, number, number] => {
  const [r, g, b] = (E.hex2rgb(h) as number[]).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, c = mx - mn;
  const hue = !c ? 0 : mx === r ? ((g - b) / c + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [hue * 60, c ? c / (1 - Math.abs(2 * l - 1)) : 0, l];
};
const red = (h: string) => { const [a, s, l] = hsl(h); return (a > 345 || a < 12) && s > 0.6 && l > 0.3 && l < 0.56; };
const pink = (h: string) => { const [a, s, l] = hsl(h); return (a > 318 || a < 12) && s > 0.24 && l > 0.6; };
/** Pink and red never share a decoration. */
export const suits = (d: Design, h: string): boolean => !(d.cols.some(red) && pink(h)) && !(d.cols.some(pink) && red(h));

// ---------- a decoration as a word in an address ----------
type Any = Record<string, unknown>;
const isObj = (v: unknown): v is Any => !!v && typeof v === 'object' && !Array.isArray(v);
function only(a: Any, b: Any): Any {
  const o: Any = {};
  for (const k of Object.keys(b)) {
    const x = a[k], y = b[k];
    if (isObj(x) && isObj(y)) { const q = only(x, y); if (Object.keys(q).length) o[k] = q; }
    else if (JSON.stringify(x) !== JSON.stringify(y) && y !== undefined) o[k] = y;
  }
  return o;
}
// Lines as short words: s/m/l for the thickness, then two letters per number.
const SIZES = { s: 0.62, m: 1, l: 1.6 } as const;
export const PEN = SIZES;
const two = (n: number) => Math.max(0, Math.min(1295, Math.round(n))).toString(36).padStart(2, '0');
const lines = (l?: number[][][]) => (l ?? []).filter((x) => x.length > 1).map((x) => ((x[0][2] ?? 1) < 0.8 ? 's' : (x[0][2] ?? 1) > 1.2 ? 'l' : 'm') + x.map((p) => two(p[0]) + two(p[1])).join('')).join('.');
const unlines = (t: unknown): number[][][] => (typeof t === 'string' && /^[0-9a-z.]{0,9000}$/.test(t) && t ? t.split('.').slice(0, 60).map((x) => {
  const z = SIZES[x[0] as 's'] ?? 1, p = (x.slice(1).match(/.{4}/g) ?? []).map((q) => [Math.min(400, parseInt(q.slice(0, 2), 36)), Math.min(470, parseInt(q.slice(2), 36))]);
  if (p[0] && (z as number) !== 1) p[0].push(z);
  return p;
}).filter((x) => x.length > 1) : []);
export function pack(w: Work): string {
  const d = only(E.newDesign() as Any, E.withoutPictures(w.d) as Any), f = Object.entries(w.d.fstrokes).filter(([, l]) => l?.length).map(([b]) => b);
  delete d['fstrokes']; delete d['form']; delete d['props']; delete d['strokes']; delete d['rub']; delete d['hand'];
  const b = w.d.base, g = { s: lines(w.d.strokes[b]), f: w.d.hand ? lines(w.d.fstrokes[b]) : '', r: (w.d.rub?.[b] ?? []).map((e) => two(e[0]) + two(e[1]) + two(e[2]) + two(e[3]) + (e[4] ? 1 : 0)).join(''), h: !!w.d.hand };
  const s = JSON.stringify({ a: w.ask, l: w.look, p: w.pal, s: w.seed, t: w.date, o: w.own, f, ...(g.s || g.r || g.h ? { g } : {}), d: { ...d, base: w.d.base } });
  return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Anything from an address or from storage: only plain words, numbers and colours get through. */
export function unpack(t: string): Work | null {
  if (!t || t.length > 14000 || !/^[\w-]+$/.test(t)) return null;
  try {
    const bytes = Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as Any, v = clean(raw) as Any, a = v['a'] as Ask;
    if (!isObj(v) || !isObj(a) || !isObj(v['d'])) return null;
    const d = E.mergeDesign(v['d']) as Design | null;
    if (!d || !Array.isArray(d.cols) || !d.cols.length || d.cols.length > 6 || !d.cols.every((c) => /^#[0-9a-f]{6}$/i.test(c)) || !['light', 'full', 'lush'].includes(d.dens)) return null;
    d.props = [];
    const occ = (Object.keys(BEGIN) as Occ[]).includes(a.occ) ? a.occ : 'bday';
    const w: Work = {
      d, look: String(v['l'] ?? ''), pal: String(v['p'] ?? ''), seed: Number(v['s']) || 3, date: /^\d{4}-\d\d-\d\d$/.test(String(v['t'])) && String(v['t']) >= new Date().toISOString().slice(0, 10) ? String(v['t']) : '', own: v['o'] === true,
      ask: { occ, kid: a.kid === 'girl' || a.kid === 'boy' ? a.kid : null, age: String(a.age ?? '').replace(/\D/g, '').slice(0, 3), name: String(a.name ?? '').slice(0, 40), lang: a.lang === 'en' || a.lang === 'sq' ? a.lang : 'mk', out: a.out === true },
    };
    if (!LOOKS[w.look]) w.look = LOOK_OF[d.base];
    if (!(E.WALLS as string[]).includes(d.wall)) d.wall = E.WALLS[0];
    const g = raw['g'];
    if (isObj(g)) {
      d.strokes[d.base] = unlines(g['s']);
      if (typeof g['r'] === 'string' && /^[0-9a-z]{0,8000}$/.test(g['r'])) d.rub = { [d.base]: (g['r'].match(/.{9}/g) ?? []).map((e) => [0, 2, 4, 6].map((i) => parseInt(e.slice(i, i + 2), 36)).concat(+e[8])) };
      if (g['h'] === true) { d.hand = true; d.fstrokes[d.base] = unlines(g['f']); return w; }
    }
    for (const b of Array.isArray(v['f']) ? v['f'] : []) if (b === d.base) d.fstrokes[d.base] = E.sprayFlowers(d);
    return w;
  } catch {
    return null;
  }
}
const BEGIN: Record<Occ, 1> = { bday: 1, first: 1, christ: 1, wed: 1, baby: 1, grad: 1, biz: 1, other: 1 };
function clean(v: unknown): unknown {
  if (typeof v === 'string') return v.replace(/'/g, '’').replace(/[<>"`&\\]/g, '').replace(/url\s*\(|javascript:|data:/gi, '').slice(0, 60);
  if (Array.isArray(v)) return v.slice(0, 400).map(clean);
  if (isObj(v)) return Object.fromEntries(Object.entries(v).filter(([k]) => /^\w{1,16}$/.test(k) && k !== 'img' && k !== '__proto__').map(([k, x]) => [k, clean(x)]));
  return typeof v === 'number' || typeof v === 'boolean' ? v : null;
}
