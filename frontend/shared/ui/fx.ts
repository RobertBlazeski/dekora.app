// Dekora's own motion, drawn by hand: petals, snow, ribbon and the gift that wraps itself.
// Plain functions (no framework), everything is transform/opacity or one small canvas that only
// exists while something is moving. Nothing here ever catches a tap, waits for the customer or
// runs with "reduce motion".

export const canMove = (): boolean => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof Element.prototype.animate === 'function';

// ---------------------------------------------------------------- particles
export type Bit = 'petal' | 'snow' | 'drop' | 'mimosa' | 'paper' | 'thread';
interface P { k: Bit; x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; f: number; vf: number; t: number; life: number; c: string; g: number; drag: number }

const COLOURS: Record<Bit, string[]> = {
  petal: ['#8E1330', '#A8203F', '#C2405A', '#D9788A', '#F0B9C2'],
  snow: ['#FFFFFF', '#F4F9FD', '#DCE8F2'],
  drop: ['#BFD6E6', '#D9E7F1'],
  mimosa: ['#F2C230', '#F6D35F', '#E9B116', '#7E9B5B'],
  paper: ['#8E1330', '#C9A36A', '#F4E3BC', '#F2A7B8', '#FFFDF9'],
  thread: ['#8E1330', '#C9A36A'],
};
const MAX = 90;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let list: P[] = [];
let raf = 0;
let last = 0;
let dpr = 1;

/** One bit of the season (or of the moment), at 0,0. Shared by the burst and the sky. */
export function drawBit(c: CanvasRenderingContext2D, k: Bit, r: number, flip: number, colour: string): void {
  c.fillStyle = colour;
  switch (k) {
    case 'snow':
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
      break;
    case 'drop':
      c.beginPath();
      c.ellipse(0, 0, r * 0.6, r, 0, 0, 7);
      c.fill();
      break;
    case 'petal': {
      // A rose petal: a cupped heart-ish leaf, thin when it turns.
      const w = r * (0.25 + 0.75 * Math.abs(Math.cos(flip)));
      c.beginPath();
      c.moveTo(0, r);
      c.bezierCurveTo(-w * 1.25, r * 0.35, -w * 1.1, -r * 0.95, -w * 0.12, -r * 0.8);
      c.quadraticCurveTo(0, -r * 0.62, w * 0.12, -r * 0.8);
      c.bezierCurveTo(w * 1.1, -r * 0.95, w * 1.25, r * 0.35, 0, r);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.28)';
      c.lineWidth = Math.max(0.6, r * 0.1);
      c.beginPath();
      c.moveTo(0, r * 0.7);
      c.quadraticCurveTo(w * 0.35, 0, w * 0.1, -r * 0.5);
      c.stroke();
      break;
    }
    case 'mimosa':
      c.beginPath();
      c.arc(0, 0, r * 0.75, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.beginPath();
      c.arc(-r * 0.22, -r * 0.25, r * 0.28, 0, 7);
      c.fill();
      break;
    case 'paper': {
      const h = r * 1.5 * Math.cos(flip);
      c.fillRect(-r * 0.6, -h / 2, r * 1.2, h);
      break;
    }
    case 'thread':
      c.strokeStyle = colour;
      c.lineWidth = Math.max(1.4, r * 0.34);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-r * 1.6, 0);
      c.bezierCurveTo(-r * 0.6, -r * 1.6 * Math.cos(flip), r * 0.6, r * 1.6 * Math.cos(flip), r * 1.6, 0);
      c.stroke();
  }
}

function frame(now: number): void {
  if (!ctx || !canvas) return;
  const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
  last = now;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  list = list.filter((p) => (p.t += dt) < p.life && p.y < innerHeight + 30);
  for (const p of list) {
    if (p.t < 0) continue;
    p.vy += p.g * dt;
    const k = Math.exp(-p.drag * dt);
    p.vx *= k;
    p.vy = p.g > 0 ? Math.min(p.vy * k + 0, 900) : p.vy * k;
    p.x += (p.vx + (p.k === 'petal' ? Math.sin(p.t * 3 + p.f) * 26 : 0)) * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    p.f += p.vf * dt;
    const left = p.life - p.t;
    ctx.globalAlpha = Math.min(1, left * 2.4) * Math.min(1, p.t * 14 + 0.2);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    drawBit(ctx, p.k, p.r, p.f, p.c);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (list.length) raf = requestAnimationFrame(frame);
  else stop();
}
function stop(): void {
  cancelAnimationFrame(raf);
  raf = 0;
  canvas?.remove();
  canvas = ctx = null;
}
function start(): void {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:940';
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
  }
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}

