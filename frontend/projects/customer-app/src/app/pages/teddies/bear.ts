// @ts-nocheck
// The Dekora bear. One character, drawn from simple shapes and moved by a small skeleton.
// drawBear(parts, pose) puts him in a pose. bearScene() is the gift-wrapping story, bearHolder() is the bear who holds the flowers.
const BC = { fur: '#c9986b', shade: '#b17d50', light: '#f1dfc9', ink: '#2b1e21', bow: '#8e1330', deep: '#6b0e24', cheek: '#d9777f' };
const HEART = 'M0 9C-7 3.500-11 0-11-4.500-11-8-8.500-10.500-5.500-10.500-3-10.500-1-9 0-7 1-9 3-10.500 5.500-10.500 8.500-10.500 11-8 11-4.500 11 0 7 3.500 0 9Z';
let bearId = 0;

function bearParts(g) {
  const id = 'b' + ++bearId, c = BC, body = 'M0-108C24-108 33-88 38-65 43-38 29-25 0-25S-43-38-38-65C-33-88-24-108 0-108Z';
  const limb = n => `<g data-p="${n}"><path data-p="${n}o" fill="${c.shade}"/><path data-p="${n}i" fill="${c.fur}"/>`;
  const leg = n => limb(n) + `<g data-p="${n}f"><path d="M-12-11C-13-19-6-22 2-21 13-20 20-13 20-7 20-2 17 0 12 0H-8C-12 0-13-4-12-11Z" fill="${c.fur}" stroke="${c.shade}" stroke-width="1.8"/><ellipse data-p="${n}s" cx="4" cy="-8" rx="9" ry="6" fill="${c.light}"/></g></g>`;
  const pad = n => `<g data-p="${n}p" fill="${c.light}"><ellipse cy="2" rx="5.600" ry="4.800"/><circle cx="-5.800" cy="-4.200" r="2.100"/><circle cy="-6.300" r="2.300"/><circle cx="5.800" cy="-4.200" r="2.100"/></g></g>`;
  g.innerHTML = `<g data-p="legs">${leg('lr')}${leg('ll')}</g>
<g data-p="torso"><g data-p="back"></g><clipPath id="${id}"><path d="${body}"/></clipPath><path d="${body}" fill="${c.fur}"/><g clip-path="url(#${id})"><ellipse data-p="belly" cy="-56" rx="21.500" ry="25" fill="${c.light}"/><ellipse cy="-103" rx="44" ry="15" fill="${c.shade}"/></g>
<g data-p="head"><g transform="translate(0 -8) scale(.83)"><g data-p="ears"><circle cx="-47" cy="-201" r="21" fill="${c.fur}"/><circle cx="47" cy="-201" r="21" fill="${c.fur}"/><circle cx="-47" cy="-200" r="11.500" fill="${c.light}"/><circle cx="47" cy="-200" r="11.500" fill="${c.light}"/></g>
<path d="M0-212C40-212 65-191 65-158 65-125 37-109 0-109S-65-125-65-158C-65-191-40-212 0-212Z" fill="${c.fur}"/>
<g data-p="cheek" fill="${c.cheek}" opacity=".5"><ellipse cx="-44" cy="-139" rx="9" ry="6"/><ellipse cx="44" cy="-139" rx="9" ry="6"/></g>
<g data-p="muz"><ellipse cy="-136" rx="26" ry="19.500" fill="${c.light}"/><path d="M-9.500-147.500C-6-151 6-151 9.500-147.500 11-143 4-137.500 0-137.500S-11-143-9.500-147.500Z" fill="${c.ink}"/><path data-p="m1" d="M0-138v4M-10-131.500C-8-126.500-2-126.500 0-133 2-126.500 8-126.500 10-131.500" fill="none" stroke="${c.ink}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/><g data-p="m2"><path d="M-9-133H9C9-124 5-120.500 0-120.500S-9-124-9-133Z" fill="${c.ink}"/><path d="M-5-124.500C-3-127.500 3-127.500 5-124.500 3-121.500-3-121.500-5-124.500Z" fill="${c.cheek}"/></g></g>
<g data-p="eyes"><g data-p="open"><circle cx="-28" cy="-156" r="6" fill="${c.ink}"/><circle cx="28" cy="-156" r="6" fill="${c.ink}"/><circle cx="-26" cy="-158.300" r="2" fill="#fff"/><circle cx="30" cy="-158.300" r="2" fill="#fff"/></g><path data-p="happy" d="M-35-153.500q7-8.500 14 0M21-153.500q7-8.500 14 0" fill="none" stroke="${c.ink}" stroke-width="3.600" stroke-linecap="round"/></g></g></g>
${limb('ar')}${pad('ar')}${limb('al')}${pad('al')}<g data-p="tie"><g transform="translate(0 -8) scale(.83)"><path d="M0-106C-9-119-30-124-34-113-37-105-36-94-31-90-24-85-9-95 0-106ZM0-106C9-119 30-124 34-113 37-105 36-94 31-90 24-85 9-95 0-106Z" fill="${c.bow}"/><path d="M-9-106C-17-110-24-111-28-109M-9-104C-16-100-22-97-27-97M9-106C17-110 24-111 28-109M9-104C16-100 22-97 27-97" fill="none" stroke="${c.deep}" stroke-width="2" stroke-linecap="round"/><rect x="-8" y="-114" width="16" height="17" rx="6.500" fill="${c.deep}"/></g></g><g data-p="held"></g><g data-p="grip" fill="${c.fur}" stroke="${c.shade}" stroke-width="1.8"><circle r="9.700"/><circle r="9.700"/></g></g>`;
  const P = {};
  for (const e of g.querySelectorAll('[data-p]')) P[e.dataset.p] = e;
  return P;
}

