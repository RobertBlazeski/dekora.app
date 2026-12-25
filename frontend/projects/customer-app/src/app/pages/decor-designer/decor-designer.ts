import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BottomSheet } from '@dekora/ui';
import { map } from 'rxjs';
import { SITE_URL, SeoService } from '../../core/seo.service';
import { texts } from '../../core/texts';
import { DecorAskForm } from '../../decor/ask-form';
import { Base, Design, Font, Line, Occ, PALETTES, Palette, ownPalette, placeNumber } from '../../decor/designs';
import * as E from '../../decor/engine';
import { picture } from '../../decor/export';
import { dataUrl, fill } from '../../decor/fonts';
import { mini } from '../../decor/minis';
import { OwnColours } from '../../decor/own-colours';
import { AskForm, DecorRequests } from '../../decor/request';
import { DecorScene, Pull, Stroke, Tap } from '../../decor/scene';
import { DecorStore, Extra, PEN, Work, inShape, pack, suits, unpack } from '../../decor/store';
import { Swatch } from '../../decor/swatch';
import { DECOR, LAYOUTS, OCCS, SHAPES } from '../../decor/words';
import { TranslationService } from '../../i18n/translation.service';
import { NavService } from '../../shell/nav.service';
import { Icon } from '../../ui/icon';
import { DESIGNER } from './designer.texts';
import { FullEditor } from './full-editor';

/** A line with a point at least every four units, so it can be cut anywhere. */
const dense = (l: number[][]): number[][] => l.flatMap((q, i) => { if (!i) return [q]; const p = l[i - 1], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4); return Array.from({ length: n }, (_, k) => [Math.round(p[0] + ((q[0] - p[0]) * (k + 1)) / n), Math.round(p[1] + ((q[1] - p[1]) * (k + 1)) / n)]); });
type Tab = 'form' | 'col' | 'text' | 'add';
const OLD = 'dekora-designer-v5', GONE = 'dekora.full';

/** The decoration designer: it opens finished and alive, and everything in it answers to a touch. */
/** Whole numbers inside the picture, as they are kept, so a drawing opens again exactly the same. */
const spot = (e: Stroke): number[] => [Math.max(0, Math.min(400, Math.round(e.x))), Math.max(0, Math.min(470, Math.round(e.y)))];

