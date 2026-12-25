import { BoxCell, BoxLook, BoxPattern, BoxShape } from '../models/product.model';

type P = [number, number];

/** The outlines, in a 100 × 100 picture around 0,0. A new shape is one more entry here. */
const curve = (a: P, b: P, c: P, d: P, n = 14): P[] =>
  Array.from({ length: n }, (_, i) => {
    const t = i / n, u = 1 - t, f = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    return [f(0), f(1)];
  });
const heart = (): P[] => {
  const half = [...curve([0, 41], [-9, 36], [-43, 14], [-43, -11]), ...curve([-43, -11], [-43, -30], [-31, -38], [-20, -38]), ...curve([-20, -38], [-10, -38], [-3, -33], [0, -26])];
  return [...half, [0, -26], ...half.slice(1).reverse().map(([x, y]): P => [-x, y])];
};
const SHAPES: Record<BoxShape, () => P[]> = {
  heart,
  round: () => Array.from({ length: 60 }, (_, i): P => [Math.cos((i / 60) * Math.PI * 2) * 41, Math.sin((i / 60) * Math.PI * 2) * 41]),
};
const lines = new Map<BoxShape, P[]>();
function outline(s: BoxShape): P[] {
  let l = lines.get(s);
  if (!l) lines.set(s, (l = (SHAPES[s] ?? heart)()));
  return l;
}
export const outlinePath = (s: BoxShape): string => 'M' + outline(s).map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'z';

function inside(o: P[], x: number, y: number): boolean {
  let r = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > y !== o[j][1] > y && x < ((o[j][0] - o[i][0]) * (y - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) r = !r;
  return r;
}
const STEP = 2;
const dots = new Map<BoxShape, P[]>();
/** The inside of a shape as an even net of points. */
function net(s: BoxShape): P[] {
  let l = dots.get(s);
  if (!l) {
    l = [];
    for (let y = -49; y < 50; y += STEP) for (let x = -49; x < 50; x += STEP) if (inside(outline(s), x, y)) l.push([x, y]);
    dots.set(s, l);
  }
  return l;
}

/** How much room one takes, next to a rose. */
export const ROOM = { ferrero: 0.46, raffaello: 0.56, chocolate: 0.46 } as const;

/** Low = roses, high = chocolates. Each pattern is only this rule, so it works in every shape. */
const RULES: Record<Exclude<BoxPattern, 'mixed'>, (x: number, y: number, s: BoxShape) => number> = {
  half: (x) => x,
  diagonal: (x, y) => x + y * 0.9,
  rows: (_, y) => y,
  middle: (x, y, s) => -depth(x, y, s),
  band: (x) => -Math.abs(x),
};
/** 0 in the middle, 1 at the edge, along the shape itself: a heart inside a heart. */
function depth(x: number, y: number, s: BoxShape): number {
  if (s === 'round') return Math.hypot(x, y) / 41;
  let lo = 0, hi = 4;
  for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (inside(outline('heart'), x * m, (y + 4) * m - 4)) lo = m; else hi = m; }
  return 1 / Math.max(0.25, lo);
}

/** Moves the places apart until each has its share of the room and nothing is left empty. */
function settle(places: P[], share: number[], room: P[], rounds: number): P[] {
  const n = places.length, total = share.reduce((a, b) => a + b, 0) || 1;
  const at = places.map((p): P => [p[0], p[1]]), want = share.map((s) => (s / total) * room.length), w = want.map((a) => (a * STEP * STEP) / Math.PI);
  for (let k = 0; k < rounds; k++) {
    const sum = at.map(() => [0, 0, 0]);
    for (const [x, y] of room) {
      let b = 0, bd = Infinity;
      for (let i = 0; i < n; i++) { const d = (x - at[i][0]) ** 2 + (y - at[i][1]) ** 2 - w[i]; if (d < bd) { bd = d; b = i; } }
      const q = sum[b]; q[0] += x; q[1] += y; q[2]++;
    }
    for (let i = 0; i < n; i++) {
      const q = sum[i];
      if (q[2]) at[i] = [q[0] / q[2], q[1] / q[2]];
      w[i] += (want[i] - q[2]) * STEP * STEP * 0.18;
    }
  }
  return at;
}
/** Far apart from each other, always the same for the same numbers. */
function spread(n: number, room: P[]): P[] {
  if (!n || !room.length) return [];
  const out: P[] = [room[Math.floor(room.length * 0.21)]], far = room.map((p) => (p[0] - out[0][0]) ** 2 + (p[1] - out[0][1]) ** 2);
  while (out.length < n) {
    let b = 0;
    for (let i = 1; i < far.length; i++) if (far[i] > far[b]) b = i;
    out.push(room[b]);
    for (let i = 0; i < far.length; i++) far[i] = Math.min(far[i], (room[i][0] - room[b][0]) ** 2 + (room[i][1] - room[b][1]) ** 2);
  }
  return out;
}

export const MAX_IN_BOX = 250;
const known = new Map<string, BoxCell[]>();