const at = (e, s) => e.setAttribute('transform', s);
// Two bones of length L from a to b. The joint bends to the side given by s (-1..1). A limb can never stretch or come off.
// The limb is a row of overlapping circles along the bone: wide (w0) at the body, narrower (w1) at the paw.
// The outline starts at nothing where the limb leaves the body, so it reads as one shape with him.
function limbPath(ax, ay, bx, by, L, s, w0, w1) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01, o = '', f = '';
  const m = Math.min(d, 2 * L - .4); dx *= m / d; dy *= m / d;
  const h = Math.sqrt(Math.max(0, L * L - m * m / 4)) * s * 1.3, cx = ax + dx / 2 - dy / m * h, cy = ay + dy / 2 + dx / m * h, ex = ax + dx, ey = ay + dy, N = 22;
  const dot = (x, y, r) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
  for (let i = 0; i <= N; i++) { const u = i / N, q = 1 - u, x = q * q * ax + 2 * q * u * cx + u * u * ex, y = q * q * ay + 2 * q * u * cy + u * u * ey, w = w0 + (w1 - w0) * Math.min(1, u * 1.3), k = Math.min(1, Math.max(0, (u - .22) / .3)); f += dot(x, y, w); if (k > 0) o += dot(x, y, w + 1.800 * k * k * (3 - 2 * k)); }
  return { f, o, x: ex, y: ey };
}

// o: turn 0..1 (front..walking right), hx/hy hips, lean, squash, look x/y, tilt, blink, happy, laugh, feet and hands
function drawBear(P, o) {
  const T = o.turn || 0, r = (o.lean || 0) * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), hx = o.hx || 0, hy = (o.hy || 0) - 9;
  const hip = (x) => [hx + x * co, -34 + hy + x * si], set = (n, p) => { P[n + 'o'].setAttribute('d', p.o); P[n + 'i'].setAttribute('d', p.f); };
  for (const [n, sx, f] of [['ll', -1, o.fl], ['lr', 1, o.fr]]) {
    const [x, y] = hip(sx * 17 * (1 - .45 * T)), knee = f.k ?? (sx < 0 ? 1 - 2 * T : -1), a = f.r || 0, ra = a * Math.PI / 180;
    set(n, limbPath(x, y, f.x + 9 * Math.sin(ra) - 1, f.y - 11 * Math.cos(ra), 17.5, knee * .8, 12, 8.6));
    at(P[n + 'f'], `translate(${f.x} ${f.y}) rotate(${a}) scale(${((f.m ?? (sx < 0 ? -1 + 2 * T : 1)) || .01) * .88} .92)`);
    P[n + 's'].setAttribute('opacity', Math.max(0, 1 - 1.6 * T));
  }
  const far = 'rgb(' + [201, 152, 107].map((v, i) => Math.round(v - [17, 18, 18][i] * T)) + ')'; P.lri.setAttribute('fill', far); P.lrf.firstElementChild.setAttribute('fill', far);
  const sq = o.squash || 0;
  at(P.torso, `translate(${hx} ${hy}) rotate(${o.lean || 0} 0 -34) translate(0 -25) scale(${1 + sq * .7} ${1 - sq}) translate(0 25)`);
  P.belly.setAttribute('cx', 9 * T);
  at(P.tie, `translate(${5 * T} 0) rotate(${o.tie || 0} 0 -96)`);
  for (const [n, sx, h] of [['al', -1, o.hl], ['ar', 1, o.hr]]) {
    const p = limbPath(sx * (27.500 - 8 * Math.max(0, 1 - Math.abs(h.x) / 30)), -86 + 3 * Math.max(0, 1 - Math.abs(h.x) / 30), h.x, h.y, 24.5, h.s ?? sx * -1, 10.800, 9.200);
    set(n, p); at(P.grip.children[sx < 0 ? 0 : 1], `translate(${p.x} ${p.y})`); at(P[n + 'p'], `translate(${p.x} ${p.y}) rotate(${h.r || 0}) scale(${h.pad || 0})`);
  }
  const G = o.grip || [0, 0]; P.grip.children[0].setAttribute('opacity', +G[0]); P.grip.children[1].setAttribute('opacity', +G[1]);
  const lx = o.lx || 0, ly = o.ly || 0, b = Math.max(.1, 1 - (o.blink || 0)), hp = o.happy > .5;
  at(P.head, `translate(${3 * T} 0) rotate(${o.tilt || 0} 0 -100)`);
  at(P.ears, `translate(${-lx * 5} ${-ly * 3})`); at(P.muz, `translate(${lx * 14} ${ly * 8})`); at(P.cheek, `translate(${lx * 9} ${ly * 6})`);
  at(P.eyes, hp ? `translate(${lx * 9} ${ly * 6})` : `translate(${lx * 9} ${ly * 6 - 156 * (1 - b)}) scale(1 ${b})`);
  P.open.setAttribute('opacity', hp ? 0 : 1); P.happy.setAttribute('opacity', hp ? 1 : 0);
  P.m1.setAttribute('opacity', o.laugh > .5 ? 0 : 1); P.m2.setAttribute('opacity', o.laugh > .5 ? 1 : 0);
}

