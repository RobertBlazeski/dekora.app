import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { Look, paint } from './balloons';
import { Design } from './designs';
import * as E from './engine';
import { lettering } from './fonts';

export type Part = 'balls' | 'text' | 'text2' | 'base' | 'pbig' | 'psmall' | 'drape' | 'bow' | 'flowers' | 'peds' | 'num' | 'neon' | 'mirror' | 'props' | 'room';
export interface Tap { part: Part; x: number; y: number }
/** A finger on a picture or on the number: units of the drawing, and how much two fingers spread. */
export interface Drag { dx: number; dy: number; ds: number; end?: boolean }

/** A line drawn on the scene, in the units of the drawing. */
export interface Pull { what: 'ped' | 'num' | 'prop'; i: number; dx: number; dy: number; end?: boolean }
export interface Stroke { x: number; y: number; at: 'start' | 'move' | 'end' }
interface Bit extends Look { id: number; tx: number; ty: number; tr: number; vx: number; vy: number; vr: number; wait: number; go: boolean; speed: number }

/**
 * The living scene: the paper room, the structure and the flowers are drawings, the balloons are
 * real little bodies between them. When the design changes they fly to their new places, take their
 * new colours and settle; a breeze passes now and then; touch one and its neighbours feel it.
 */
@Component({
  selector: 'fr-decor-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="st" #st [class.pan]="!locked()" [class.grab]="hold()" [class.draws]="pen()" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)" (pointercancel)="up($event, true)" (pointerleave)="pen() && !at.size && show($event, false)" (wheel)="wheel($event)">
      <div class="lay" #room></div>
      <div class="lay" #back></div>
      <canvas class="lay" #cv></canvas>
      <div class="lay" #front></div>
      @if (pen()) {<i class="tip" #tip [style.--r.px]="tipR()"></i>}
    </div>
  `,
  styles: `
    :host { display: block; position: relative; overflow: hidden; -webkit-user-select: none; user-select: none; }
    .st { position: absolute; inset: 0; touch-action: none; cursor: pointer; }
    .st.pan { touch-action: pan-y; }
    .st.grab { cursor: grab; }
    .lay { position: absolute; inset: 0; width: 100%; height: 100%; }
    canvas { pointer-events: none; }
    .st.draws { touch-action: none; cursor: crosshair; }
    .tip { position: absolute; left: 0; top: 0; width: calc(var(--r) * 2); height: calc(var(--r) * 2); margin: calc(var(--r) * -1) 0 0 calc(var(--r) * -1); border: 1.5px solid #8e1330; border-radius: 50%; background: rgba(255, 253, 249, .28); opacity: 0; pointer-events: none; transition: opacity .15s; }
    :host ::ng-deep .lay > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    :host ::ng-deep [data-p] { transform-box: fill-box; transform-origin: 50% 60%; }
  `,
})
export class DecorScene {
  readonly design = input.required<Design>();
  /** The page doesn't scroll under the finger (the full-screen designer). */
  readonly locked = input(true);
  /** What the finger drags: nothing (it swipes to the next idea), the picture or the number. */
  readonly hold = input<'picture' | 'number' | null>(null);
  readonly swipes = input(true);
  /** Empty room above the set, in pixels (buttons sit there). */
  readonly top = input(0);
  /** Room kept free under the floor line (buttons that lie over the lower edge). */
  readonly low = input(0);
  /** The finger draws: half the thickness of its line, in units (null: it doesn't draw). */
  readonly pen = input<number | null>(null);
  readonly drew = output<Stroke>();
  protected readonly tipR = computed(() => { this.size(); return (this.pen() ?? 0) * this.k; });
  readonly tapped = output<Tap>();
  /** Something pulled with a finger (a pedestal, the number, an own figure): how far it went since the finger came down, in units. */
  readonly moved = output<Pull>();
  readonly swiped = output<1 | -1>();
  readonly dragged = output<Drag>();
  readonly ready = output<void>();

  private readonly st = viewChild.required<ElementRef<HTMLElement>>('st');
  private readonly room = viewChild.required<ElementRef<HTMLElement>>('room');
  private readonly back = viewChild.required<ElementRef<HTMLElement>>('back');
  private readonly front = viewChild.required<ElementRef<HTMLElement>>('front');
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly tip = viewChild<ElementRef<HTMLElement>>('tip');

  private W = 0;
  private H = 0;
  private k = 1; // pixels per unit
  private ox = 0;
  private oy = 0;
  private dpr = 1;
  private bits: Bit[] = [];
  private raf = 0;
  private last = 0;
  private born = false;
  private calm = false;
  private seen = true;
  private wind = -10; // when the last breeze started (s)
  private now = 0;
  private keys = { room: '', back: '', front: '' };
  private readonly size = signal(0);
  private leaving: 1 | -1 | 0 = 0;
  /** The design whose panel, flowers and words are on the stage. */
  private drawn: Design | null = null;
  /** Time the last redraw took, for the tests. */
  lastDraw = 0;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const ro = new ResizeObserver(() => this.measure());
      ro.observe(this.st().nativeElement);
      const io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.wake(); });
      io.observe(this.st().nativeElement);
      this.measure();
      destroy.onDestroy(() => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(this.raf); this.raf = 0; });
      // the lettering arrives a moment later: write it again in its own font
      void lettering().then(() => {
        this.keys.back = this.keys.front = '';
        if (this.W) this.draw(this.design(), true);
      });
    });
    effect(() => {
      this.top();
      this.low();
      untracked(() => this.size() && this.measure(true));
    });
    effect(() => {
      const d = this.design();
      if (this.size()) untracked(() => this.draw(d));
    });
  }

  private measure(again = false): void {
    const e = this.st().nativeElement, r = { width: e.clientWidth, height: e.clientHeight }, top = this.top(), low = this.low();
    if (!r.width || (!again && r.width === this.W && r.height === this.H)) return;
    const k0 = this.k, ox0 = this.ox, oy0 = this.oy;
    this.W = r.width;
    this.H = r.height;
    // the set stands on the floor near the lower edge and fills what is free
    const wide = this.W / this.H > 1.15;
    this.k = Math.min(this.W / (wide ? 420 : 404), (this.H - top - low) / (wide ? 470 : 452));
    this.ox = (this.W - 400 * this.k) / 2;
    const free = this.H - top - low - 452 * this.k;
    this.oy = this.H - low - (wide ? 470 : 458) * this.k - Math.max(0, free * 0.42);
    this.dpr = Math.min(2.5, devicePixelRatio || 1);
    const c = this.cv().nativeElement;
    c.width = Math.round(this.W * this.dpr);
    c.height = Math.round(this.H * this.dpr);
    this.frames();
    const first = !this.size();
    this.size.update((n) => n + 1);
    if (first) return;
    this.wake();
    if (!again || this.calm || (k0 === this.k && oy0 === this.oy)) return;
    // more or less room: the set grows into it instead of jumping
    const z = k0 / this.k, from = `translate(${(ox0 - this.ox * z).toFixed(1)}px, ${(oy0 - this.oy * z).toFixed(1)}px) scale(${z.toFixed(4)})`;
    for (const x of [this.back(), this.cv(), this.front()]) x.nativeElement.animate([{ transform: from, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 520, easing: 'cubic-bezier(.22,.9,.24,1)' });
  }
  private box(): string {
    return [-this.ox / this.k, -this.oy / this.k, this.W / this.k, this.H / this.k].map((n) => n.toFixed(2)).join(' ');
  }
  private frames(): void {
    this.st().nativeElement.querySelectorAll('.lay > svg').forEach((s) => s.setAttribute('viewBox', this.box()));
  }

  // ---------- drawing ----------
  private put(host: HTMLElement, inner: string, how: 'cut' | 'fade' | 'slide'): void {
    const old = [...host.children] as SVGElement[], box = document.createElement('div');
    box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${this.box()}" aria-hidden="true">${E.seal(inner)}</svg>`;
    const s = box.firstElementChild as SVGElement;
    host.append(s);
    if (how === 'cut' || this.calm || !old.length) return old.forEach((o) => o.remove());
    const d = this.leaving, t = how === 'slide' ? 420 : 260, e = 'cubic-bezier(.22,.9,.24,1)';
    const from = how === 'slide' ? { transform: `translateX(${d * 34}%)`, opacity: 0 } : { opacity: 0, transform: 'none' };
    s.animate([from, { transform: 'none', opacity: 1 }], { duration: t, easing: e });
    old.forEach((o) => {
      const a = o.animate([{ opacity: 1, transform: getComputedStyle(o).transform }, how === 'slide' ? { transform: `translateX(${-d * 42}%)`, opacity: 0 } : { opacity: 0 }], { duration: t * (how === 'slide' ? 0.75 : 1), easing: how === 'slide' ? e : 'linear', fill: 'forwards' });
      a.onfinish = () => o.remove();
    });
  }
  private draw(d: Design, still = false): void {
    const was = this.drawn, b0 = d.base;
    // while a line grows only the balloons change
    if (this.pen() !== null && was && was.base === b0 && was.fstrokes[b0] === d.fstrokes[b0] && was.flo.kind === d.flo.kind && was.vin === d.vin) return this.aim(E.ballsOf(d));
    this.drawn = d;
    const t0 = performance.now(), l = E.drawLayers(d);
    const r = this.room().nativeElement, b = this.back().nativeElement, f = this.front().nativeElement;
    this.shift(0, false);
    if (l.room !== this.keys.room) this.put(r, l.room, this.keys.room ? 'fade' : 'cut');
    // typing only changes the lettering: no fading while someone writes
    const bare = (s: string) => s.replace(/<g data-p="text">[\s\S]*?<\/g>/g, '');
    const how = this.leaving ? 'slide' : still || this.pen() !== null || (this.keys.back && bare(this.keys.back) === bare(l.back)) ? 'cut' : 'fade';
    if (l.back !== this.keys.back) this.put(b, l.defs + l.back, how);
    if (l.frontKey !== this.keys.front) this.put(f, l.front ? l.defs + l.front : '', this.leaving ? 'slide' : still || this.pen() !== null ? 'cut' : 'fade');
    this.keys = { room: l.room, back: l.back, front: l.frontKey };
    this.aim(l.balls);
    this.leaving = 0;
    this.lastDraw = performance.now() - t0;
    if (!this.born) {
      this.born = true;
      this.ready.emit();
    }
  }

  // ---------- the balloons ----------
  /** Every balloon goes to the nearest place of the new garland; extra ones let go and rise. */
  private aim(next: { x: number; y: number; r: number; z: number; c: string; rot: number; i: number }[]): void {
    const live = this.bits.filter((b) => b.go), free = new Set(live), out: Bit[] = [], first = !live.length, dir = this.leaving;
    const same = live.length === next.length && next.every((n, i) => Math.abs(live[i].tx - n.x) < 0.01 && Math.abs(live[i].ty - n.y) < 0.01);
    // balloons that stay where they were keep their own place, the rest go to the nearest free one
    const own = new Map(live.map((b) => [b.id, b])), pen = untracked(this.pen) !== null;
    const stay = next.map((n) => { const b = own.get(n.i); return b && free.has(b) && Math.abs(b.tx - n.x) + Math.abs(b.ty - n.y) < 3 ? (free.delete(b), b) : null; });
    next.forEach((n, i) => {
      let b: Bit | null = same ? live[i] : stay[i];
      if (!b && !pen) {
        let best = 1e9;
        for (const o of free) {
          const e = (o.x - n.x) ** 2 + (o.y - n.y) ** 2 + (o.tr - n.r) ** 2 * 6;
          if (e < best) { best = e; b = o; }
        }
      }
      if (b) free.delete(b);
      const g: Bit = b ?? { id: n.i, x: n.x, y: n.y + (pen ? 0 : first ? 10 : 6), r: 0, rot: 0, c: n.c, dark: false, tx: 0, ty: 0, tr: 0, vx: 0, vy: 0, vr: 0, wait: 0, go: true, speed: 0.85 + Math.random() * 0.3, mix: 1 };
      if (g.c !== n.c) {
        g.was = g.c;
        g.c = n.c;
        g.mix = -Math.max(0, (n.x + 440 - n.y) / 1500) - Math.random() * 0.1; // a wave of colour from the floor up
      }
      if (!b) g.wait = pen ? 0 : first ? Math.max(0, (440 - n.y) / 1100) : 0.05;
      if (dir && b) g.vx -= dir * 260 * (0.6 + Math.random() * 0.8);
      Object.assign(g, { id: n.i, tx: n.x, ty: n.y, tr: n.r, rot: n.rot * 0.006, dark: n.z < -0.42 });
      out.push(g);
    });
    for (const o of free) {
      o.go = false;
      o.a = 1;
    }
    this.bits = [...[...free], ...out];
    if (this.calm) {
      this.bits = out;
      for (const b of out) Object.assign(b, { x: b.tx, y: b.ty, r: b.tr, mix: 1, wait: 0, vx: 0, vy: 0, vr: 0 });
    }
    this.wake();
  }
  /** A breath of air through the garland. */
  breeze(): void {
    this.wind = this.now;
    this.wake();
  }
  /** A touch: the balloons around it give way and come back. */
  poke(x: number, y: number, power = 1): void {
    if (this.calm) return;
    for (const b of this.bits) {
      const dx = b.x - x, dy = b.y - y, q = Math.hypot(dx, dy) || 1, f = Math.exp(-((q / 46) ** 2)) * 90 * power;
      b.vx += (dx / q) * f;
      b.vy += (dy / q) * f;
      
    }
    this.wake();
  }
  /** The chosen thing answers with a small hop. */
  hop(part: Part): void {
    if (this.calm) return;
    if (part === 'balls') return;
    this.st().nativeElement.querySelectorAll(`.lay > svg:last-child [data-p="${part}"]`).forEach((e) => e.animate([{ transform: 'none' }, { transform: 'scale(1.02)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }));
  }
  private wake(): void {
    if (this.raf || !this.W) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }
  private readonly tick = (t: number) => {
    const dt = Math.min(0.034, this.last ? (t - this.last) / 1000 : 0.016);
    this.last = t;
    this.now += dt;
    let busy = 0;
    const n = 2, h = dt / n;
    for (const b of this.bits) {
      if (b.wait > 0) { b.wait -= dt; busy++; continue; }
      if (b.go) {
        const K = 130 * b.speed, C = 25;
        for (let i = 0; i < n; i++) {
          b.vx += ((b.tx - b.x) * K - b.vx * C) * h; b.x += b.vx * h;
          b.vy += ((b.ty - b.y) * K - b.vy * C) * h; b.y += b.vy * h;
          b.vr += ((b.tr - b.r) * 190 - b.vr * 28) * h; b.r = Math.max(0, b.r + b.vr * h);
        }
        if (Math.abs(b.tx - b.x) + Math.abs(b.ty - b.y) + Math.abs(b.tr - b.r) > 0.12 || Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.vr) > 1.2) busy++;
        else { b.x = b.tx; b.y = b.ty; b.r = b.tr; b.vx = b.vy = b.vr = 0; }
        if ((b.mix ?? 1) < 1) { b.mix = Math.min(1, b.mix! + dt * 3.2); busy++; if (b.mix >= 1) b.was = undefined; }
      } else {
        // no longer needed: it fades where it is
        b.a = (b.a ?? 1) - dt * 4.2;
        busy++;
      }
    }
    if (this.bits.some((b) => !b.go && (b.a ?? 1) <= 0)) this.bits = this.bits.filter((b) => b.go || (b.a ?? 1) > 0);
    const w = this.now - this.wind, blowing = w < 2.6;
    this.render(blowing ? w : -1);
    this.raf = (busy || blowing) && this.seen ? requestAnimationFrame(this.tick) : 0;
  };
  private render(w: number): void {
    const c = this.cv().nativeElement, g = c.getContext('2d')!, k = this.k * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, k, this.ox * this.dpr, this.oy * this.dpr);
    let l: Look[] = this.bits.map((b) => ((b.mix ?? 1) < 0 ? { ...b, mix: 0 } : b));
    if (w >= 0) {
      const env = Math.sin((Math.PI * w) / 2.6);
      l = l.map((b) => {
        const s = Math.sin(w * 4.6 - b.x * 0.016 - b.y * 0.009) * env, up = Math.max(0.15, (440 - b.y) / 400);
        return { ...b, x: b.x + s * 2.1 * up, y: b.y + Math.cos(w * 4.6 - b.x * 0.02) * env * 0.8 * up, rot: b.rot + s * 0.05 };
      });
    }
    paint(g, l, k);
  }

  // ---------- fingers ----------
  protected readonly at = new Map<number, { x: number; y: number }>();
  private from = { x: 0, y: 0, t: 0 };
  private going = false;
  private gap = 0;
  private pull: { what: Pull['what']; i: number; x: number; y: number } | null = null;
  protected down(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && e.button) return;
    if (this.pen() !== null) {
      if (this.at.size) return;
      e.preventDefault();
      this.at.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.st().nativeElement.setPointerCapture?.(e.pointerId);
      this.show(e, true);
      this.drew.emit({ ...this.unit(e), at: 'start' });
      return;
    }
    this.at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.at.size === 1) {
      const under = document.elementsFromPoint(e.clientX, e.clientY).filter((n) => this.front().nativeElement.contains(n));
      const grab = under.map((n): [Pull['what'], number] | null => {
        const p = n.closest('[data-p="peds"] [data-i]'), k = n.closest('[data-p="props"] [data-k]');
        return p ? ['ped', +p.getAttribute('data-i')!] : k ? ['prop', +k.getAttribute('data-k')!] : n.closest('[data-p="num"]') ? ['num', 0] : null;
      }).find((x) => x);
      const u = this.unit(e);
      this.pull = grab ? { what: grab[0], i: grab[1], x: u.x, y: u.y } : null;
      if (this.pull) { e.preventDefault(); this.st().nativeElement.setPointerCapture?.(e.pointerId); }
    } else this.pull = null;
    if (this.at.size === 1) { this.from = { x: e.clientX, y: e.clientY, t: performance.now() }; this.going = false; }
    if (this.at.size === 2) this.gap = this.spread();
    if (this.locked() || this.hold()) this.st().nativeElement.setPointerCapture?.(e.pointerId);
  }
  protected move(e: PointerEvent): void {
    const p = this.at.get(e.pointerId);
    if (this.pen() !== null) {
      this.show(e, !!p || e.pointerType === 'mouse');
      if (p) for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) this.drew.emit({ ...this.unit(c), at: 'move' });
      return;
    }
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, all = this.at.size;
    this.at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const X = e.clientX - this.from.x, Y = e.clientY - this.from.y;
    if (!this.going && Math.hypot(X, Y) > 9) this.going = true;
    if (!this.going) return;
    if (this.pull) { const u = this.unit(e); return this.moved.emit({ what: this.pull.what, i: this.pull.i, dx: Math.round(u.x - this.pull.x), dy: Math.round(u.y - this.pull.y) }); }
    if (this.hold()) {
      let ds = 1;
      if (all === 2) { const g = this.spread(); ds = this.gap ? g / this.gap : 1; this.gap = g; }
      this.dragged.emit({ dx: dx / this.k / all, dy: dy / this.k / all, ds });
      return;
    }
    if (this.swipes() && Math.abs(X) > Math.abs(Y)) this.shift(X, false);
  }
  protected up(e: PointerEvent, lost = false): void {
    if (!this.at.delete(e.pointerId) || this.at.size) return;
    if (this.pen() !== null) {
      this.show(e, false);
      return this.drew.emit({ ...this.unit(e), at: 'end' });
    }
    const X = e.clientX - this.from.x, ms = performance.now() - this.from.t;
    if (!this.going && !lost) return this.tap(e);
    if (this.pull) { const p = this.pull, u = this.unit(e); this.pull = null; return this.moved.emit({ what: p.what, i: p.i, dx: Math.round(u.x - p.x), dy: Math.round(u.y - p.y), end: true }); }
    if (this.hold()) return this.dragged.emit({ dx: 0, dy: 0, ds: 1, end: true });
    if (!lost && this.swipes() && (Math.abs(X) > 64 || (Math.abs(X) > 26 && ms < 260))) {
      const d = X < 0 ? 1 : -1;
      this.leaving = d;
      this.swiped.emit(d);
      // nothing further back: the scene returns to its place
      setTimeout(() => { if (this.leaving) { this.leaving = 0; this.shift(0, true); } }, 120);
    } else this.shift(0, true);
  }
  private unit(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.st().nativeElement.getBoundingClientRect();
    return { x: Math.max(4, Math.min(396, (e.clientX - r.left - this.ox) / this.k)), y: Math.max(26, Math.min(E.FLOOR - 4, (e.clientY - r.top - this.oy) / this.k)) };
  }
  protected show(e: PointerEvent, on: boolean): void {
    const t = this.tip()?.nativeElement;
    if (!t) return;
    const r = this.st().nativeElement.getBoundingClientRect();
    t.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
    t.style.opacity = on ? '1' : '0';
  }
  protected wheel(e: WheelEvent): void {
    if (this.hold() !== 'picture') return;
    e.preventDefault();
    this.dragged.emit({ dx: 0, dy: 0, ds: Math.exp(-e.deltaY * 0.0014) });
  }
  /** Asks for the next design to arrive from the side, as after a swipe. */
  turn(d: 1 | -1): void {
    this.leaving = d;
  }
  private spread(): number {
    const [a, b] = [...this.at.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  /** The layers follow the finger at different speeds. */
  private shift(x: number, spring: boolean): void {
    const q = Math.sign(x) * Math.min(150, Math.abs(x) ** 0.92);
    ([[this.back(), 0.5], [this.cv(), 0.66], [this.front(), 0.82]] as const).forEach(([r, f]) => {
      const s = r.nativeElement.style;
      s.transition = spring && !this.calm ? 'transform .5s var(--spring)' : '';
      s.transform = x ? `translateX(${(q * f).toFixed(1)}px)` : '';
    });
  }
  private tap(e: PointerEvent): void {
    const r = this.st().nativeElement.getBoundingClientRect(), x = (e.clientX - r.left - this.ox) / this.k, y = (e.clientY - r.top - this.oy) / this.k;
    const part = this.what(e.clientX, e.clientY, x, y);
    if (part === 'balls') this.poke(x, y);
    else this.hop(part);
    this.tapped.emit({ part, x, y });
  }
  private what(cx: number, cy: number, x: number, y: number): Part {
    const of = (host: HTMLElement) => document.elementsFromPoint(cx, cy).filter((n) => host.contains(n)).map((n) => n.closest('[data-p]')?.getAttribute('data-p') as Part | undefined).find((p) => p);
    const front = of(this.front().nativeElement);
    if (front) return front === 'text' ? 'base' : (front as string) === 'roses' ? 'flowers' : front;
    const svg = this.back().nativeElement.lastElementChild;
    for (const t of Array.from(svg?.querySelectorAll('[data-p="text"]') ?? [])) {
      const b = t.getBoundingClientRect();
      if (b.width && cx > b.left - 8 && cx < b.right + 8 && cy > b.top - 6 && cy < b.bottom + 6) return t.closest('[data-p="text2"]') ? 'text2' : t.closest('[data-p="mirror"]') ? 'mirror' : 'text';
    }
    if (this.bits.some((b) => b.go && Math.hypot(b.x - x, b.y - y) < b.r * 1.08)) return 'balls';
    return of(this.back().nativeElement) ?? 'room';
  }
}
