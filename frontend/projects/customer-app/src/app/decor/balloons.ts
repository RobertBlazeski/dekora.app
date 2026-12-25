import * as E from './engine';

/** A balloon ready to paint: place, size and colour in the units of the drawing (400 × 480). */
export interface Ball { x: number; y: number; r: number; z: number; c: string; rot: number; i: number }

type Pic = HTMLCanvasElement;
const cache = new Map<string, Pic>();
const canvas = (n: number): Pic => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
};
const rgba = (h: string, a: number) => `rgba(${E.hex2rgb(h).join(',')},${a})`;

/** One glossy balloon, painted once per colour and size, then only copied. */
function sprite(c: string, dark: boolean, px: number): Pic {
  const R = px <= 26 ? 26 : px <= 52 ? 52 : px <= 104 ? 104 : 208, key = c + +dark + '|' + R, had = cache.get(key);
  if (had) return had;
  const S = Math.ceil(R * 2.24), p = canvas(S), g = p.getContext('2d')!, m = S / 2, metal = E.METAL.includes(c), L = E.lum(c), sh = (k: number) => E.shade(c, dark ? k - 0.11 : k);
  g.translate(m, m);
  g.scale(R, R * 1.045);
  const fill = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, st: [number, string][]) => {
    const q = g.createRadialGradient(x0, y0, r0, x1, y1, r1);
    st.forEach(([o, v]) => q.addColorStop(o, v));
    g.fillStyle = q;
  };
  g.beginPath();
  g.arc(0, 0, 1, 0, 7);
  g.save();
  g.clip();
  if (metal) {
    // chrome: a dark horizon between two lights
    fill(-0.3, -0.46, 0.02, -0.06, -0.08, 1.12, [[0, sh(0.78)], [0.2, sh(0.42)], [0.42, sh(0.02)], [0.6, sh(-0.36)], [0.7, sh(-0.42)], [0.82, sh(0.1)], [0.9, sh(0.34)], [1, sh(-0.18)]]);
    g.fillRect(-1.1, -1.1, 2.2, 2.2);
  } else {
    const deep = L > 0.8 ? -0.17 : L < 0.1 ? -0.4 : -0.25;
    fill(-0.3, -0.42, 0.03, -0.04, -0.06, 1.08, [[0, sh(L > 0.8 ? 0.6 : 0.3)], [0.3, sh(L > 0.8 ? 0.2 : 0.1)], [0.58, sh(0)], [0.86, sh(deep * 0.72)], [1, sh(deep)]]);
    g.fillRect(-1.1, -1.1, 2.2, 2.2);
    // light coming through the far side
    fill(0.42, 0.56, 0, 0.42, 0.56, 0.62, [[0, rgba(E.shade(c, 0.5), L > 0.8 ? 0.5 : 0.42)], [1, rgba(E.shade(c, 0.5), 0)]]);
    g.fillRect(-1.1, -1.1, 2.2, 2.2);
  }
  g.restore();
  // the window's light and its small echo
  const glint = (x: number, y: number, rx: number, ry: number, a: number, o: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(rx, ry);
    fill(0, 0, 0, 0, 0, 1, [[0, `rgba(255,255,255,${o})`], [0.5, `rgba(255,255,255,${o * 0.72})`], [1, 'rgba(255,255,255,0)']]);
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.fill();
    g.restore();
  };
  glint(-0.36, -0.5, 0.36, 0.2, -0.72, dark ? 0.62 : 0.94);
  glint(-0.66, -0.12, 0.09, 0.16, 0.3, dark ? 0.3 : 0.5);
  g.lineWidth = 0.05;
  g.lineCap = 'round';
  g.strokeStyle = `rgba(255,255,255,${metal ? 0.6 : 0.34})`;
  g.beginPath();
  g.arc(0, 0, 0.88, 0.35, 1.25);
  g.stroke();
  cache.set(key, p);
  return p;
}
function shade(): Pic {
  const had = cache.get('shadow');
  if (had) return had;
  const p = canvas(128), g = p.getContext('2d')!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, 'rgba(66,8,32,.62)');
  q.addColorStop(0.62, 'rgba(66,8,32,.42)');
  q.addColorStop(1, 'rgba(66,8,32,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
  cache.set('shadow', p);
  return p;
}
export interface Look { x: number; y: number; r: number; rot: number; c: string; was?: string; mix?: number; dark: boolean; a?: number; sx?: number }

/** Paints the garland back to front; `k` = canvas pixels per unit of the drawing. */
export function paint(g: CanvasRenderingContext2D, list: readonly Look[], k: number, deep = true): void {
  const sh = shade();
  if (deep) {
    // what the whole garland throws on the panel and the wall behind it
    g.globalAlpha = 0.13;
    for (const b of list) if (b.r > 5) { const R = b.r * 1.5; g.drawImage(sh, b.x + 6 - R, b.y + 9 - R, R * 2, R * 2); }
  }
  for (const b of list) {
    if (b.r < 0.25) continue;
    const a = b.a ?? 1, R = b.r * 1.17;
    g.globalAlpha = 0.4 * a;
    g.drawImage(sh, b.x + b.r * 0.1 - R, b.y + b.r * 0.17 - R, R * 2, R * 2);
    const w = b.r * 1.12, sx = b.sx ?? 1;
    const put = (c: string, o: number) => {
      g.globalAlpha = o;
      if (b.rot || sx !== 1) {
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        g.scale(sx, 2 - sx);
        g.drawImage(sprite(c, b.dark, b.r * k), -w, -w, w * 2, w * 2);
        g.restore();
      } else g.drawImage(sprite(c, b.dark, b.r * k), b.x - w, b.y - w, w * 2, w * 2);
    };
    if (b.was && b.was !== b.c && (b.mix ?? 1) < 1) { put(b.was, a); put(b.c, a * (b.mix ?? 1)); } else put(b.c, a);
  }
  g.globalAlpha = 1;
}
export const still = (l: readonly Ball[]): Look[] => l.map((b) => ({ x: b.x, y: b.y, r: b.r, c: b.c, rot: b.rot * 0.006, dark: b.z < -0.42 }));