const NS = 'http://www.w3.org/2000/svg';
const STAND = { fl: { x: -16, y: 0 }, fr: { x: 16, y: 0 }, hl: { x: -45, y: -50, s: .4 }, hr: { x: 45, y: -50, s: -.4 } };
function bearStill() { const g = document.createElementNS(NS, 'g'); drawBear(bearParts(g), STAND); for (const e of g.querySelectorAll('[data-p]')) e.removeAttribute('data-p'); return g.innerHTML; }

// ---- the gifts, drawn like him. Each stands on 0,0 and is about 84 high ----
const rose = (x, y, k, a = '#b81f3c', b = '#d8405a', d = '#7d0f28') => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="10" fill="${a}"/><path d="M-9.500-2C-9-9-2-11 3-9.500-2-7-4-3-3 1-6 1.500-8.500 .5-9.500-2ZM9.500-1C10 5 5 10-1 9.900 4 8 6 4 4.500 0 6.500-1.500 8.300-1.700 9.500-1Z" fill="${b}"/><path d="M-4.500 1.500C-4-4 4-5 4.500 0 4.800 4-1 5-1.500 1.500-1.700-.5 1.500-1 1.500 .8" fill="none" stroke="${d}" stroke-width="1.700" stroke-linecap="round"/></g>`;
const leaf = (x, y, a, k = 1) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0 0C-6-5-6-13 0-19 6-13 6-5 0 0Z" fill="#7f9a6b"/>`;
const knot = (y, c, d) => `<g transform="translate(0 ${y})"><path d="M-2 2L-9 16-4 15 1 3ZM2 2L9 16 4 15-1 3Z" fill="${d}"/><path d="M0 0C-6-7-15-7-15 0S-6 7 0 0ZM0 0C6-7 15-7 15 0S6 7 0 0Z" fill="${c}"/><circle r="3.400" fill="${d}"/></g>`;
const tint = { w: ['#fbf4ea', '#dccab4', '#ffffff'], c: ['#f0e0c8', '#d2b993', '#fff8ec'], b: ['#a8754a', '#875a34', '#dcb58c'], l: ['#d0ab84', '#b08a62', '#f3e2cd'], r: ['#c0223c', '#8f132a', '#f6d5d3'], p: ['#f1b3bf', '#d68e9d', '#fde8ec'], s: ['#7fbbdc', '#5897ba', '#dff0fa'] };
const GIFT = {
  rose: `<path d="M-27-62L-15-82-3-72 12-84 28-62 3-3H-3Z" fill="#e6d5c8"/>${leaf(-7, -56, -38)}${leaf(8, -56, 40)}<g fill="#fffdf9"><circle cx="-16" cy="-64" r="2.600"/><circle cx="-12" cy="-72" r="2.200"/><circle cx="17" cy="-65" r="2.600"/><circle cx="13" cy="-73" r="2.200"/></g>${rose(0, -62, 1.45)}<path d="M-27-62L4-34 3-1H-4Z" fill="#fbf3ea"/><path d="M28-62L-5-32-3-1H4Z" fill="#f3e6da"/>${knot(-25, '#8e1330', '#6b0e24')}`,
  heart: `<path d="M-34-60L-26-82-12-76 0-87 13-76 27-82 35-60 5-3H-5Z" fill="#c9a3b1"/>${[[-14, -70], [14, -70], [-23, -60], [23, -60], [0, -64], [-12, -55], [12, -55], [-18, -47], [18, -47], [0, -50], [-9, -40], [9, -40], [0, -31]].map(([x, y], i) => i % 3 === 1 || i === 4 || i === 9 ? rose(x, y, .72, '#fdf3f2', '#ffffff', '#dcbfc4') : rose(x, y, .72, '#ecb4c0', '#f7d2da', '#c98796')).join('')}<path d="M-34-60L2-24 4-1H-4Z" fill="#ddbdc8"/><path d="M35-60L-2-23-4-1H4Z" fill="#d3aebb"/>${knot(-17, '#b0708a', '#8d5069')}`,
  dome: `<ellipse cy="-3" rx="27" ry="6" fill="#c97f95"/><path d="M-27-24V-4C-27 2 27 2 27-4V-24Z" fill="#e29db0"/><ellipse cy="-24" rx="27" ry="6.500" fill="#f2c3ce"/><path d="M0-26V-44" stroke="#7f9a6b" stroke-width="2.600"/>${leaf(0, -30, -52, .8)}${leaf(0, -30, 52, .8)}${rose(0, -50, 1.35, '#e27f98', '#f3a9ba', '#b9506c')}<path d="M-23-25V-58C-23-90 23-90 23-58V-25C16-20-16-20-23-25Z" fill="#fff" opacity=".28"/><path d="M-23-25V-58C-23-90 23-90 23-58V-25" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/><path d="M-16-38V-58C-16-66-13-72-8-75" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/><circle cy="-83.500" r="3" fill="#f2c3ce"/>${knot(-14, '#8e1330', '#6b0e24')}`,
  teddy: k => { const [f, d, l] = tint[k] || tint.b; return `<g transform="scale(.43)">${bearStill().replaceAll('rgb(201,152,107)', f).replaceAll(BC.fur, f).replaceAll(BC.shade, d).replaceAll(BC.light, l).replaceAll(BC.bow, k === 'r' ? '#fbeceb' : BC.bow).replaceAll(BC.deep, k === 'r' ? '#e9b9bb' : BC.deep)}</g>`; },
  card: `<g transform="translate(0 -4)"><rect x="-36" y="-54" width="72" height="54" rx="6" fill="#fffdf9"/><path d="M-36-48C-36-52-34-54-30-54H30C34-54 36-52 36-48L4-25C2-23-2-23-4-25Z" fill="#f6e6e1"/><path d="${HEART}" transform="translate(0 -25) scale(1.050)" fill="${BC.bow}"/></g>`
};