@Component({
  selector: 'app-decor-designer',
  imports: [DecorScene, BottomSheet, DecorAskForm, FullEditor, Icon, OwnColours, Swatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decor-designer.html',
  styleUrl: './decor-designer.scss',
  host: { '(document:keydown)': 'key($event)' },
})
export class DecorDesigner {
  protected readonly s = inject(DecorStore);
  protected readonly nav = inject(NavService);
  private readonly rq = inject(DecorRequests);
  private readonly tr = inject(TranslationService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly t = texts(DESIGNER);
  protected readonly w = texts(DECOR);
  protected readonly fill = fill;
  private readonly route = inject(ActivatedRoute);
  protected readonly full = toSignal(this.route.queryParamMap.pipe(map((q) => q.has('full') || q.get('start') === 'own')), { initialValue: false });

  protected readonly tabKeys: Tab[] = ['form', 'col', 'text', 'add'];
  protected readonly dens = ['light', 'full', 'lush'] as const;
  protected readonly fonts: Font[] = ['script', 'hand', 'serif', 'modern'];
  protected readonly kinds = ['mix', 'tulip', 'rose'] as const;
  /** Small roses tucked between the balloons. */
  protected readonly roses = ['none', 'match', 'white', 'pink', 'peach'] as const;
  protected readonly sprayed = computed(() => !!this.s.design().fstrokes[this.s.design().base]?.length);
  protected spotOn(k: 'main' | 'vin2' | 'mirror'): boolean { const s = this.s.surface(); return k === 'main' ? s !== 'vin2' && !(s === 'mirror' && this.s.spots().includes('mirror')) : s === k; }
  protected spotName(k: 'main' | 'vin2' | 'mirror'): string {
    const t = this.t(), b = this.s.design().base;
    if (k === 'vin2') return t.smallPanel;
    if (k === 'mirror') return t.mirrorSpot;
    return b === 'arch2' ? t.bigPanel : b === 'sign' ? t.boardSpot : b === 'ring' ? t.printSpot : t.panelSpot;
  }
  protected printOn(): string { const b = this.s.design().base, t = this.t(); return b === 'sign' ? t.printSign : b === 'ring' ? t.printRing : b === 'arch2' && this.s.surface() === 'vin2' ? t.printSmall : t.printPanel; }
  protected readonly neons = ['Happy Birthday', 'Just Married'];
  protected readonly tab = signal<Tab>('form');
  protected readonly sel = signal<Extra | null>(null);
  protected readonly own = signal(false);
  protected readonly allCol = signal(false);
  /** Twelve that suit the celebration, the rest when asked for; the chosen one is always there. */
  protected readonly palettes = computed(() => { const l = this.s.palettes(), k = this.s.work().pal; if (this.allCol()) return l; const a = l.slice(0, 12); return a.some((p) => p.k === k) ? a : [...a.slice(0, 11), ...l.filter((p) => p.k === k)]; });
  protected readonly news = signal('');
  protected readonly li = computed(() => ({ mk: 0, en: 1, sq: 2 })[this.tr.currentLocale()] as 0 | 1 | 2);
  protected readonly biz = computed(() => E.isBiz(this.s.design().base) as boolean);
  /** The occasion is a shop's, whatever shape was chosen. */
  protected readonly firm = computed(() => this.s.ask().occ === 'biz');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dock = viewChild<ElementRef<HTMLElement>>('dock');
  private readonly tabsEl = viewChild<ElementRef<HTMLElement>>('tabs');
  private readonly scene = viewChild(DecorScene);

  protected readonly about = computed(() => fill(this.w().scene, { base: this.w().base[this.s.design().base], pal: this.s.palette()?.n[this.li()] ?? '' }) + (this.s.lines().length ? ': ' + this.joined(this.s.lines()) : ''));
  // ---------- three finished ideas ----------
  protected readonly occs = OCCS;
  protected readonly page = signal(0);
  protected readonly ideas = signal<{ w: Work; u: string }[]>([]);
  protected readonly ideasT = computed(() => { const n = this.s.ask().name.trim(), t = this.t(); return n ? fill(t.threeN, { name: n }) : this.s.ask().occ === 'biz' ? t.threeB : t.three; });
  protected isOn(w: Work): boolean {
    const n = this.s.work();
    return n.look === w.look && n.pal === w.pal && n.seed === w.seed;
  }
  /** Drawn a moment after the celebration changed; the words come with the finished small picture. */
  private sketch(alive: () => boolean): void {
    const l = this.s.trio(this.page());
    this.ideas.set(l.map((w) => ({ w, u: mini(w.d) })));
    void (async () => {
      for (const [i, w] of l.entries()) {
        const b = await picture(w.d, 330, false, true).catch(() => null);
        if (!alive() || !b) return;
        const u = await dataUrl(b);
        if (alive()) this.ideas.update((x) => x.map((y, k) => (k === i ? { w, u } : y)));
      }
    })();
  }
  // the choices show the thing itself
  protected readonly shapes = computed(() => {
    const w = this.s.work(), l: readonly Base[] = w.ask.occ === 'biz' ? ['door', 'pillars', 'arch1', 'sign', 'arch2', 'ring'] : SHAPES.filter((b) => !E.isBiz(b));
    return l.map((k) => ({ k, u: this.browser ? mini(inShape(w, k)) : '' }));
  });
  protected readonly layouts = computed(() => LAYOUTS[this.s.design().base]);
  protected readonly forKid = computed(() => ['bday', 'first', 'christ', 'baby'].includes(this.s.ask().occ));
  protected readonly grown = computed(() => this.s.ask().occ === 'bday' && +this.s.ask().age > 12);
  protected readonly tone = computed(() => { const c = [...this.view().cols].filter((x) => E.lum(x) < 0.8); return [c[0] ?? '#E58FA7', c[1] ?? '#F6C1A4']; });
  protected readonly what = computed(() => { const w = this.w(), d = this.s.design(); return `${w.occ[this.s.ask().occ]}: ${w.base[d.base]}, ${this.s.palette()?.n[this.li()] ?? ''}`; });
  protected readonly bows = computed(() => (E.BOWCOLS as string[][]).map((x) => x[1]).filter((h) => suits(this.s.design(), h)));
  protected readonly drapes = computed(() => (E.DRAPECOLS as string[][]).map((x) => x[1]).filter((h) => suits(this.s.design(), h)));
  // ---------- the questions, before anything is on the screen ----------
  /** 1 what, 2 for whom, 3 colours, 4 the finished ideas; 0 is the designer itself. */
  protected readonly start = signal<0 | 1 | 2 | 3 | 4>(0);
  /** Something was answered in this visit (a fresh page marks nothing). */
  protected readonly chose = signal(false);
  /** Ready colours, or any two to four. */
  protected readonly mix = linkedSignal(() => this.s.work().pal === 'own');
  private readonly half = signal<string[] | null>(null);
  protected readonly mine = computed(() => this.half() ?? (this.s.work().pal === 'own' ? this.s.design().cols : []));
  protected toOcc(o: Occ): void {
    this.s.wanted.set(null);
    this.half.set(null);
    this.s.occasion(o);
    this.chose.set(true);
    this.start.set(2);
  }
  protected nextQ(): void {
    if (this.start() === 3 && !this.mix() && this.s.wanted()?.k === 'own') this.s.wanted.set(null);
    this.page.set(0);
    this.start.set(this.start() === 2 ? 3 : 4);
  }
  protected backQ(): void {
    const q = this.start();
    if (q > 1) this.start.set((q - 1) as 1);
    else this.nav.back();
  }
  protected wantPal(p: Palette): void {
    if (this.s.wanted()?.k === p.k) return this.s.wanted.set(null);
    this.s.wanted.set(p);
    this.s.recolour(p);
  }
  /** One colour alone waits for its second. */
  protected setMine(c: string[]): void {
    this.half.set(c);
    if (c.length < 2) return;
    if (this.start()) this.s.wanted.set(ownPalette(c));
    this.s.own(c);
  }
  protected choose(w: Work): void {
    this.s.take(w);
    this.start.set(0);
  }
  /** An empty panel in the chosen colours, the finger ready. */
  protected drawFrom(): void {
    const first = this.ideas()[0]?.w;
    if (first) this.s.take(first);
    this.s.shape(this.firm() ? this.s.design().base : 'arch1');
    this.start.set(0);
    for (const k of ['flowers', 'bow'] as const) if (this.s.has(k)) this.s.extra(k, false);
    this.startDrawing();
    this.wipe();
    this.steps = [];
    this.lines.set(0);
  }
  /** Back from the designer: the ideas for the same celebration. */
  protected toIdeas(): void {
    this.start.set(4);
  }
  protected readonly bow = computed(() => (this.s.design().base === 'door' ? this.s.design().biz.bowcol : this.s.design().panel.big.acol));
  protected readonly words = computed(() => this.s.lines().map((l) => l.t).join('\n'));

  constructor() {
    inject(DecorRequests).load();
    const q = this.route.snapshot.queryParamMap;
    // straight from the menu: questions first; a link to something particular opens that
    if (!['d', 'base', 'pal', 'full', 'draw', 'start'].some((k) => q.has(k))) this.start.set(q.has('occ') ? 2 : 1);
    if (this.browser && q.has('draw')) setTimeout(() => this.startDrawing(q.get('draw') === 'flo' ? 'flo' : 'bal'));
    if (this.browser) this.arrive(q.get('d'), q.get('base'), q.get('style'), q.get('occ'), q.get('pal'));
    effect(() => { if (this.browser && !this.full()) untracked(() => this.returned()); });
    const seo = inject(SeoService);
    effect(() => seo.set({ title: this.t().seo, description: this.t().seoD, path: 'decor-designer', image: '/brand/decor/decor-ena.jpg' }));

    const about = computed(() => JSON.stringify([this.s.ask(), this.s.work().date]));
    const group = computed(() => this.s.ask().occ + this.s.ask().kid);
    effect(() => { group(); this.page.set(0); });
    effect((off) => {
      about();
      this.page();
      if (!this.browser || this.full() || this.start() !== 4) return;
      this.s.wanted();
      let on = true;
      const h = setTimeout(() => untracked(() => this.sketch(() => on)), untracked(this.ideas).length ? 260 : 60);
      off(() => { on = false; clearTimeout(h); });
    });

    // small pictures of the other shapes are drawn while nothing else happens, so the tab opens at once
    effect((off) => {
      const w = this.s.work();
      if (!this.browser || this.full()) return;
      const left = SHAPES.filter((b) => E.isBiz(b) === (w.ask.occ === 'biz')), idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 900 }) : setTimeout(f, 60));
      let on = true;
      const next = () => { const b = left.shift(); if (!on || !b) return; mini(inShape(w, b)); idle(next); };
      const h = setTimeout(next, 1400);
      off(() => { on = false; clearTimeout(h); });
    });

    const gone = inject(DestroyRef);
    afterNextRender(() => {
      const root = this.doc.documentElement, v = window.visualViewport, was = root.style.overflow;
      root.style.overflow = 'hidden';
      const look = () => {
        if (!v) return;
        const typing = this.doc.activeElement?.matches('#dt-pane input, #dt-pane textarea') ?? false;
        this.kb.set(typing && v.height < innerHeight - 110);
        if (this.kb()) setTimeout(() => this.doc.activeElement?.scrollIntoView({ block: 'center' }), 60);
        this.vh.set(Math.round(v.height));
        this.vtop.set(Math.round(v.offsetTop));
      };
      v?.addEventListener('resize', look);
      v?.addEventListener('scroll', look);
      gone.onDestroy(() => { root.style.overflow = was; v?.removeEventListener('resize', look); v?.removeEventListener('scroll', look); if (this.url) URL.revokeObjectURL(this.url); });
    });
  }
  protected readonly kb = signal(false);
  protected readonly vh = signal(0);
  protected readonly vtop = signal(0);

  /** A shared design, a link from an ad (?base=ring&style=cascade), or coming back from the detailed editor. */
  private arrive(d: string | null, base: string | null, style: string | null, occ: string | null, pal: string | null): void {
    const w = d ? unpack(d) : null;
    if (w) this.s.open(w);
    if (occ && (OCCS as readonly string[]).includes(occ) && this.s.ask().occ !== occ) this.s.occasion(occ as Occ);
    if (base && (SHAPES as readonly string[]).includes(base)) {
      if (E.isBiz(base) !== (this.s.ask().occ === 'biz')) this.s.occasion(E.isBiz(base) ? 'biz' : 'bday');
      this.s.shape(base as Base);
      if (style && LAYOUTS[base as Base].includes(style)) this.s.layout(style);
    }
    const p = PALETTES.find((x) => x.k === pal);
    if (p) this.s.recolour(p);
  }
  private returned(): void {
    try {
      if (!sessionStorage.getItem(GONE)) return;
      sessionStorage.removeItem(GONE);
      const o = E.mergeDesign(JSON.parse(localStorage.getItem(OLD) ?? 'null')) as Design | null, now = this.s.work();
      if (!o) return;
      if (o.scene !== 'garden' && o.scene !== 'night') o.scene = 'paper';
      if (o.style[o.base] !== 'free') o.strokes[o.base] = [];
      if (!o.fstrokes[o.base]?.length && now.d.base === o.base) { o.fstrokes[o.base] = now.d.fstrokes[o.base] ?? []; o.hand = now.d.hand; }
      this.s.change((x) => { o.wall = now.d.wall; x.d = o; });
    } catch { /* nothing to bring back */ }
  }

  // ---------- fingers on the scene ----------
  protected tap(e: Tap): void {
    switch (e.part) {
      case 'balls': case 'room': return this.show('col');
      case 'text': case 'pbig': this.s.aim.set('main'); return this.show('text');
      case 'text2': case 'psmall': this.s.aim.set('vin2'); return this.show('text');
      case 'base': if (this.s.surface() === 'sign') { this.s.aim.set('main'); return this.show('text'); } return this.show('form');
      case 'mirror': {
        const d = this.s.design();
        if (d.base === 'mirror') { this.s.aim.set('main'); return this.show('text'); }
        if (this.s.spots().includes('mirror')) { this.s.aim.set('mirror'); return this.show('text'); }
        return this.pickExtra('mirror');
      }
      case 'props': return this.pickExtra('photo');
      default: return this.pickExtra(e.part);
    }
  }
  /** What was pulled, as it stood when the finger came down. */
  private grip: { ped?: number[]; num?: { dx: number; dy: number }; prop?: { x: number; h: number } } | null = null;
  private pulled = false;
  /** A pedestal, the number or an own figure pulled with a finger stays where it is let go (one undo step for the whole pull). */
  protected pull(e: Pull): void {
    this.pulled = true;
    const d = this.s.design();
    if (!this.grip) this.grip = { ped: E.pedPlaces(d) as number[], num: { ...d.numPos }, prop: d.props[e.i] ? { x: d.props[e.i].x, h: d.props[e.i].h } : undefined };
    const st = this.grip;
    this.s.change((w) => {
      if (e.what === 'ped' && st.ped) { const at = d.peds.at?.length === st.ped.length ? [...st.ped] : [...st.ped]; at[e.i] = Math.max(20, Math.min(380, st.ped[e.i] + e.dx)); w.d.peds.at = at; }
      if (e.what === 'num' && st.num) w.d.numPos = { dx: Math.max(-330, Math.min(330, st.num.dx + e.dx)), dy: Math.max(-260, Math.min(0, st.num.dy + e.dy)), s: 1 };
      if (e.what === 'prop' && st.prop && w.d.props[e.i]) w.d.props[e.i] = { ...w.d.props[e.i], x: Math.max(20, Math.min(380, st.prop.x + e.dx)) };
    }, 'pull');
    if (e.end) {
      this.grip = null;
      this.s.rest();
      if (e.what === 'prop') this.prop.set(e.i);
      this.pickExtra(e.what === 'ped' ? 'peds' : e.what === 'num' ? 'num' : 'photo');
    }
  }
  // ---------- own pictures ----------
  /** The figure the size buttons work on. */
  protected readonly prop = signal(0);
  protected readonly busy = signal(false);
  /** A photo the customer chose: printed on the panel / board, or cut out and stood in front as a figure. */
  protected async photo(ev: Event, as: 'panel' | 'figure'): Promise<void> {
    const input = ev.target as HTMLInputElement, f = input.files?.[0];
    input.value = '';
    if (!f || !f.type.startsWith('image/')) return;
    this.busy.set(true);
    try {
      const bmp = await createImageBitmap(f), max = as === 'panel' ? 1100 : 800, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0, W, H); bmp.close?.();
      if (as === 'panel') {
        const url = c.toDataURL('image/jpeg', 0.86), small = this.s.surface() === 'vin2';
        this.s.change((w) => {
          const d = w.d;
          if (d.base === 'sign') { d.sign.bg = 'img'; d.sign.img = url; d.sign.tf = { s: 1, x: 0, y: 0 }; }
          else if (d.base === 'ring') { d.ringBack = 'print'; d.ringPrint.img = url; d.ringPrint.tf = { s: 1, x: 0, y: 0 }; }
          else { const P = small && d.base === 'arch2' ? d.panel.small : d.panel.big; P.art = 'img'; P.img = url; P.tf = { s: 1, x: 0, y: 0 }; }
        });
      } else {
        const cut = E.trimURL(E.removeBg(g.getImageData(0, 0, W, H), W, H), W, H) as { url: string; ar: number };
        this.s.change((w) => {
          const l = w.d.props ?? [], h = 150, x = l.length ? Math.min(360, l[l.length - 1].x + 70) : 300;
          w.d.props = [...l, { id: Date.now(), img: cut.url, ar: cut.ar || 1, h, x }].slice(-3);
          this.prop.set(w.d.props.length - 1);
        });
      }
      this.pickExtra('photo');
    } catch { /* not a picture the browser can read */ }
    finally { this.busy.set(false); }
  }
  protected propBy(k: number): void {
    const i = this.prop();
    this.s.change((w) => { const p = w.d.props[i]; if (p) w.d.props[i] = { ...p, h: Math.max(50, Math.min(300, Math.round(p.h * k))) }; }, 'size');
  }
  protected propFlip(): void {
    const i = this.prop();
    this.s.change((w) => { const p = w.d.props[i]; if (p) w.d.props[i] = { ...p, flip: !p.flip }; });
  }
  protected propOut(): void {
    const i = this.prop();
    this.s.change((w) => { w.d.props = w.d.props.filter((_, j) => j !== i); });
    this.prop.set(0);
  }
  protected readonly printed = computed(() => { const d = this.s.design(); return !!(d.panel.big.img || d.panel.small.img || d.sign.img || d.ringPrint.img); });
  protected unprint(): void {
    this.s.change((w) => { const d = w.d; for (const P of [d.panel.big, d.panel.small]) { P.img = null; if (P.art === 'img') P.art = 'plain'; } if (d.sign.bg === 'img') d.sign.bg = 'white'; d.sign.img = null; d.ringPrint.img = null; });
  }
  private pickExtra(k: Extra): void {
    this.sel.set(k);
    this.show('add');
    this.toOptions();
  }
  /** The options of what was just picked come into sight (they sit under the cards). */
  private toOptions(): void {
    if (this.browser) setTimeout(() => this.host.nativeElement.querySelector('.more-opts')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
  }
  /** A finger that drags over the picture probably wants to draw: the button for it answers. */
  protected from: PointerEvent | null = null;
  protected readonly nudge = signal(false);
  protected dragged(e: PointerEvent): void {
    if (this.pulled) { this.pulled = false; return; }
    if (this.pen() || !this.from || Math.hypot(e.clientX - this.from.clientX, e.clientY - this.from.clientY) < 34) return;
    this.nudge.set(true);
    setTimeout(() => this.nudge.set(false), 1600);
  }
  protected dice(turn = true): void {
    if (turn) this.scene()?.turn(1);
    this.own.set(false);
    this.s.dice();
    this.news.set(fill(this.t().diced, { base: this.w().base[this.s.design().base], pal: this.s.palette()?.n[this.li()] ?? '' }));
  }
  protected undo(): void {
    this.s.undo();
  }

  // ---------- drawing with a finger ----------
  protected readonly pens = ['bal', 'flo', 'rub'] as const;
  protected readonly sizes = ['s', 'm', 'l'] as const;
  /** What the finger does now; null when nobody draws. */
  protected readonly pen = signal<'bal' | 'flo' | 'rub' | null>(null);
  protected readonly size = signal<'s' | 'm' | 'l'>('m');
  protected readonly mouse = signal(this.browser && matchMedia('(pointer: fine)').matches);
  private readonly draft = signal<Design | null>(null);
  private steps: Design[] = [];
  /** How many lines can be taken back. */
  protected readonly lines = signal(0);
  /** On the stage: the drawing while somebody draws, otherwise the decoration. */
  protected readonly view = computed(() => this.draft() ?? this.s.design());
  /** Half the thickness of the line, in units of the drawing. */
  protected readonly nib = computed(() => { const p = this.pen(), z = this.size(); return p === null ? null : p === 'flo' ? 15 : p === 'rub' ? { s: 13, m: 22, l: 34 }[z] : { s: 15, m: 26, l: 40 }[z]; });
  protected readonly wipeable = computed(() => {
    const d = this.view(), b = d.base, bal = d.style[b] !== 'free' || !!d.strokes[b]?.length, flo = !!d.fstrokes[b]?.length;
    return this.pen() === 'bal' ? bal : this.pen() === 'flo' ? flo : bal || flo;
  });
  private wet: number[][] | null = null;
  private frame = 0;
  private drewAt = 0;

  protected startDrawing(k: 'bal' | 'flo' = 'bal'): void {
    this.draft.set(E.cloneDesign(this.s.design()) as Design);
    this.steps = [];
    this.lines.set(0);
    this.pen.set(k);
  }
  /** A changed copy: only what the pen touches is new, so it is quick enough for every frame. */
  private ink(fn: (d: Design, b: Base) => void): void {
    const d0 = this.draft();
    if (!d0) return;
    const d = { ...d0, style: { ...d0.style }, strokes: { ...d0.strokes }, fstrokes: { ...d0.fstrokes }, rub: { ...d0.rub }, flo: { ...d0.flo } };
    fn(d, d.base);
    this.draft.set(d);
  }
  private step(): void {
    this.steps.push(this.draft()!);
    this.lines.set(this.steps.length);
  }
  protected line(e: Stroke): void {
    const p = this.pen();
    if (!p || !this.draft()) return;
    if (e.at === 'start') {
      this.step();
      this.wet = [spot(e)];
      if (p === 'rub') this.wipeAt();
      else if (p === 'flo' && !this.draft()!.hand) this.ink((d, b) => { d.hand = true; d.fstrokes[b] = (d.fstrokes[b] ?? []).filter((l) => l.length > 1); });
      this.ink((d, b) => { if (p === 'bal') d.strokes[b] = [...(d.strokes[b] ?? []), []]; else if (p === 'flo') d.fstrokes[b] = [...(d.fstrokes[b] ?? []), []]; });
      return;
    }
    const w = this.wet;
    if (!w) return;
    const l = w[w.length - 1], far = p === 'rub' ? 6 : 9;
    if (Math.hypot(e.x - l[0], e.y - l[1]) >= far) {
      w.push(spot(e));
      if (p === 'rub') this.wipeAt();
      else if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; if (p === 'bal' || performance.now() - this.drewAt > Math.max(70, (this.scene()?.lastDraw ?? 0) * 3)) { this.drewAt = performance.now(); this.pour(); } });
    }
    if (e.at === 'end') {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      // a touch without moving: one small bunch
      if (w.length === 1 && p !== 'rub') { const [x, y] = w[0].map(Math.round); w.splice(0, 1, [x - 7, y], [x, y - 1], [x + 7, y]); }
      if (p !== 'rub') this.pour();
      this.wet = null;
    }
  }
  /** The line under the finger becomes balloons or flowers. */
  private pour(): void {
    const w = this.wet?.map((q) => [q[0], q[1]]), z = PEN[this.size()];
    if (!w || w.length < 2) return;
    if (this.pen() === 'bal' && z !== 1) w[0].push(z);
    this.ink((d, b) => {
      const to = this.pen() === 'flo' ? d.fstrokes : d.strokes;
      to[b] = [...(to[b] ?? []).slice(0, -1), w];
    });
  }
  private wipeAt(): void {
    const [x, y] = this.wet![this.wet!.length - 1], r = this.nib() ?? 20;
    this.ink((d, b) => {
      d.rub![b] = [...(d.rub![b] ?? []), [Math.round(x), Math.round(y), r, d.strokes[b]?.length ?? 0, 1]];
      // flowers: the line is cut where the eraser passed
      const f = d.fstrokes[b] ?? [], hit = f.some((l) => l.some((q) => Math.hypot(q[0] - x, q[1] - y) < r));
      if (hit) {
        d.hand = true;
        d.fstrokes[b] = f.flatMap((l) => {
          const o: number[][][] = [[]];
          for (const q of dense(l)) if (Math.hypot(q[0] - x, q[1] - y) < r) o.push([]); else o[o.length - 1].push(q);
          return o.filter((k) => k.length > 2);
        });
      }
    });
  }
  /** Everything of one kind away: an empty panel to draw on. */
  protected wipe(): void {
    const p = this.pen();
    this.step();
    this.ink((d, b) => {
      if (p !== 'flo') { d.style[b] = 'free'; d.strokes[b] = []; d.rub![b] = []; }
      if (p !== 'bal') { d.hand = true; d.fstrokes[b] = []; }
    });
  }
  protected back1(): void {
    const d = this.steps.pop();
    if (d) this.draft.set(d);
    this.lines.set(this.steps.length);
  }
  protected floKind(k: Design['flo']['kind']): void {
    this.ink((d) => (d.flo.kind = k));
  }
  protected doneDrawing(): void {
    const d = this.draft();
    if (d && JSON.stringify(d) !== JSON.stringify(this.s.design())) this.s.keep(d);
    this.draft.set(null);
    this.pen.set(null);
  }
  protected key(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target as Element).matches?.('input, textarea')) { e.preventDefault(); if (this.pen()) this.back1(); else this.undo(); }
    else if (e.key === 'Escape' && this.pen()) this.doneDrawing();
  }

  // ---------- the dock ----------
  protected show(k: Tab): void {
    this.tab.set(k);
    // the choices come right under the scene
    setTimeout(() => {
      const d = this.dock()?.nativeElement, t = this.tabsEl()?.nativeElement;
      if (d && t && d.scrollHeight > d.clientHeight + 4) d.scrollTo({ top: t.offsetTop, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
  protected age(by: number): void {
    const n = Math.max(1, Math.min(99, (+this.s.ask().age || (by > 0 ? 0 : 2)) + by));
    this.s.facts({ age: String(n) }, 'age');
  }
  protected setAge(v: string): void {
    this.s.facts({ age: v.replace(/\D/g, '').slice(0, 2).replace(/^0+/, '') }, 'age');
  }
  protected kid(k: 'girl' | 'boy'): void {
    this.s.facts({ kid: this.s.ask().kid === k ? null : k });
  }
  protected place(k: 'garden' | 'night'): void {
    this.s.place(this.s.design().scene === k ? 'paper' : k);
  }
  protected joined(l: Line[]): string {
    return l.map((x) => x.t).join(' ');
  }
  protected toOwn(): void {
    if (this.own()) this.s.say(0);
    this.own.update((o) => !o);
  }
  protected set(fn: (d: Design) => void): void {
    this.s.change((w) => fn(w.d));
  }
  protected add(k: Extra): void {
    if (k === 'photo') { this.sel.set(k); return this.toOptions(); }
    if (this.s.has(k) && this.sel() === k) { this.s.extra(k, false); return this.sel.set(null); }
    if (!this.s.has(k)) this.s.extra(k, true);
    this.sel.set(k);
  }
  protected num(by: number): void {
    this.s.change((w) => { w.d.num = String(Math.max(1, Math.min(99, (+w.d.num || 1) + by))); if (w.ask.occ === 'bday') w.ask = { ...w.ask, age: w.d.num }; placeNumber(w.d); }, 'num');
  }
  protected setBow(h: string): void {
    this.set((d) => { if (d.base === 'door') d.biz.bowcol = h; else d.panel.big.acol = h; });
  }
  /** Drawn flowers and rubbed-out balloons don't exist in the detailed editor: no way there that would lose them. */
  protected readonly ownHand = computed(() => {
    const d = this.s.design();
    return !!d.hand || !!d.rub?.[d.base]?.length;
  });
  /** The detailed editor continues with the very same design. */
  protected toFull(): void {
    try {
      const d = E.withoutPictures(this.s.design()) as Design;
      if (d.strokes[d.base]?.length && d.style[d.base] !== 'free') { d.strokes[d.base] = E.asLines(this.s.design()) as number[][][]; d.style[d.base] = 'free'; }
      localStorage.setItem(OLD, JSON.stringify({ ...d, step: 1, scene: d.scene === 'paper' ? 'plain' : d.scene }));
      sessionStorage.setItem(GONE, '1');
    } catch { /* it opens with its own start */ }
    void this.router.navigate(this.nav.link('decor-designer'), { queryParams: { full: 1 } });
  }

  // ---------- price, picture, link ----------
  protected readonly asking = signal(false);
  protected readonly sent = signal(false);
  protected readonly sharing = signal(false);
  protected readonly copied = signal(false);
  protected readonly shot = signal('');
  protected readonly still = computed(() => (this.browser && this.asking() ? mini(this.s.design()) : ''));
  protected readonly request = (f: AskForm) => this.rq.design(this.s.work(), f);
  private url = '';
  private blob: Blob | null = null;
  protected readonly canShare = signal(this.browser && typeof navigator.share === 'function');

  protected share(): void {
    this.sharing.set(true);
    this.copied.set(false);
    void this.draw();
  }
  private async draw(): Promise<Blob | null> {
    this.shot.set('');
    try {
      this.blob = await picture(this.s.design());
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(this.blob);
      this.shot.set(this.url);
    } catch {
      this.blob = null;
    }
    return this.blob;
  }
  protected link(): string {
    return `${SITE_URL}/${this.tr.currentLocale()}/decor-designer?d=${pack(this.s.work())}`;
  }
  protected async send(): Promise<void> {
    const f = this.blob && new File([this.blob], 'dekora.png', { type: 'image/png' }), text = this.t().shMsg, url = this.link();
    try {
      await navigator.share(f && navigator.canShare?.({ files: [f] }) ? { files: [f], text, url } : { text, url });
    } catch { /* closed without sharing */ }
  }
  protected async save(): Promise<void> {
    if (!this.sharing() || !this.blob) await this.draw();
    if (!this.url) return;
    const a = this.doc.createElement('a');
    a.href = this.url;
    a.download = `dekora-${this.s.ask().name.trim().toLowerCase().replace(/[^\p{L}\d]+/gu, '-') || 'dekoracija'}.png`;
    a.click();
  }
  protected async copyLink(): Promise<void> {
    try { await navigator.clipboard.writeText(this.link()); this.copied.set(true); setTimeout(() => this.copied.set(false), 2600); } catch { /* blocked: sharing still works */ }
  }
}