export interface BurstOptions { n?: number; speed?: number; spread?: number; angle?: number; size?: number; life?: number; gravity?: number; width?: number; delay?: number }
/** A handful of petals (snow, drops, paper) from a point. */
export function burst(k: Bit, x: number, y: number, o: BurstOptions = {}): void {
  if (!canMove() || document.hidden) return;
  const { n = 9, speed = 170, spread = Math.PI * 2, angle = -Math.PI / 2, size = 6, life = 1.3, gravity = 260, width = 0, delay = 0 } = o;
  const cs = COLOURS[k];
  for (let i = 0; i < n && list.length < MAX; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed * (0.45 + Math.random() * 0.75);
    list.push({
      k, x: x + (Math.random() - 0.5) * width, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: size * (0.6 + Math.random() * 0.7),
      a: Math.random() * 6, va: (Math.random() - 0.5) * 7, f: Math.random() * 6, vf: 3 + Math.random() * 5, t: -delay - Math.random() * 0.05,
      life: life * (0.75 + Math.random() * 0.5), c: cs[(Math.random() * cs.length) | 0], g: gravity, drag: k === 'petal' ? 2.4 : k === 'paper' ? 1.8 : 0.7,
    });
  }
  start();
}

// ---------------------------------------------------------------- the gift that wraps itself
export interface WrapOptions {
  /** Photos of what goes in (1–3), as shown. */
  photos: string[];
  /** Where they lift from (the product photo, the set's tray, a card). */
  from: DOMRect;
  /** The bag icon. */
  to: HTMLElement | null;
  /** When the box has left for the bag (open the drawer here). */
  onGone?: () => void;
}
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const SPRING = 'cubic-bezier(.3,1.5,.5,1)';
let wrapping: (() => void) | null = null;

/**
 * The photos lift off the page, drop into a Dekora box, the lid closes, the ribbon runs round it
 * and ties itself, and the box hops into the bag. 1.15 s in all, on top of the page: the product
 * is already in the bag when it starts, scrolling and tapping work throughout, and any tap ends it.
 */