// ---- time helpers ----
const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const EZ = { l: x => x, io: x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, o: x => 1 - (1 - x) ** 3, i: x => x ** 3, s: x => x * x * (3 - 2 * x), b: x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2 };
const kf = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, p] = k[i - 1], [b, q, e] = k[i]; return p + (q - p) * EZ[e || 's']((t - a) / (b - a)); } return k.at(-1)[1]; };
const ring = (t, a, f, d, k) => t < a ? 0 : k * Math.exp(-(t - a) * d) * Math.sin((t - a) * f);
const mix = (a, b, u) => a + (b - a) * u, rnd = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); };
const blinkAt = (t, l) => c01(1.15 - l.reduce((m, b) => Math.min(m, Math.abs(t - b) / .08), 9));

// ---- the bear who should not come with empty paws ----
function bearHolder(svg) {
  svg.innerHTML = `<ellipse cy="1" rx="44" ry="6" fill="${BC.deep}" opacity=".14"/><g data-g></g>`;
  const P = bearParts(svg.querySelector('[data-g]')), H = P.held; let has = 0, u = 0, v = 0, last = 0, hop = -9, items = [];
  return {
    set(list) {
      const now = performance.now() / 1000; if (list.length > items.length) hop = now; items = list; has = list.length ? 1 : 0;
      const n = list.length; H.innerHTML = list.map((k, i) => { const c = i - (n - 1) / 2; return [Math.abs(c), `<g transform="translate(${c * 25} ${-26 + Math.abs(c) * 3}) rotate(${c * 13}) scale(${n > 1 ? .86 : 1})"><g${i === n - 1 ? ' class="pop"' : ''}>${GIFT[k]}</g></g>`]; }).sort((a, b) => b[0] - a[0]).map(q => q[1]).join('');
    },
    draw(ms) {
      const t = ms / 1000, dt = Math.min(.05, t - last); last = t; v += ((has - u) * 170 - v * 17) * dt; u += v * dt; // a spring between the two poses
      const j = c01((t - hop) / .5), jy = j < 1 ? -11 * Math.sin(Math.PI * j) : 0, br = Math.sin(t * 2.2), sg = (1 - c01(u)) * Math.sin(t * 1.6) * 2;
      const up = { fl: { x: -16, y: jy * .8 }, fr: { x: 16, y: jy * .8 }, hy: jy, squash: .01 * br + ring(t, hop + .5, 20, 9, .05), tilt: mix(-7 + sg, 4 * Math.sin(t * 1.1), c01(u)), lx: mix(.05, .1 * Math.sin(t * .8), u), ly: mix(.75, .1, u), happy: c01(u) > .5 && t - hop < 1.6 ? 1 : 0, laugh: u > .5 && t - hop < 1.6 ? 1 : 0, blink: blinkAt(t % 3.1, [1.4]), grip: [u > .8, u > .8],
        hl: { x: mix(-59, -13 - 7 * items.length, u), y: mix(-62 + sg, -41, u), s: mix(.9, 1, u), pad: .9 * (1 - c01(u)), r: -40 }, hr: { x: mix(59, 13 + 7 * items.length, u), y: mix(-62 - sg, -41, u), s: mix(-.9, -1, u), pad: .9 * (1 - c01(u)), r: 40 } };
      drawBear(P, up);
    }
  };
}

