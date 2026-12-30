// @ts-nocheck
/*
 * The bouquet drawing next to a woman of 170 cm, from the approved bouquets page. The numbers are
 * the owner's own (SIZE: roses and width in cm with the paper) and were tuned with him over several
 * rounds: do not simplify or reformat them. Browser only; the pictures load on the first call to
 * loadDrawing(), not when the page starts.
 */
// The bouquet is built in centimetres. SIZE is the owner's own table: number of roses and how wide the bouquet is with the paper. Numbers in between lie on the line between their neighbours. A heart is taken as wide as a round one.
export let PARTS = null;
export const PAPER = {};
let loading = null;
/** Loads the rose sheet and the eight papers once; resolves when they can be drawn. */
export function loadDrawing(base = 'bouquets/') {
  if (loading) return loading;
  PARTS = new Image(); PARTS.src = `${base}parts.webp`;
  for (const c of ['red', 'pink', 'white', 'black']) for (const f of ['r', 'h']) { const m = PAPER[`${c}-${f}`] = new Image(); m.src = `${base}${c}-${f}.webp`; }
  loading = Promise.all([PARTS, ...Object.values(PAPER)].map((i) => i.decode())).then(() => true, () => { loading = null; return false; });
  return loading;
}
/** Ready to draw: the pictures are in. */
export const drawingReady = () => !!(PARTS && PARTS.naturalWidth && PAPER['white-r']?.naturalWidth);
// what a customer picks is a pair: the roses and the paper they come in
const ROW = { red: 0, wine: 0, pink: 1, cham: 2 }, WRAP = { red: 'black', wine: 'red', pink: 'pink', cham: 'white' }; export const hsh = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); };
// Any colour works, not only the ready ones: col can also be { r: ['#c2185b'], p: '#1f2d5a' }, the colours of the roses and of the paper as the shop has them. With two rose colours they are mixed, or laid as a ring around the middle when ring is set.
export const MADE = new Map, tint = (key, hex, w, h, paint) => { const k = key + hex; if (MADE.has(k)) return MADE.get(k); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); paint(g); const im = g.getImageData(0, 0, w, h), d = im.data, C = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); let any = 0; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; any = 1; const l = Math.min(1, (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 235), paper = key[0] === 'p', s = paper ? .16 + .86 * l ** 1.7 : .22 + .95 * l ** 1.5, hi = Math.max(0, l - .86) * (paper ? .35 : 1.5); for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, C[j] * s + (255 - C[j] * s) * hi); } g.putImageData(im, 0, 0); if (any) MADE.set(k, c); return c; };
const READY = { royal: { r: ['#b01a34', '#e2bd85'], p: '#d3b283' }, val: { r: ['#b3182f', '#f0b6c1'], ring: true, p: '#9c142c' } }, skin = c => READY[c] || c;
const paperOf = (col, H) => { const f = H ? 'h' : 'r'; if (typeof col === 'string') return PAPER[`${WRAP[col]}-${f}`]; const im = PAPER['white-' + f]; return tint('p' + f, col.p, im.naturalWidth, im.naturalHeight, g => g.drawImage(im, 0, 0)); };
// one colour, two mixed evenly, or a ring around the middle
const roseOf = (col, L, i) => { if (typeof col === 'string') return [PARTS, ROW[col]]; const C = col.r, hex = C.length < 2 ? C[0] : col.ring ? C[L.P[i][2] ? 0 : 1] : C[mixed(L, C.length)[i]]; return [tint('r', hex, 768, 128, g => g.drawImage(PARTS, 0, 256, 768, 128, 0, 0, 768, 128)), 0]; };
// two colours alternate along every ring and shift by one from ring to ring, so no colour ends up on one side
const mixed = (L, n) => { L.mix ||= {}; if (L.mix[n]) return L.mix[n]; const at = {}; return L.mix[n] = L.P.map(([, , r]) => ((at[r] = (at[r] ?? -1) + 1) + r) % n); };
export const SIZE = [[7, 25], [11, 30], [15, 35], [21, 40], [25, 45], [35, 50], [51, 65], [101, 100]], TOTAL = n => { if (n <= 7) return 25 * Math.sqrt(n / 7); if (n >= 101) return 100 * Math.sqrt(n / 101); const i = SIZE.findIndex(s => s[0] >= n), [a, p] = SIZE[i - 1], [c, q] = SIZE[i]; return p + (q - p) * (n - a) / (c - a); }, EDGE = n => 8 * (n / 101) ** .42, ACROSS = n => TOTAL(n) - EDGE(n) * 2, LAY = new Map;
// Both shapes are laid the way a florist does it: the outer edge first, full and even, then ring after ring inwards. Roses may cover each other, the outline may not break.
const CURVE = { round: t => [Math.sin(t), Math.cos(t)], heart: t => { const u = t + Math.PI; const s = Math.sin(u); return [Math.sign(s) * Math.abs(s) ** 2.45, -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16 - .02]; } }, PATHS = {};
// the outline as points at even distances, starting from the bottom (for a heart, from its tip)
export function path(sh) { if (PATHS[sh]) return PATHS[sh]; const M = 1440, P = [], D = [0]; for (let i = 0; i <= M; i++) P.push(CURVE[sh](i / M * Math.PI * 2)); for (let i = 1; i <= M; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return PATHS[sh] = { at(u) { u = (u % 1 + 1) % 1 * D[M]; let a = 0, b = M; while (b - a > 1) { const c = (a + b) >> 1; D[c] <= u ? a = c : b = c; } const f = (u - D[a]) / (D[b] - D[a] || 1); return [P[a][0] + (P[b][0] - P[a][0]) * f, P[a][1] + (P[b][1] - P[a][1]) * f]; }, len: D[M] }; }
function plan(n, sh) {
  const H = sh === 'heart', { len } = path(sh), gap = H ? (n < 45 ? .8 : .88) : .92, step = H ? .84 : .88, make = A => { const R = []; for (let a = A; ; a -= step) { if (a < .34) { if (a > -.12 || !R.length) R.push([1, 0]); break; } R.push([Math.max(2, Math.round(len * a / gap)), a]); } return R; }, sum = R => R.reduce((q, r) => q + r[0], 0); let A = .3, R; do { R = make(A += .01); } while (sum(R) < n);
  let over = sum(R) - n; for (let g = 0; over > 0 && g < 400; g++) { let k = -1, m = -1; for (let i = R.length - 1; i > 0; i--) { const s = R[i][0] / (len * R[i][1] / gap || 1) + i * .015; if (R[i][0] > 1 && s > m) m = s, k = i; } if (k < 0) { if (R.length > 1 && R.at(-1)[0] <= over) { over -= R.pop()[0]; continue; } R[0][0] -= over; break; } R[k][0]--; over--; } return { R, A };
}
export function layout(n, shape) {
  const key = n + shape; if (LAY.has(key)) return LAY.get(key); const { R, A } = plan(n, shape), H = shape === 'heart', p = path(shape), rose = ACROSS(n) / (1.055 * Math.sqrt(n)) * (H ? .95 : 1), q = (ACROSS(n) / 2 - rose * .52) / A, P = []; R.forEach(([c, a], i) => { for (let j = 0; j < c; j++) { let [x, y] = p.at((j + (i % 2 && !H ? .5 : 0)) / c + (H || !i ? 0 : i * .03)); if (H && !i && n < 30 && y < 0 && Math.abs(x) < .32) y += .26 * (1 - Math.abs(x) / .32); const w = !H && i && n > 20 ? .5 : 0; P.push([x * a * q + (hsh(P.length) - .5) * w, y * a * q + (hsh(P.length + 50) - .5) * w, i]); } });
  const edge = [...Array(120)].map((_, i) => p.at(i / 120)).map(([x, y]) => [Math.atan2(y, x), Math.hypot(x, y) * A * q]).sort((a, b) => a[0] - b[0]), reach = a => { let k = edge.findIndex(e => e[0] >= a); if (k < 0) k = 0; const m = edge[(k + 119) % 120], o = edge[k], f = ((a - m[0] + 6.2832) % 6.2832) / (((o[0] - m[0] + 6.2832) % 6.2832) || 1); return m[1] + (o[1] - m[1]) * f; };
  // all move at the same moment, so a heart stays the same on its left and right side
  for (let t = 0; t < 90; t++) { const to = P.map(v => { if (!v[2]) return v; let fx = 0, fy = 0; for (const o of P) { if (o === v) continue; const dx = v[0] - o[0], dy = v[1] - o[1], d = Math.hypot(dx, dy) || .01, f = rose * 1.28 - d; if (f > 0) { fx += dx / d * f; fy += dy / d * f; } } const c = (H ? .16 : .2) * (1 - t / 110); let x = v[0] + fx * c, y = v[1] + fy * c; const m = reach(Math.atan2(y, x)) - rose * (H ? .8 : .66), h = Math.hypot(x, y); if (h > m && m > 0) { x *= m / h; y *= m / h; } return [x, y, v[2]]; }); to.forEach((v, i) => { P[i][0] = v[0]; P[i][1] = v[1]; }); }
  const xs = P.map(v => v[0]), ys = P.map(v => v[1]), x0 = Math.min(...xs) - rose * .52, x1 = Math.max(...xs) + rose * .52, y0 = Math.min(...ys) - rose * .52, y1 = Math.max(...ys) + rose * .52, cy = (y0 + y1) / 2; for (const v of P) v[1] -= cy; const L = { P, rose, A, q, cy, w: x1 - x0, h: y1 - y0, m: EDGE(n) * 2, paper: Math.max(x1 - x0, y1 - y0) + EDGE(n) * 2 }; LAY.set(key, L); return L;
}
export const widthOf = (n, shape) => Math.round(TOTAL(n) / 5) * 5;
// draws a bouquet with its middle on x, y. s = pixels in one centimetre, k = 0..1 how much of it has bloomed
export function drawBouquet(g, x, y, s, n, shape = 'round', col = 'red', k = 1, gyps = false) {
  col = skin(col); const L = layout(n, shape), H = shape === 'heart', W = (L.w + L.m) * s, T = (L.h + L.m) * s, p = path(shape), im = paperOf(col, H); g.save(); g.translate(x, y); g.save(); g.shadowColor = 'rgba(60,10,24,.38)'; g.shadowBlur = W * .07; g.shadowOffsetY = W * .035; g.drawImage(col.e ? paperOf({ p: col.e }, H) : im, -W / 2, -T / 2, W, T); g.restore(); if (col.e) { const q = 1 - .042; g.drawImage(im, -W / 2 * q, -T / 2 * q, W * q, T * q); }
  const put = ([img, row], i, px, py, a, z) => { g.save(); g.translate(px * s, py * s); g.rotate(a); g.drawImage(img, i * 128, row * 128, 128, 128, -z / 2, -z / 2, z, z); g.restore(); };
  // white flowers are an extra: only when they are asked for
  if (gyps) { const m = Math.max(18, Math.round(p.len * L.A * L.q / 3.3)), e = 1 + (L.rose * .5 + 2.600) / (L.A * L.q); for (let i = 0; i < m; i++) { const [a, b] = p.at((i + .5) / m); put([PARTS, 3], [0, 1, 3][Math.floor(hsh(i + 5) * 3)], a * e * L.A * L.q, b * e * L.A * L.q - L.cy, hsh(i) * 6.28, Math.min(8.500, L.m * .72 + 1.500) * s); } }
  const N = L.P.length, grow = j => { const u = Math.max(0, Math.min(1, k * 1.6 - (N - j) / N * .6)); return u >= 1 ? 1 : u * (2.2 - 1.2 * u); };
  // an edge in another colour: the middle is filled right up to the edge, and the edge lies on top of it, whole and even
  if (col.ring) {
    let E = L.P.filter(v => !v[2]).length; if (H && E % 2) E--; const M = N - E, z0 = L.rose * 1.4 * s, a = L.A * L.q, IN = L.rose * .5, C = [col.r[0], col.r[1]].map(h => [tint('r', h, 768, 128, g => g.drawImage(PARTS, 0, 256, 768, 128, 0, 0, 768, 128)), 0]), inner = t => { const q = p.at(t); return [q[0] * (a - IN), q[1] * (a - IN) - L.cy]; };
    if (k > .4) { g.save(); g.globalAlpha = Math.min(1, (k - .4) * 3); g.beginPath(); for (let i = 0; i < 90; i++) { const [x, y] = inner(i / 90); i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s); } g.closePath(); g.fillStyle = col.r[0]; g.fill(); g.clip(); const d = L.rose * (M < 8 ? .86 : .82), R = Math.ceil(a / d) + 1; for (let r = -R; r <= R; r++) for (let c = -R; c <= R; c++) put(C[0], Math.floor(hsh(r * 7 + c * 13 + 300) * 6), (c + (r & 1 ? .5 : 0)) * d, r * d * .87, hsh(r * 5 + c * 11 + 90) * 6.28, z0 * .96); g.restore(); }
    for (let e = 0; e < E; e++) { const [x, y] = p.at(e / E), z = z0 * (H && N < 20 ? .96 : 1.04) * grow(e); if (z > .5) put(C[1], Math.floor(hsh(e + 3) * 6), x * a, y * a - L.cy, hsh(e + 20) * 6.28, z); }
    g.restore(); return;
  }
  // first a layer that closes every gap, then the roses themselves, from the edge to the middle
  if (k > .55) { g.globalAlpha = Math.min(1, (k - .55) * 3); L.P.forEach(([a, b, r], i) => { const f = r ? .93 : N < 9 ? .8 : 1 - L.rose * .5 / (L.A * L.q); put(roseOf(col, L, i), (i * 5 + 2) % 6, a * f, (b + L.cy) * f - L.cy, hsh(i + 70) * 6.28, L.rose * (r ? 1.55 : 1.4) * s); }); g.globalAlpha = 1; }
  L.P.forEach(([a, b, r], j) => { const z = L.rose * 1.4 * s * grow(j) * (N < 60 ? r ? col.ring ? 1 : H ? 1.06 : 1.13 : col.ring ? 1.02 : .97 : 1); if (z > .5) put(roseOf(col, L, j), r ? Math.floor(hsh(j + 3) * 6) : [1, 5, 1, 3][Math.floor(hsh(j + 3) * 4)], a, b, hsh(j + 20) * 6.28, z); }); g.restore();
}
// a woman of 170 cm; her arms go behind the bouquet she is holding. 0,0 is the floor between her feet
let HER_ = null;
export const her = () => HER_ ||= new Path2D('M0-170C7.500-170 11.500-165 11.500-158.500 11.500-152 12.500-144 15-139 11-137.500 7.500-138.500 5.500-140V-135.500C13-134 19-131 21-124L26-103C27-99 25-96 22-95L6-91 7-86C10-76 15-58 17-41 12-38.500 8-38 5.500-38L5-4C5 .5-.5 .5-.5-4V-38-4C-.5 .5-6 .5-6-4L-6-38C-9-38-13-38.500-17-41-15-58-10-76-7-86L-6-91-22-95C-25-96-27-99-26-103L-21-124C-19-131-13-134-5.500-135.500V-140C-7.500-138.500-11-137.500-15-139-12.500-144-11.500-152-11.500-158.500-11.500-165-7.500-170 0-170Z');
export function drawScene(cv, n, shape, col, o = {}) {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w || !drawingReady()) return false; if (cv.width !== Math.round(w * d)) cv.width = Math.round(w * d); if (cv.height !== Math.round(h * d)) cv.height = Math.round(h * d); const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
  const s = (h - (o.top ?? 8) - (o.foot ?? 6)) / 171, x = w / 2, fy = h - (o.foot ?? 6); g.save(); g.translate(x, fy); g.scale(s, s); g.fillStyle = 'rgba(107,14,36,.10)'; g.beginPath(); g.ellipse(0, .5, 24, 3, 0, 0, 7); g.fill(); g.fillStyle = o.her || '#d9b5b0'; g.fill(her()); g.restore(); const L = layout(o.size || n, shape), cy = fy - (n > 60 ? 88 : 104 - Math.max(0, L.paper - 60) * .35) * s; drawBouquet(g, x, cy, s, n, shape, col, o.k ?? 1, o.gyps);
  if (o.ruler) { const D = widthOf(n, shape), r = (L.w + L.m) / 2 * s, yy = Math.min(fy - 3, cy + (L.h + L.m) / 2 * s + 13); g.strokeStyle = g.fillStyle = '#8e1330'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - r, yy); g.lineTo(x + r, yy); g.moveTo(x - r, yy - 5); g.lineTo(x - r, yy + 5); g.moveTo(x + r, yy - 5); g.lineTo(x + r, yy + 5); g.stroke(); const t = o.cm ? o.cm(D) : `околу ${D} см`; g.font = `600 14px ${o.font || 'Onest,sans-serif'}`; const tw = g.measureText(t).width + 16; g.fillStyle = '#fffdf9'; g.beginPath(); g.roundRect(x - tw / 2, yy - 12, tw, 24, 12); g.fill(); g.fillStyle = '#8e1330'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, yy + .5); }
  return true;
}