/** Where every rose and every chocolate lies, for exactly these numbers. */
export function boxCells(look: Pick<BoxLook, 'shape' | 'sweet' | 'pattern' | 'flip'>, roses: number, sweets: number): BoxCell[] {
  const r = Math.max(0, Math.min(MAX_IN_BOX, Math.round(roses))), s = Math.max(0, Math.min(MAX_IN_BOX, Math.round(sweets)));
  const key = [look.shape, look.sweet, look.pattern, look.flip ? 1 : 0, r, s].join();
  const had = known.get(key);
  if (had) return had;
  const all = net(look.shape), k = ROOM[look.sweet];
  let out: BoxCell[];
  if (look.pattern === 'mixed' && r && s) {
    const p = settle(spread(r + s, all), Array(r + s).fill(1), all, 24);
    // The rarer kind goes as far from its own as it can.
    const few = Math.min(r, s), kind = r <= s ? 0 : 1, chosen = new Set<number>();
    let next = p.reduce((b, q, i) => (Math.hypot(q[0], q[1] + 4) < Math.hypot(p[b][0], p[b][1] + 4) ? i : b), 0);
    while (chosen.size < few) {
      chosen.add(next);
      let bd = -1;
      p.forEach((q, i) => { if (chosen.has(i)) return; const d = Math.min(...[...chosen].map((c) => Math.hypot(q[0] - p[c][0], q[1] - p[c][1]))); if (d > bd) { bd = d; next = i; } });
    }
    out = resettle(look, p.map((q, i): BoxCell => [q[0], q[1], (chosen.has(i) ? kind : 1 - kind) as 0 | 1]), 40);
  } else {
    const rule = RULES[look.pattern === 'mixed' ? 'half' : look.pattern], sign = look.flip ? -1 : 1;
    const order = all.map((p): [P, number] => [p, rule(p[0], p[1], look.shape) * sign]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const cut = Math.round((order.length * r) / Math.max(0.001, r + s * k)), one = (n: number, room: P[], t: 0 | 1) => settle(spread(n, room), Array(n).fill(1), room, 46).map((p): BoxCell => [p[0], p[1], t]);
    out = [...one(r, order.slice(0, cut), 0), ...one(s, order.slice(cut), 1)];
  }
  out = out.map(([x, y, t]): BoxCell => [Math.round(x * 10) / 10, Math.round(y * 10) / 10, t]);
  if (known.size > 200) known.clear();
  known.set(key, out);
  return out;
}
/** The same places after something was changed by hand: neighbours make room. */
export function resettle(look: Pick<BoxLook, 'shape' | 'sweet'>, cells: readonly BoxCell[], rounds = 26): BoxCell[] {
  const at = settle(cells.map((c): P => [c[0], c[1]]), cells.map((c) => (c[2] ? ROOM[look.sweet] : 1)), net(look.shape), rounds);
  return at.map((p, i): BoxCell => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, cells[i][2]]);
}
/** A hand-made design with other numbers: the last ones go, new ones land in the widest places. */
export function recount(look: Pick<BoxLook, 'shape' | 'sweet'>, cells: readonly BoxCell[], roses: number, sweets: number): BoxCell[] {
  const l = [...cells];
  for (const [t, n] of [[0, roses], [1, sweets]] as [0 | 1, number][]) {
    let have = l.filter((c) => c[2] === t).length;
    for (; have > n; have--) l.splice(l.map((c) => c[2]).lastIndexOf(t), 1);
    for (; have < Math.min(MAX_IN_BOX, n); have++) {
      const like = l.filter((c) => c[2] === t), near = (p: P, set: readonly BoxCell[]) => Math.min(99, ...set.map((c) => Math.hypot(p[0] - c[0], p[1] - c[1])));
      const p = net(look.shape).reduce((b, q) => (near(q, l) - near(q, like) * 0.35 > near(b, l) - near(b, like) * 0.35 ? q : b));
      l.push([p[0], p[1], t]);
    }
  }
  return resettle(look, l);
}
/** How big a rose and a chocolate are drawn: their share of the box, a little over, so they touch. */
export function boxRadii(look: Pick<BoxLook, 'shape' | 'sweet'>, cells: readonly BoxCell[]): [number, number] {
  const k = ROOM[look.sweet], r = cells.filter((c) => !c[2]).length, one = (net(look.shape).length * STEP * STEP) / Math.max(1, r + (cells.length - r) * k);
  return [Math.min(17, Math.sqrt(one / Math.PI) * 1.05), Math.min(13, Math.sqrt((one * k) / Math.PI) * 1.02)];
}
/** The box itself beside the bigger one: more inside, a bigger box. */
export function boxScale(look: Pick<BoxLook, 'sweet'>, roses: number, sweets: number, all: readonly { r: number; s: number }[]): number {
  const k = ROOM[look.sweet], room = (r: number, s: number) => r + s * k, max = Math.max(1, ...all.map((x) => room(x.r, x.s)));
  return Math.max(0.6, Math.pow(room(roses, sweets) / max, 0.42));
}
