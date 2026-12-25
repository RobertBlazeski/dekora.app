import { paint, still } from './balloons';
import { Design } from './designs';
import * as E from './engine';
import { carried, lettering } from './fonts';

const W = 400, H = 480;
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const doc = (inner: string, w: number, css: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${w}" height="${w * 1.2}"><style>${css}</style>${inner}</svg>`;
async function image(svg: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
  await img.decode?.().catch(() => undefined);
  return img;
}
function canvas(w: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round(w * 1.2);
  return [c, c.getContext('2d', { willReadFrequently: w <= W })!];
}

// ---------- the words ----------
/** A piece of lettering as the browser itself places it: where it starts, in which font and colour. */
interface Run { t: string; x: number; y: number; m: DOMMatrix | null; style: string; size: number; family: string; fill: string; stroke: string; sw: number; ls: number; a: number; glow: boolean }
function runsOf(inner: string): Run[] {
  const box = document.createElement('div'), out: Run[] = [];
  box.style.cssText = `position:fixed;left:-9999px;top:0;width:${W}px;height:${H}px;visibility:hidden;pointer-events:none`;
  box.innerHTML = E.seal(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${inner}</svg>`);
  document.body.append(box);
  try {
    box.querySelectorAll('text').forEach((el) => {
      let a = 1;
      for (let p: Element | null = el; p && p !== box; p = p.parentElement) a *= +getComputedStyle(p).opacity;
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let i = 0;
      while (walk.nextNode()) {
        const t = walk.currentNode.nodeValue ?? '';
        if (!t) continue;
        const s = getComputedStyle(walk.currentNode.parentElement!), at = el.getStartPositionOfChar(i);
        i += t.length;
        const ink = (v: string) => (v.startsWith('url') ? '#C9A36A' : v === 'none' ? '' : v);
        out.push({ t, x: at.x, y: at.y, m: el.getCTM(), style: `${s.fontStyle} ${s.fontWeight}`, size: parseFloat(s.fontSize), family: s.fontFamily, fill: ink(s.fill), stroke: ink(s.stroke), sw: parseFloat(s.strokeWidth) || 0, ls: parseFloat(s.letterSpacing) || 0, a, glow: el.hasAttribute('filter') });
      }
    });
  } finally {
    box.remove();
  }
  return out;
}
/** Writes the lettering with the fonts the page already has. */
function write(g: CanvasRenderingContext2D, runs: Run[], k: number): void {
  for (const r of runs) {
    g.save();
    g.setTransform(k, 0, 0, k, 0, 0);
    if (r.m) g.transform(r.m.a, r.m.b, r.m.c, r.m.d, r.m.e, r.m.f);
    g.globalAlpha = r.a;
    g.lineJoin = 'round';
    if (r.glow) { g.shadowColor = r.stroke || r.fill; g.shadowBlur = r.size * 0.35 * k; }
    let x = r.x;
    // Cormorant's figures hang below the line here; the display font has them standing, as on the panel
    const parts = /Cormorant/.test(r.family) ? r.t.split(/(\d+)/).filter((p) => p) : [r.t];
    for (const p of parts) {
      const d = parts.length > 0 && /^\d+$/.test(p) && /Cormorant/.test(r.family);
      g.font = d ? `400 ${r.size * 0.86}px "Yeseva One", serif` : `${r.style} ${r.size}px ${r.family}`;
      for (const c of r.ls ? [...p] : [p]) {
        if (r.fill) { g.fillStyle = r.fill; g.fillText(c, x, r.y); }
        if (r.stroke && r.sw) { g.strokeStyle = r.stroke; g.lineWidth = r.sw; g.strokeText(c, x, r.y); }
        x += g.measureText(c).width + r.ls;
      }
    }
    g.restore();
  }
}
/** How much two drawings of the same words cover each other, 0–1. */
function same(a: CanvasRenderingContext2D, b: CanvasRenderingContext2D): number {
  const p = a.getImageData(0, 0, W, H).data, q = b.getImageData(0, 0, W, H).data;
  let both = 0, any = 0;
  for (let i = 3; i < p.length; i += 4) { both += Math.min(p[i], q[i]); any += Math.max(p[i], q[i]); }
  return any ? both / any : 1;
}
/**
 * The words of a layer. A drawing with fonts inside says it is ready before its fonts are, so it is
 * compared with the words written by the page until they agree; if they never do, those are used.
 */
async function words(g: CanvasRenderingContext2D, inner: string, w: number, quick: boolean): Promise<void> {
  const runs = runsOf(inner);
  if (!runs.length) return;
  const css = quick ? '' : await carried();
  if (css) {
    const used = css.split('@font-face').filter((f) => { const n = /font-family:'([^']+)'/.exec(f)?.[1]; return n && inner.includes(`"${n}"`); }).map((f) => '@font-face' + f).join('');
    const [, want] = canvas(W), [, got] = canvas(W);
    write(want, runs.map((r) => ({ ...r, glow: false })), 1);
    const img = await image(doc(inner, w, used + 'svg *{visibility:hidden}text,text *{visibility:visible;filter:none}'));
    for (let i = 0; i < 24; i++) {
      got.clearRect(0, 0, W, H);
      got.drawImage(img, 0, 0, W, H);
      if (same(want, got) > 0.55) {
        const glow = runs.filter((r) => r.glow);
        if (glow.length) write(g, glow, w / W);
        g.setTransform(1, 0, 0, 1, 0, 0);
        return void g.drawImage(img, 0, 0, w, w * 1.2);
      }
      await sleep(50);
    }
  }
  write(g, runs, w / W);
}

/** The design as a picture (1200 × 1440), as it looks in the scene. `quick`: small ones for the choices. */
export async function picture(d: Design, w = 1200, sign = true, quick = false): Promise<Blob> {
  await lettering('Аa' + [d.vin, d.vin2, d.sign, d.mirror].flatMap((s) => s.lines.map((l) => l.t + l.t.toUpperCase())).join('') + d.neon.t + '0123456789');
  await document.fonts.load('400 20px "Yeseva One"', '0123456789').catch(() => null);
  const h = Math.round(w * 1.2), k = w / W, l = E.drawLayers(d), bare = 'text{display:none}';
  const [a, b] = await Promise.all([image(doc(l.defs + l.room + l.back, w, bare)), l.front ? image(doc(l.defs + l.front, w, bare)) : null]);
  const [c, g] = canvas(w);
  g.drawImage(a, 0, 0, w, h);
  await words(g, l.defs + l.back, w, quick);
  g.setTransform(k, 0, 0, k, 0, 0);
  paint(g, still(l.balls), k);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (b) {
    g.drawImage(b, 0, 0, w, h);
    if (l.front.includes('<text')) await words(g, l.defs + l.front, w, quick);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (sign) {
    g.fillStyle = d.scene === 'night' ? 'rgba(255,233,174,.9)' : 'rgba(142,19,48,.85)';
    g.font = `800 ${w * 0.024}px Nunito, Manrope, sans-serif`;
    g.fillText('dekora.mk', w * 0.034, h * 0.974);
  }
  return new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('png'))), quick ? 'image/webp' : 'image/png', 0.9));
}