export function wrapGift(o: WrapOptions): void {
  wrapping?.();
  if (!canMove()) {
    o.onGone?.();
    return;
  }
  const vw = innerWidth, vh = innerHeight;
  const W = Math.min(148, vw * 0.36), H = W * 0.74;
  const cx = vw / 2, cy = Math.min(vh * 0.62, vh - H - 130);
  const root = document.createElement('div');
  root.className = 'dkw';
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = `--w:${W}px;--h:${H}px;left:${cx - W / 2}px;top:${cy - H / 2}px`;
  root.innerHTML = `
    <div class="dkw-glow"></div>
    <div class="dkw-box">
      <div class="dkw-back"></div>
      <div class="dkw-in"></div>
      <div class="dkw-front"><i class="dkw-v"></i><i class="dkw-h"></i></div>
      <div class="dkw-lid"><i class="dkw-lv"></i></div>
      <svg class="dkw-bow" viewBox="0 0 96 64" fill="none"><g class="dkw-tails"><path d="M46 30C40 42 34 50 26 60l9-1 4 4c4-11 8-20 11-31zM50 30c6 12 12 20 20 30l-9-1-4 4c-4-11-8-20-11-31z"/></g><path class="dkw-l" d="M48 28C38 8 12 0 8 14c-3 13 22 22 40 14z"/><path class="dkw-r" d="M48 28C58 8 84 0 88 14c3 13-22 22-40 14z"/><path class="dkw-k" d="M42 22h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H42a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z"/></svg>
    </div>`;
  document.body.appendChild(root);
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
  const anims: Animation[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  const run = (el: Element, frames: Keyframe[], opt: KeyframeAnimationOptions) => {
    const a = el.animate(frames, { fill: 'both', easing: EASE, ...opt });
    anims.push(a);
    return a;
  };
  let gone = false;
  const leave = () => {
    if (!gone) {
      gone = true;
      o.onGone?.();
    }
  };
  const end = () => {
    if (wrapping !== end) return;
    wrapping = null;
    timers.forEach(clearTimeout);
    anims.forEach((a) => a.cancel());
    removeEventListener('pointerdown', end, true);
    root.remove();
    ghosts.forEach((g) => g.remove());
    leave();
  };
  wrapping = end;
  // Any tap ends it (and still does what the tap was for).
  timers.push(setTimeout(() => addEventListener('pointerdown', end, { capture: true, once: true }), 60));

  const box = $('.dkw-box');
  run($('.dkw-glow'), [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.3 }, { opacity: 1, offset: 0.8 }, { opacity: 0, transform: 'scale(1.2)' }], { duration: 950 });
  run(box, [{ opacity: 0, transform: 'translateY(46px) scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: SPRING });
  run($('.dkw-lid'), [{ transform: 'translateY(-34px) translateX(30%) rotate(24deg)' }, { transform: 'translateY(-34px) translateX(30%) rotate(24deg)', offset: 0.68, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: 'none' }], { duration: 640 });

  // The photos: from the page, over the rim, down into the box.
  const ghosts = o.photos.slice(0, 3).map((src, i, all) => {
    const g = document.createElement('div');
    g.className = 'dkw-ph';
    g.style.cssText = `left:${o.from.left}px;top:${o.from.top}px;width:${o.from.width}px;height:${o.from.height}px;background-image:url("${src}")`;
    document.body.appendChild(g);
    const s = (W * 0.46) / o.from.width;
    const dx = cx + (i - (all.length - 1) / 2) * W * 0.24 - (o.from.left + o.from.width / 2);
    const up = cy - H * 1.05 - (o.from.top + o.from.height / 2);
    const tilt = (i - (all.length - 1) / 2) * 12 || 5;
    run(g, [
      { opacity: 1, transform: 'none', borderRadius: '20px' },
      { opacity: 1, transform: `translate(${dx * 0.86}px,${up}px) scale(${s * 1.12}) rotate(${tilt}deg)`, offset: 0.62, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { opacity: 1, transform: `translate(${dx}px,${up + H * 0.86}px) scale(${s * 0.92}) rotate(${tilt * 0.4}deg)`, offset: 0.93 },
      { opacity: 0, transform: `translate(${dx}px,${up + H * 1.05}px) scale(${s * 0.8})` },
    ], { duration: 430, delay: i * 60, easing: 'cubic-bezier(.3,.1,.3,1)' });
    return g;
  });

  const T = 590;
  run(box, [{ transform: 'none' }, { transform: 'scale(1.07,.9)', offset: 0.35 }, { transform: 'scale(.98,1.03)', offset: 0.7 }, { transform: 'none' }], { duration: 230, delay: T, fill: 'none' });
  run($('.dkw-v'), [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 130, delay: T + 60 });
  run($('.dkw-lv'), [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 90, delay: T });
  run($('.dkw-h'), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 150, delay: T + 90 });
  run($('.dkw-l'), [{ transform: 'scale(0) rotate(60deg)' }, { transform: 'none' }], { duration: 230, delay: T + 170, easing: SPRING });
  run($('.dkw-r'), [{ transform: 'scale(0) rotate(-60deg)' }, { transform: 'none' }], { duration: 230, delay: T + 195, easing: SPRING });
  run($('.dkw-tails'), [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 200, delay: T + 235 });
  run($('.dkw-k'), [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 160, delay: T + 160, easing: SPRING });
  timers.push(setTimeout(() => burst('petal', cx, cy - H * 0.55, { n: 9, speed: 210, spread: 2.4, size: 6 }), T + 250));

  // Off to the bag in one arc.
  const FLY = T + 440;
  timers.push(setTimeout(() => {
    const t = o.to?.getBoundingClientRect();
    const dx = t && t.width ? t.left + t.width / 2 - cx : 0;
    const dy = t && t.width ? t.top + t.height / 2 - cy : -vh * 0.5;
    run(root, [{ transform: 'none' }, { transform: `translateX(${dx}px)` }], { duration: 420, easing: 'cubic-bezier(.45,0,.9,.6)' });
    run(box, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(8px) scale(1.05,.93)', offset: 0.14 }, { transform: `translateY(${dy}px) scale(.16) rotate(14deg)`, opacity: 0.9 }], { duration: 420, easing: 'cubic-bezier(.2,.65,.35,1)' });
    leave();
    timers.push(setTimeout(end, 430));
  }, FLY));
}

/** Bring back a photo tile's own place: a small thing flies from one element to another (the saved heart). */
export function flyTo(from: Element, to: Element | null, html: string, size = 20): void {
  if (!canMove() || !to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!b.width || b.bottom < 0) return;
  const e = document.createElement('div');
  e.setAttribute('aria-hidden', 'true');
  e.style.cssText = `position:fixed;left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size}px;z-index:941;pointer-events:none`;
  e.innerHTML = html;
  document.body.appendChild(e);
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
  e.animate(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.35 - 18}px,${dy * 0.55 - 34}px) scale(1.25) rotate(-16deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.55)`, opacity: 0.2 }],
    { duration: 620, easing: 'cubic-bezier(.4,0,.3,1)' },
  ).onfinish = () => {
    e.remove();
    (to as HTMLElement).animate([{ transform: 'none' }, { transform: 'scale(1.28)' }, { transform: 'none' }], { duration: 300, easing: SPRING });
  };
}