// ---- the wrapping story. Everything is a function of t, so nothing can fall out of step ----
function bearScene(svg, { items, note, tag }) {
  const FL = 346, K = .82, BW = 85, n = items.length + (note ? 1 : 0), tI = .45, tL = tI + n * .34 + .5, pk = tL + 1.3, wk = pk + 2.1, ar = wk + 1.7, bk = ar + .15, pl = bk + .62, ts = pl + 1.55, ld = ts + .62, hj = ld + .12, wv = hj + .55, ln = wv + 1.6, set = ln + .75;
  svg.innerHTML = `<defs><clipPath id="iu"><rect x="-300" y="-700" width="600" height="693"/></clipPath><clipPath id="bf"><path d="M-85-66H85V-9a9 9 0 0 1-9 9H-76a9 9 0 0 1-9-9Z"/></clipPath><pattern id="hp" width="38" height="34" patternUnits="userSpaceOnUse"><path d="${HEART}" transform="translate(10 10) scale(.46)" fill="#fff"/><path d="${HEART}" transform="translate(29 27) scale(.46)" fill="#fff"/></pattern></defs>
<ellipse data-p="bsh" rx="96" ry="7" fill="${BC.deep}" opacity=".14"/><g data-p="box"><path d="M-82-66H82V-7H-82Z" fill="#560a1c"/><g clip-path="url(#iu)"><path data-p="tis" d="M-80-60L-65-88-44-76-24-98-4-78 14-94 34-76 54-92 68-76 80-60V-34H-80Z" fill="#fffdf9"/>${items.concat(note ? [GIFT.card] : []).map(g => `<g data-i>${g}</g>`).join('')}</g>
<g clip-path="url(#bf)"><rect x="-85" y="-66" width="170" height="66" fill="${BC.bow}"/><rect x="-85" y="-66" width="170" height="66" fill="url(#hp)" opacity=".1"/><rect data-p="lsh" x="-85" y="-66" width="170" height="7" fill="${BC.deep}" opacity=".6"/><rect data-p="r1" x="-12" y="-66" width="24" height="66" fill="#efb9bd"/></g></g>
<g data-p="lid"><rect x="-91" y="-85" width="182" height="23" rx="7" fill="#a51a3a"/><rect data-p="r2" x="-12" y="-85" width="24" height="23" fill="#f3c6c9"/></g>
<g data-p="bow"><g transform="scale(.82)"><path d="M-4 0C-22 4-52 1-56-20-59-39-40-47-26-38-13-30-6-14-4 0ZM4 0C22 4 52 1 56-20 59-39 40-47 26-38 13-30 6-14 4 0Z" fill="#efb9bd"/><path d="M-6-3C-18-5-34-10-36-20-37-28-28-31-21-26-13-20-9-12-6-3ZM6-3C18-5 34-10 36-20 37-28 28-31 21-26 13-20 9-12 6-3Z" fill="#dc979e"/><rect x="-10" y="-13" width="20" height="19" rx="7" fill="#f7d6d7"/></g></g>
<ellipse data-p="sh" cy="${FL + 2}" ry="5.500" fill="${BC.deep}"/><g data-p="slot"></g><g data-p="bear"></g><g data-p="top"><g data-p="tag"><rect data-p="tb" x="-9" y="-17" height="34" rx="8" fill="#fffdf9"/><circle r="3.200" fill="#d3aeab"/>${tag ? `<text data-p="tt" x="10" y="7" font-family="Pangolin,sans-serif" font-size="21" fill="${BC.bow}"></text>` : `<path d="${HEART}" transform="translate(23 1) scale(.9)" fill="${BC.bow}"/>`}</g></g><g data-p="hearts">${Array.from({ length: 21 }, () => `<path d="${HEART}"/>`).join('')}</g>`;
  const P = {}; for (const e of svg.querySelectorAll('[data-p]')) P[e.dataset.p] = e;
  const B = bearParts(P.bear), IT = [...svg.querySelectorAll('[data-i]')], HS = [...P.hearts.children]; let tw = 46;
  if (tag) { const T = P.tt, len = () => T.getComputedTextLength?.() || tag.length * 10; T.textContent = tag; let L = len(); if (L > 82) { T.setAttribute('font-size', Math.max(14, 21 * 82 / L)); L = len(); if (L > 86) { T.setAttribute('textLength', 86); T.setAttribute('lengthAdjust', 'spacingAndGlyphs'); L = 86; } } tw = L + 33; }
  P.tb.setAttribute('width', tw);
  const show = (e, v) => e.setAttribute('visibility', v ? 'visible' : 'hidden'), S = 29, PU = 85 + 9 + Math.max(34, tw / 2 * K), CY = S / .56 * K, X1 = 214 - PU;

  function render(t, x0 = -60) {
    // where the bear is. His feet follow the ground he covers, so they never slide.
    const x1 = x0 + 66, rx = kf(t, [[pk, x0], [pk + .45, x1, 'o'], [wk, x1], [ar, X1, 's'], [ln, X1], [set, X1 + 13]]), ph = (rx - X1) / CY + 40, go = t > wk && t < ar, st = c01((t - wk) / .22) * (1 - c01((t - ar) / .28));
    // the box: comes up, takes each gift, and later the bear pushes it along
    const by = kf(t, [[0, 220], [.5, 0, 'b']]), bx = Math.max(170, Math.min(214, rx + PU)) + ring(t, ar, 14, 7, 2), hit = IT.reduce((s, _, i) => s + ring(t, tI + i * .34 + .5, 26, 11, .04), 0) + ring(t, tL + .36, 24, 9, .06) + ring(t, ld, 24, 12, .018) + ring(t, set - .2, 22, 9, .03), bt = `translate(${bx} ${FL + by}) scale(${1 + hit * .6} ${1 - hit})`;
    at(P.box, bt); at(P.bsh, `translate(${bx} ${FL + 2}) scale(${kf(t, [[.1, .2], [.55, 1, 'o']])} 1)`); at(P.tis, `translate(0 ${kf(t, [[.3, 36], [.72, 0, 'b'], [tL + .2, 0], [tL + .36, 34, 'i']])})`);
    IT.forEach((e, i) => { const a = tI + i * .34, u = (t - a) / .5, c = i - (IT.length - 1) / 2, y = u < 1 ? -330 + 312 * c01(u) ** 2 : -18 + 46 * EZ.io(c01((t - a - .5) / .28)); show(e, t >= a && t < tL + .4); at(e, `translate(${c * 21 * (1.5 - .5 * c01(u))} ${y}) rotate(${c * 7 + (1 - c01(u)) * (i % 2 ? 16 : -16)})`); });
    const lu = (t - tL) / .36; show(P.lid, t >= tL); at(P.lid, `${bt} translate(0 ${-280 * (1 - EZ.i(c01(lu))) - Math.max(0, ring(t, tL + .36, 15, 7, 7))}) rotate(${(1 - c01(lu)) * 13 + ring(t, tL + .36, 20, 8, 1.4)} 0 -73)`); show(P.lsh, t > tL + .3);
    P.r2.setAttribute('height', 23 * EZ.o(c01((t - tL - .5) / .14))); P.r1.setAttribute('height', 66 * EZ.o(c01((t - tL - .62) / .28)));
    const bs = t < tL + .8 ? 0 : 1 - Math.exp(-(t - tL - .8) * 7) * Math.cos((t - tL - .8) * 17); show(P.bow, bs > 0); at(P.bow, `${bt} translate(0 -84) scale(${Math.max(0, bs)}) rotate(${ring(t, tL + .8, 15, 5, 10) + ring(t, ld, 16, 5, 5) + ring(t, set - .2, 17, 6, 4)})`);

    // the body
    const seen = t >= pk, I = c01((t - set) / .6), cy = ph * 2 * Math.PI, hop = t > hj && t < hj + .42 ? Math.sin(Math.PI * (t - hj) / .42) : 0, jy = -20 * hop, crouch = kf(t, [[ts - .34, 0], [ts - .1, 5], [ts + .08, -2, 'o'], [ts + .4, 0], [hj - .16, 0], [hj - .02, 7], [hj + .06, -2], [hj + .42, 0], [hj + .5, 7, 'o'], [hj + .72, 0]]);
    const turn = kf(t, [[pk, .75], [ar, .75], [ar + .3, .35], [pl, .3], [pl + .5, .1], [ts - .3, .1], [ts, .6], [ld, .6], [hj, .05], [ln, 0], [set, .22]]), L = kf(t, [[pk, 26], [pk + .45, 18, 'o'], [pk + 1.62, 18], [pk + 1.86, 4, 'io'], [wk, 5], [wk + .3, 6], [ar - .1, 7], [ar + .2, 0], [bk + .3, -5], [pl, -5], [pl + .3, 3, 'o'], [pl + .6, 0], [ts - .3, 0], [ts - .08, -9], [ts + .12, 11, 'o'], [ld, 4], [hj + .4, 0], [wv + .3, 4], [ln - .1, 3], [ln + .25, -4], [set, 11, 'io']]);
    const lean = L + Math.sin(cy) * 3.2 * st + I * Math.sin((t - set) * 1.9) * .5, hx = kf(t, [[ts - .3, 0], [ts - .08, -3], [ts + .12, 4], [ld, 0], [ln, 0], [set, 7, 'io']]), hy = crouch + jy + (1.600 - 2.600 * Math.abs(Math.cos(cy))) * st + kf(t, [[ln, 0], [set, 2]]);
    // the feet
    const step = o => { const p = ((ph + o) % 1 + 1) % 1; if (p < .56) { const u = p / .56; return { x: S / 2 - S * u, y: 0, r: u < .18 ? -16 * (1 - u / .18) : u > .72 ? 24 * (u - .72) / .28 : 0 }; } const u = (p - .56) / .44; return { x: -S / 2 + S * EZ.s(u), y: -10.500 * Math.sin(Math.PI * u), r: mix(24, -16, u) }; };
    const pose = (a, b, w) => ({ x: mix(a.x, b.x, w), y: mix(a.y, b.y, w), r: mix(a.r || 0, b.r || 0, w), m: mix(a.m ?? 1, b.m ?? 1, w), k: mix(a.k ?? -1, b.k ?? -1, w) });
    const w0 = kf(t, [[ar, 0], [ar + .3, 1]]), wF = kf(t, [[hj - .1, 0], [hj + .3, 1]]), lift = (a, d) => t > a && t < a + d ? Math.sin(Math.PI * (t - a) / d) : 0;
    let fl = pose(step(0), { x: -11, y: 0 }, w0), fr = pose(step(.5), { x: 12, y: 0 }, w0); fl.y -= lift(ar, .3) * 5;
    fl = pose(fl, { x: -16, y: 0, m: -1, k: 1 }, wF); fr = pose(fr, { x: 16, y: 0 }, wF); fl.y += jy * .9; fr.y += jy * .9; fl.r += hop * 14; fr.r += hop * -14;
    // leaning: one foot plants, the other crosses over in front and taps its toe
    const wa = kf(t, [[ln, 0], [ln + .32, 1]]), wb = kf(t, [[ln + .28, 0], [set, 1]]), tap = I * Math.max(0, Math.sin((t - set) * 9)) * (((t - set) % 4.2) < 1.4 ? 1 : 0);
    fl = pose(fl, { x: -10, y: 0, m: 1, k: -.4 }, wa); fl.y -= lift(ln, .32) * 7; fr = pose(fr, { x: -21, y: -1, r: 38 - tap * 12, m: 1, k: -1 }, wb); fr.y -= lift(ln + .28, set - ln - .28) * 9;
    const front = t > ln + .2 ? B.lr : B.ll; if (B.legs.lastElementChild !== front) B.legs.append(front);

    // world point -> the torso's own space, so a paw can really rest on the box
    const wl = (x, y) => { const a = -lean * Math.PI / 180, X = (x - rx) / K - hx, Y = (y - FL - 1) / K - hy + 9 + 34; return [X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a) - 34]; };
    const sw = Math.sin(cy), hand = (l) => { let r = l[0]; for (const [a, b, h] of l.slice(1)) { const w = kf(t, [[a, 0], [b, 1, 's']]); if (w > 0) r = { x: mix(r.x, h.x, w), y: mix(r.y, h.y, w), s: mix(r.s, h.s, w), pad: mix(r.pad || 0, h.pad || 0, w), r: mix(r.r || 0, h.r || 0, w) }; } return r; };
    // both paws hold the tag, throw it, cheer, then one waves and the other lies on the lid
    const wx = Math.sin((t - wv) * 12), again = t > set + 3 && (t - set - 3) % 7 < 1.5 ? 1 : 0, ag = c01(Math.min((t - set - 3) % 7, 1.5 - (t - set - 3) % 7) / .3) * again;
    // the tag hides upright behind him, comes out to the side, and swings round to the front (centre and turn of the tag)
    const hw = Math.min(50, tw / 2 - 2), rad = q => q * Math.PI / 180, F0 = [4 - hw * Math.cos(rad(4)) - 12 * Math.sin(rad(-4)), -52], pop = ring(t, pl + .56, 13, 5, 7);
    const Lx = kf(t, [[pl, -1], [pl + .26, -56, 'io'], [pl + .56, F0[0], 'io']]), Ly = kf(t, [[pl, -57], [pl + .26, -60, 'io'], [pl + .56, F0[1], 'io'], [ts - .34, F0[1]], [ts - .1, -38], [ts + .1, -100, 'i']]) - pop, trot = kf(t, [[pl, -90], [pl + .26, -114, 'io'], [pl + .56, -4, 'io']]) + (t > pl + .6 && t < ts - .3 ? Math.sin((t - pl - .6) * 5) * 2.500 : 0), tr = rad(trot);
    const rot = (x, y) => [x * Math.cos(tr) - y * Math.sin(tr), x * Math.sin(tr) + y * Math.cos(tr)], tc = [Lx + rot(hw, -12)[0], Ly + rot(hw, -12)[1]], R0 = { x: tc[0] + rot(hw, 12)[0], y: tc[1] + rot(hw, 12)[1], s: -.9 };
    let hl = hand([{ x: -45 - sw * 7 * st, y: -50 - Math.abs(sw) * 2 * st, s: .4 }, [ar - .05, ar + .2, { x: -45, y: -50, s: .4 }], [bk, bk + .3, { x: -1, y: -57, s: 1.1 }]]);
    if (t >= pl) hl = { x: Lx, y: Ly, s: kf(t, [[pl, 1.1], [pl + .3, .5], [pl + .56, .9]]) };
    if (t > ts + .12) hl = hand([hl, [ts + .12, ld, { x: -46, y: -54, s: .5 }], [hj - .1, hj + .16, { x: -50, y: -127, s: -.8, pad: 1, r: -26 }], [hj + .4, wv, { x: -55 + wx * 6, y: -120 - wx * 3, s: -.85, pad: 1, r: -34 + wx * 24 }], [wv + 1.3, ln + .1, { x: -45, y: -50, s: .4, r: -34 }], [ln + .3, set, { x: -45, y: -50, s: .4, r: -34 }]]);
    if (ag > 0) hl = { x: mix(hl.x, -56 + Math.sin(t * 12) * 6, EZ.s(ag)), y: mix(hl.y, -119, EZ.s(ag)), s: mix(hl.s, -.85, EZ.s(ag)), pad: ag, r: -34 + Math.sin(t * 12) * 24 };
    const [tx, ty] = wl(bx - BW + 26, FL - 84 - 8), [px, py] = wl(bx - BW + 2, FL - 47), near = kf(rx, [[170 - PU - 16, 0], [170 - PU, 1]]) * (1 - c01((t - ar) / .25));
    let hr = { x: 45 + sw * 7 * st, y: -50 - Math.abs(sw) * 2 * st, s: -.4 }; hr = { x: mix(hr.x, px, near), y: mix(hr.y, py, near), s: mix(-.4, .3, near) };
    hr = hand([hr, [ar, ar + .28, { x: 45, y: -50, s: -.4 }], [pl + .28, pl + .58, R0], [ts + .12, ld, { x: 46, y: -54, s: -.5 }], [hj - .1, hj + .16, { x: 50, y: -127, s: .8, pad: 1, r: 26 }], [hj + .45, wv + .1, { x: 45, y: -50, s: -.4, r: 26 }], [ln, ln + .4, { x: 50, y: -112, s: -.7 }], [ln + .4, set, { x: tx, y: ty, s: -.8 }]]);
    const cheer = (t > hj - .05 && t < wv + 1.35) || (t > pl + .5 && t < ts - .4), wink = I && (t - set) % 5 > 2.2 && (t - set) % 5 < 3 ? 1 : 0;
    drawBear(B, { grip: [t > pl + .26 && t < ts + .1, t > pl + .54 && t < ts + .1], turn, lean, hx, hy, fl, fr, hl, hr, tie: ring(t, hj + .42, 16, 5, 6) + sw * 2 * st, squash: ring(t, hj + .42, 20, 8, .06) + I * .008 * Math.sin((t - set) * 2.2),
      tilt: kf(t, [[pk, 14], [pk + .45, 4, 'o'], [pk + .72, 4], [pk + .9, 14], [pk + 1.15, 14], [pk + 1.35, -6], [wk, 0], [ar + .1, 0], [bk + .3, -9], [pl, -9], [pl + .5, 7, 'o'], [ts - .4, -5], [ts, -5], [ld, 6], [hj + .3, 0], [wv + .2, -8], [ln, -4], [set, -7]]) - Math.sin(cy - .8) * 4 * st - lean * .45 + I * Math.sin((t - set) * 1.100) * 3,
      lx: kf(t, [[pk, .95], [pk + .7, .95], [pk + .88, .05], [pk + 1.14, .05], [pk + 1.3, -.75], [pk + 1.52, -.75], [pk + 1.7, .1], [wk, .9], [ar, .8], [bk + .2, -.55], [bk + .42, -.55], [pl, .05], [ts - .4, 0], [ts - .2, .8], [ts, .8], [ld, 1], [hj - .02, .8], [hj + .14, 0], [ln + .1, 0], [ln + .35, .7], [set, .7], [set + .3, .05]]) + I * Math.sin(Math.max(0, t - set - .5) * .7) * .18,
      ly: kf(t, [[pk, .15], [pk + .9, 0], [pk + 1.3, -.15], [wk, .1], [ar, .2], [bk + .2, .3], [pl, 0], [ts - .05, .1], [ts + .16, -.8, 'o'], [ld, .1], [hj, 0], [ln + .35, .4], [set, .3], [set + .3, 0]]), blink: blinkAt(t, [pk + .8, pk + 1.24, wk + .7, pl - .02, ld + .08, ln + .15].concat(I ? [set + .4 + 2.9 * Math.floor((t - set) / 2.9), set + 1.900 + 2.9 * Math.floor((t - set) / 2.9)] : [])), happy: cheer || wink ? 1 : 0, laugh: cheer ? 1 : 0 });
    show(P.bear, seen); at(P.bear, `translate(${rx} ${FL + 1}) scale(${K})`); P.sh.setAttribute('cx', rx + hx * K); P.sh.setAttribute('rx', 34 - hop * 9); P.sh.setAttribute('opacity', seen ? .17 - hop * .07 : 0);

    // the tag: in his paws, then thrown, then it hangs from the ribbon
    const gx = bx + 15, gy = FL - 56, T1 = ts + .1, mid = tw / 2 - 9, a = lean * Math.PI / 180, held = t < T1, u = c01((t - T1) / (ld - T1));
    show(P.tag, t > pl);
    if (held) at(P.tag, `translate(${tc[0]} ${tc[1]}) rotate(${trot}) translate(${-mid} 0)`);
    else if (t < ld) { const cx = 4, cy2 = -112, X0 = rx + (hx + cx * Math.cos(a) - (cy2 + 34) * Math.sin(a)) * K, Y0 = FL - 121 * K, X = mix(X0, gx + mid, u), Y = mix(Y0, gy + 3, u) - 250 * u * (1 - u); at(P.tag, `translate(${X} ${Y}) rotate(${mix(-4, 366, EZ.s(u))}) scale(${mix(K, 1, u)}) translate(${-mid} 0)`); }
    else at(P.tag, `translate(${gx} ${gy}) rotate(${6 + ring(t, ld, 8.5, 2.1, 24) + ring(t, set - .2, 9, 3, 6)})`);
    const back = t < pl + .26, home = held ? (back ? B.back : B.held) : t < ld ? P.top : P.slot; if (P.tag.parentNode !== home) home.prepend(P.tag);
    const armBack = t > bk + .12 && back; if ((B.al.parentNode === B.back) !== armBack) armBack ? B.back.append(B.al) : B.torso.insertBefore(B.al, B.tie);

    HS.forEach((e, i) => { const A = i < 13, s = A ? tL + .85 + rnd(i) * .12 : hj + .2 + (i - 13) * .19, u = (t - s) / (A ? 1.5 : 1.7); show(e, u > 0 && u < 1); if (u <= 0 || u >= 1) return; const an = -Math.PI / 2 + (rnd(i + 30) - .5) * (A ? 2.5 : 1.3), R = (A ? 85 + rnd(i + 60) * 75 : 55 + rnd(i + 60) * 55) * EZ.o(u); e.setAttribute('fill', ['#8e1330', '#c32540', '#e58aa0', '#d3aeab'][i % 4]); e.setAttribute('opacity', u > .65 ? (1 - u) / .35 : 1); at(e, `translate(${(A ? bx : rx) + Math.cos(an) * R + Math.sin(u * 7 + i) * 5} ${(A ? FL - 106 : FL - 158) + Math.sin(an) * R}) rotate(${(rnd(i) - .5) * 40}) scale(${(.5 + rnd(i + 90) * .65) * EZ.b(c01(u / .18))})`); });
  }
  return { render, ready: tL + .9, end: set + .1, D: set + 5, marks: { tL, pk, wk, ar, bk, pl, ts, ld, hj, wv, ln, set } };
}
export { bearHolder, bearScene, GIFT, HEART };
