/* ---------- Dekora website: API connection (added to the approved prototype by build-designer.py) ---------- */
(function () {
  const brand = document.getElementById('brandLink');
  if (brand) brand.href = '/' + LANG;
})();

/* Cities, busy dates and the owner's rules for decoration requests. */
if (API) {
  fetch(API + '/decor/info')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return;
      if (Array.isArray(d.cities) && d.cities.length) CITIES = [...d.cities, 'Друг град'];
      if (Array.isArray(d.busyDates)) BUSY = d.busyDates;
      MIN_NOTICE = d.minNoticeDays ?? MIN_NOTICE;
      ALLOW_SUN = !!d.allowSundays;
      DECOR_ON = d.enabled !== false;
      if (!CITIES.includes(S.form.city)) S.form.city = CITIES[0];
      if (S.step === STEPS.length - 1) render();
    })
    .catch(() => {});
}

/* The design as a 1200 × 1440 picture (same as "Зачувај слика"), as a Blob. */
async function makePng() {
  const css = await embedFonts();
  const { svg: s } = renderScene(S);
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 480" width="1200" height="1440"><style>${css}</style>${s}</svg>`;
  const img = new Image();
  await new Promise((ok, fail) => {
    img.onload = ok;
    img.onerror = fail;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(doc);
  });
  try { await img.decode(); } catch (e) {}
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 1440;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.fillStyle = 'rgba(142,19,48,.85)';
  x.font = '600 28px Manrope';
  x.fillText('dekora.mk', 40, 1400);
  return await new Promise((ok) => c.toBlob(ok, 'image/png'));
}

/* The customer's own pictures that are part of the design (the owner needs them to print). */
function customerImages() {
  const o = [];
  const b = S.base;
  if ((b === 'arch1' || b === 'arch2') && S.panel.big.art === 'img' && S.panel.big.img) o.push({ kind: 'print', data: S.panel.big.img });
  if (b === 'arch2' && S.panel.small.art === 'img' && S.panel.small.img) o.push({ kind: 'print', data: S.panel.small.img });
  if (b === 'sign' && S.sign.bg === 'img' && S.sign.img) o.push({ kind: 'sign', data: S.sign.img });
  if (b === 'ring' && S.ringBack === 'print' && S.ringPrint.img) o.push({ kind: 'ring', data: S.ringPrint.img });
  for (const p of S.props || []) if (p.img) o.push({ kind: 'figure', data: p.img });
  return o.slice(0, 6);
}

let sending = false;
async function sendRequest() {
  if (sending) return;
  if (!API) { toast('Пиши ни на Instagram (@dekora.mk)'); return; }
  if (!DECOR_ON) { toast('Барањата се моментално исклучени. Пиши ни на Instagram.', 3200); return; }
  sending = true;
  const btns = [document.querySelector('[data-act="send"]'), document.getElementById('nextBtn')].filter(Boolean);
  btns.forEach((b) => { b.disabled = true; b.dataset.label = b.textContent; b.textContent = 'Се испраќа…'; });
  try {
    let preview = null;
    try {
      const blob = await makePng();
      preview = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); });
    } catch (e) { preview = null; }
    const cfg = stripImgs(JSON.parse(JSON.stringify(S)));
    delete cfg.form;
    cfg.origin = { start: ORIGIN.start, pick: ORIGIN.pick, edited: ORIGIN.snap ? snap() !== ORIGIN.snap : null };
    const F = S.form, G = garland();
    const body = {
      config: JSON.stringify(cfg),
      summary: summaryText(),
      base: S.base,
      balloonCount: G.list.length,
      sizes: { 18: G.cnt[18] || 0, 12: G.cnt[12] || 0, 10: G.cnt[10] || 0, 5: G.cnt[5] || 0 },
      eventType: F.ev,
      date: F.date,
      time: F.time || null,
      city: F.city,
      venue: F.venue,
      indoor: F.where === 'in',
      name: F.name.trim(),
      phone: F.phone.trim(),
      note: F.note,
      locale: LANG,
      preview,
      images: customerImages(),
      website: (document.getElementById('fweb') || {}).value || '',
    };
    const r = await fetch(API + '/decor-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      let msg = r.status === 429 ? 'Премногу барања. Почекај малку и пробај пак.' : 'Барањето не успеа. Пробај пак или пиши ни на Instagram.';
      try { const j = await r.json(); if (j && j.detail) msg = j.detail; } catch (e) {}
      throw new Error(msg);
    }
    const j = await r.json();
    buzz();
    showSent(j.reference);
  } catch (e) {
    toast((e && e.message) || 'Барањето не успеа. Пробај пак.', 3600);
  } finally {
    sending = false;
    btns.forEach((b) => { b.disabled = false; if (b.dataset.label) b.textContent = b.dataset.label; });
  }
}

function showSent(ref) {
  const o = document.createElement('div');
  o.style.cssText = 'position:fixed;inset:0;z-index:50;background:rgba(43,30,33,.78);display:grid;place-items:center;padding:20px';
  o.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="sentT" style="background:var(--card);border-radius:22px;padding:26px 20px 18px;max-width:420px;width:100%;text-align:center;box-shadow:0 30px 60px -30px rgba(0,0,0,.5)">
    <div style="width:56px;height:56px;margin:0 auto 12px;border-radius:50%;background:var(--bur,#8E1330);color:#F7F1EA;display:grid;place-items:center;font-size:28px">✓</div>
    <h2 id="sentT" style="margin:0 0 6px;font-family:'Playfair Display',serif;font-weight:400;font-size:26px">Барањето е испратено!</h2>
    <p style="margin:0 0 4px;font-size:15px">Број: <b>${esc(ref)}</b></p>
    <p style="margin:8px 4px 16px;font-size:14px;line-height:1.5;color:var(--mut)">Ќе ти одговориме во рок од 24 часа на телефон или Instagram, дали сме слободни на тој датум и колку чини.</p>
    <div style="display:grid;gap:10px">
      <a class="btn pri" href="https://ig.me/m/dekora.mk" target="_blank" rel="noopener" style="text-decoration:none">Отвори Instagram</a>
      <button class="btn" type="button" data-sent="save">Зачувај слика од дизајнот</button>
      <a class="btn" href="/${LANG}" target="_top" style="text-decoration:none;color:inherit">Назад во Dekora</a>
    </div></div>`;
  o.onclick = (e) => {
    const b = e.target.closest('[data-sent]');
    if (b) { savePng(); return; }
    if (e.target === o) o.remove();
  };
  document.body.appendChild(o);
  try { localStorage.removeItem('dekora-designer-v5'); } catch (e) {}
}

/* ---------- Start screen: "Предлози за мене" or "Сам ќе направам" (handoff §2b) ---------- */
// Where the design came from (sent with the request so the owner can see which suggestions work).
const ORIGIN = (() => { try { return JSON.parse(sessionStorage.getItem('dekora-origin')) || { start: 'own', pick: null, snap: null }; } catch (e) { return { start: 'own', pick: null, snap: null }; } })();
function saveOrigin() { try { sessionStorage.setItem('dekora-origin', JSON.stringify(ORIGIN)); } catch (e) {} }
var ALLDONE = false; // var: the step chips read it while the page boots

const SG_EVENTS = [
  ['bday', 'Роденден', '🎂'], ['first', 'Прв роденден', '🧁'], ['christ', 'Крштевка', '🕊'], ['wed', 'Свадба / веридба', '💍'],
  ['baby', 'Бебешка забава', '🍼'], ['grad', 'Матура', '🎓'], ['biz', 'Отворање / бизнис', '🏪'], ['other', 'Друго', '✨'],
];
const SG_FORM_EV = { bday: 'Роденден', first: 'Роденден', christ: 'Крштевка', wed: 'Свадба', baby: 'Бебешка забава', grad: 'Матура', biz: 'Корпоративно', other: 'Друго' };
const SG_PH = { girl: 'Михаела', boy: 'Марко', neutral: 'Лука', couple: 'Ана & Марко' };
const SG_COMMON = ['Пудра', 'Нуд и злато', 'Бордо и злато', 'Бебе сина', 'Корал и бела', 'Жалфија и крем', 'Шампањ', 'Розево злато', 'Морнарско', 'Девојче', 'Момче', 'Матура'];
const mixCols = (n) => ((MIXES.find((m) => m[0] === n) || MIXES[0])[1]).slice();
const SGA = { ev: null, who: null, age: '', name: '', mix: null, indoor: true, place: 'in' };
let SG_PAGE = 0, SG_LIST = [];

function sgRecMix(A) {
  const g = A.who === 'girl', b = A.who === 'boy', age = +A.age || 0;
  switch (A.ev) {
    case 'bday': return age >= 16 ? (b ? 'Морнарско' : 'Розево злато') : b ? 'Бебе сина' : 'Пудра';
    case 'first': return g ? 'Девојче' : b ? 'Момче' : 'Нуд и злато';
    case 'christ': case 'baby': return g ? 'Пудра' : b ? 'Бебе сина' : 'Жалфија и крем';
    case 'wed': return 'Шампањ';
    case 'grad': return 'Матура';
    case 'biz': return 'Бордо и злато';
    default: return 'Корал и бела';
  }
}
function sgDrape(A) { return A.ev === 'wed' ? '#EFE3CF' : A.who === 'girl' ? '#EBC2C5' : A.who === 'boy' ? '#B9D0E8' : '#F7F2EC'; }
function sgNeon(st, A) {
  if (!A.indoor) return false;
  const t = A.ev === 'wed' ? 'Just Married' : (A.ev === 'bday' || A.ev === 'first') ? 'Happy Birthday' : null;
  if (!t) return false;
  st.neon.on = true; st.neon.t = t; return true;
}
function sgNumber(st, A) {
  const n = A.ev === 'first' ? '1' : A.ev === 'bday' ? String(A.age || '').replace(/\D/g, '').slice(0, 2) : '';
  if (!n) return false;
  st.num = n; st.numKind = 'balloon'; st.numCol = 'auto'; return true;
}
const sgSpray = (st, pal, kind) => { st._spray = true; st.flo = { pal, kind }; };
const sgDark = (st) => st.cols.find((c) => lum(c) < 0.45) || '#8E1330';

// Starter templates (handoff §2b table). make() fills a fresh design; title()/inc() describe it.
const SG_TPL = {
  ringDrape: { make(st, A) { st.base = 'ring'; st.style.ring = 'cascade'; st.ringBack = 'drape'; st.drape.col = sgDrape(A); sgSpray(st, 'match', 'tulip'); sgNumber(st, A); }, title: () => 'Круг со драперија и лалиња', inc: (st) => ['драперија', 'лалиња', st.num && 'број ' + st.num] },
  arch1Bow: { make(st) { st.base = 'arch1'; st.style.arch1 = 'columns'; st.panel.big.art = 'sbow'; st.panel.big.acol = sgDark(st); st.vin.auto = 0; }, title: () => 'Лачен панел со машна и натпис', inc: () => ['сатенска машна', 'натпис'] },
  signBow: { make(st) { st.base = 'sign'; st.style.sign = 'cascade'; st.sign.bg = 'bow'; st.sign.auto = 0; st.flowers = 'match'; }, title: () => 'Табла за добредојде со рози', inc: () => ['табла со машна', 'текст', 'свилени рози'] },
  arch1Corner: { make(st, A) { st.base = 'arch1'; st.style.arch1 = 'corner'; st.vin.auto = 0; sgNumber(st, A); }, title: (st) => st.num ? 'Лачен панел со натпис и број ' + st.num : 'Лачен панел со натпис', inc: (st) => ['натпис', st.num && 'голем балон-број'] },
  ringNeon: { make(st, A) { st.base = 'ring'; st.style.ring = 'cascade'; if (!sgNeon(st, A)) st.ringBack = 'cloth'; }, title: (st) => st.neon.on ? 'Круг со неон натпис' : 'Круг со бело платно', inc: (st) => [st.neon.on ? 'неон „' + st.neon.t + '“' : 'бело платно'] },
  signCorners: { make(st) { st.base = 'sign'; st.style.sign = 'corners'; st.sign.bg = 'gold'; st.sign.auto = 0; }, title: () => 'Табла со златна рамка', inc: () => ['златна рамка', 'текст'] },
  ringNeonNum: { make(st, A) { st.base = 'ring'; st.style.ring = 'cascade'; if (!sgNeon(st, A)) st.ringBack = 'cloth'; sgNumber(st, A); st.peds = { n: 1, kind: 'gold', top: 'cake' }; }, title: (st) => 'Круг со ' + (st.neon.on ? 'неон, ' : '') + (st.num ? 'број и ' : '') + 'торта', inc: (st) => [st.neon.on && 'неон', st.num && 'балон-број ' + st.num, 'столб за торта'] },
  arch2Texts: { make(st) { st.base = 'arch2'; st.style.arch2 = 'corner'; st.vin.auto = 0; st.vin2.auto = 1; }, title: () => 'Два панели со два натписи', inc: () => ['голем и мал панел', 'натпис на секој'] },
  mirrorText: { make(st) { st.base = 'mirror'; st.style.mirror = 'side'; st.mirror.auto = 0; }, title: () => 'Огледало со натпис', inc: () => ['лачно огледало', 'натпис'] },
  arch2First: { make(st, A) { st.base = 'arch2'; st.style.arch2 = 'corner'; sgNumber(st, A); sgSpray(st, 'match', 'mix'); }, title: () => 'Два панели со балон „1“', inc: () => ['балон-број 1', 'цвеќиња'] },
  signFirst: { make(st) { st.base = 'sign'; st.style.sign = 'cascade'; st.sign.bg = 'sbow'; st.sign.auto = 0; st.flowers = 'match'; }, title: () => 'Табла „Прв роденден“ со рози', inc: () => ['табла со машна', 'текст', 'рози'] },
  ringCloth: { make(st, A) { st.base = 'ring'; st.style.ring = 'crescent'; st.ringBack = 'cloth'; sgNumber(st, A); }, title: (st) => 'Круг со бело платно' + (st.num ? ' и број' : ''), inc: (st) => ['бело платно', st.num && 'балон-број ' + st.num] },
  signGreen: { make(st) { st.base = 'sign'; st.style.sign = 'pool'; st.sign.bg = 'greenery'; st.sign.auto = 0; }, title: () => 'Табла со зеленило', inc: () => ['зеленило', 'текст'] },
  ringClothRoses: { make(st) { st.base = 'ring'; st.style.ring = 'cascade'; st.ringBack = 'cloth'; st.flowers = 'white'; }, title: () => 'Круг со платно и бели рози', inc: () => ['бело платно', 'бели рози'] },
  arch1Green: { make(st) { st.base = 'arch1'; st.style.arch1 = 'columns'; st.panel.big.art = 'green'; st.vin.auto = 0; }, title: () => 'Лачен панел со зеленило', inc: () => ['печат со зеленило', 'натпис'] },
  ringWed: { make(st, A) { st.base = 'ring'; st.style.ring = 'cascade'; st.ringBack = 'drape'; st.drape.col = '#EFE3CF'; sgSpray(st, 'white', 'rose'); sgNeon(st, A); }, title: (st) => 'Круг со драперија и бели цвеќиња' + (st.neon.on ? ' и неон' : ''), inc: (st) => ['ивори драперија', 'бели рози', st.neon.on && 'неон „Just Married“'] },
  mirrorNames: { make(st) { st.base = 'mirror'; st.style.mirror = 'corner'; st.mirror.auto = 0; }, title: () => 'Огледало со имиња', inc: () => ['лачно огледало', 'имиња'] },
  arch2Names: { make(st) { st.base = 'arch2'; st.style.arch2 = 'sides'; st.vin.auto = 0; st.vin2.auto = 2; }, title: () => 'Два панели со имиња', inc: () => ['голем и мал панел', 'имиња'] },
  doorSpiral: { make(st) { st.base = 'door'; st.style.door = 'spiral'; st.biz.bow = true; st.biz.bowcol = sgDark(st); }, title: () => 'Класична рамка за врата со машна', inc: () => ['спирала', 'голема машна'] },
  pillarsSpiral: { make(st) { st.base = 'pillars'; st.style.pillars = 'spiral'; st.biz.topper = true; }, title: () => 'Столбови од балони за влез', inc: () => ['2 столба', '18″ на врвот'] },
  doorOrganic: { make(st) { st.base = 'door'; st.style.door = 'organic'; }, title: () => 'Органска рамка за врата', inc: () => ['мешани големини'] },
};
function sgOrder(A) {
  const age = +A.age || 0;
  switch (A.ev) {
    case 'bday': return age >= 16 ? ['ringNeonNum', 'arch2Texts', 'mirrorText', 'arch1Corner', 'ringDrape', 'signCorners']
      : A.who === 'boy' ? ['arch1Corner', 'ringNeon', 'signCorners', 'arch2Texts', 'ringCloth', 'signBow', 'mirrorText']
      : ['ringDrape', 'arch1Bow', 'signBow', 'arch2Texts', 'mirrorText', 'ringNeon', 'signCorners'];
    case 'first': return ['arch2First', 'signFirst', 'ringCloth', 'ringDrape', 'arch1Bow', 'signBow'];
    case 'christ': return ['signGreen', 'ringClothRoses', 'arch1Green', 'signBow', 'ringDrape', 'arch2Texts'];
    case 'wed': return ['ringWed', 'mirrorNames', 'arch2Names', 'signCorners', 'arch1Bow', 'ringCloth'];
    case 'baby': return ['signBow', 'ringCloth', 'arch1Bow', 'ringDrape', 'signGreen', 'mirrorText'];
    case 'grad': return ['arch1Corner', 'signCorners', 'arch2Texts', 'ringCloth', 'mirrorText', 'arch1Bow'];
    case 'biz': return ['doorSpiral', 'pillarsSpiral', 'doorOrganic'];
    default: return ['signBow', 'ringDrape', 'arch1Bow', 'arch2Texts', 'mirrorText', 'signCorners'];
  }
}
function withS(st, fn) { const old = S; S = st; try { return fn(); } finally { S = old; } }
function sgBuild(key, A, seed) {
  const st = DEFAULT();
  st.seed = seed;
  st.cols = mixCols(A.mix || sgRecMix(A));
  const txtEv = A.ev === 'biz' ? 'other' : (A.ev || 'bday');
  const nm = (A.name || '').trim() || (A.ev === 'wed' ? SG_PH.couple : SG_PH[A.who] || '');
  st.txt = { ev: txtEv, name: nm, num: A.ev === 'bday' ? String(A.age || '').replace(/\D/g, '').slice(0, 2) : '', date: '', lang: 'mk', sup: 'script' };
  st.form.ev = SG_FORM_EV[A.ev] || 'Роденден';
  st.form.where = A.indoor ? 'in' : 'out';
  if (CITIES.length && !CITIES.includes(st.form.city)) st.form.city = CITIES[0];
  SG_TPL[key].make(st, A);
  st.curtain = st.ringBack === 'cloth' ? '#F7F2EC' : null;
  // Small panel of the double panel: blush with pink mixes, cream with everything else.
  const pinkish = st.cols.some((c) => { const [r, g, b] = hex2rgb(c); return r - g > 40 && r >= b && lum(c) > 0.35; });
  st.panel.small.fill = pinkish ? '#EBC2C5' : '#EFE3CF';
  return withS(st, () => {
    refreshAuto();
    // The giant number stands on the free side (handoff §2b), clear of the garland.
    if (st.num && st.numKind === 'balloon') {
      numbersRaw(st);
      if (NB) { const ax = (NB.x0 + NB.x1) / 2, w = NB.x1 - NB.x0; const x = freeSide(st) > 0 ? Math.min(400 - w / 2 - 8, 330) : Math.max(w / 2 + 8, 70); st.numPos = { dx: Math.round(x - ax), dy: 0, s: 1 }; }
    }
    if (st._spray) st.fstrokes[st.base] = flowerPreset(st);
    delete st._spray;
    return st;
  });
}
// Each preview is its own inline SVG: give its gradient/clip ids a prefix so previews never share them.
function sgSvg(st, k) {
  const { svg: s } = withS(st, () => renderScene(st, {}));
  const u = s.replace(/id="([^"]+)"/g, `id="${k}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${k}$1)`).replace(/href="#([^"]+)"/g, `href="#${k}$1"`);
  return `<svg viewBox="0 0 400 480" aria-hidden="true">${u}</svg>`;
}
function sgMake(page) {
  const order = sgOrder(SGA), out = [];
  for (let i = 0; i < 3; i++) {
    const key = order[(page * 3 + i) % order.length];
    const st = sgBuild(key, SGA, 7 + page * 97 + i * 13);
    const G = withS(st, () => garland(st));
    const T = SG_TPL[key];
    const parts = [G.list.length ? `~${G.list.length} балони` : null, ...T.inc(st)].filter(Boolean);
    out.push({ key, st, title: T.title(st), inc: parts.join(' · ') });
  }
  return out;
}

const SG_CSS = `
#sg{position:fixed;inset:0;z-index:40;background:var(--bg);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
#sg .in{max-width:560px;margin:0 auto;padding:max(12px,env(safe-area-inset-top)) 18px 0;min-height:100%;display:flex;flex-direction:column}
#sg.res .in{max-width:1080px;padding-bottom:28px}
#sg .top{display:flex;align-items:center;gap:10px;min-height:48px}
#sg .top .brand{font-family:'Playfair Display',serif;font-size:20px;color:var(--bur);text-decoration:none}
#sg .top .sp{flex:1}
#sg .back{width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:var(--card);display:grid;place-items:center;color:var(--ink);font-size:18px}
#sg .own{border:0;background:none;color:var(--bur);font-weight:700;font-size:14px;min-height:40px;padding:0 4px;text-decoration:underline;text-underline-offset:3px}
#sg .dots{display:flex;gap:6px;justify-content:center;margin:4px 0 6px}
#sg .dots i{width:8px;height:8px;border-radius:4px;background:var(--line);transition:all .25s}
#sg .dots i.on{width:22px;background:var(--bur)}
#sg .kick{margin:14px 0 4px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--bur);font-weight:700}
#sg h1{font-size:clamp(30px,8vw,44px);line-height:1.08;margin:0 0 8px}
#sg h1 i{color:var(--bur)}
#sg h2{font-size:clamp(26px,7vw,34px);line-height:1.12;margin:8px 0 6px}
#sg .lead{margin:0 0 18px;color:var(--mut);font-size:15px}
#sg .fan{position:relative;height:226px;margin:4px 0 8px}
#sg .fan .pv{position:absolute;top:14px;width:140px;aspect-ratio:400/480;border-radius:20px;overflow:hidden;box-shadow:0 18px 40px -18px rgba(43,30,33,.45);border:3px solid var(--card);background:#EFE6DC}
#sg .fan .pv svg{width:100%;height:100%;display:block}
#sg .fan .p0{left:50%;transform:translateX(-50%);z-index:2;top:0;width:158px}
#sg .fan .p1{left:calc(50% - 160px);transform:rotate(-8deg)}
#sg .fan .p2{left:calc(50% + 20px);transform:rotate(8deg)}
#sg .choice{display:flex;align-items:center;gap:14px;width:100%;text-align:left;border-radius:22px;padding:16px 18px;border:1px solid var(--line);background:var(--card);margin-bottom:12px;min-height:84px;box-shadow:0 8px 22px -16px rgba(43,30,33,.4);transition:transform .15s}
#sg .choice:active{transform:scale(.98)}
#sg .choice .em{flex:none;width:48px;height:48px;border-radius:16px;display:grid;place-items:center;font-size:24px;background:var(--blush)}
#sg .choice b{display:block;font-size:17px}
#sg .choice span{font-size:13.5px;color:var(--mut)}
#sg .choice.pri{background:var(--bur);border-color:var(--bur);color:#F7F1EA}
#sg .choice.pri span{color:rgba(247,241,234,.85)}
#sg .choice.pri .em{background:rgba(255,255,255,.14)}
#sg .choice .go{margin-left:auto;font-size:20px;opacity:.8}
#sg .resume{display:block;margin:0 auto;border:0;background:none;color:var(--bur);font-weight:600;font-size:14px;min-height:44px;text-decoration:underline;text-underline-offset:3px}
#sg .fine{margin-top:auto;padding:16px 0 max(18px,env(safe-area-inset-bottom));text-align:center;font-size:12.5px;color:var(--mut)}
#sg .chips{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#sg .chips.c3{grid-template-columns:repeat(3,1fr)}
#sg .chip{min-height:56px;border-radius:16px;border:1px solid var(--line);background:var(--card);font-weight:600;font-size:15px;display:flex;align-items:center;gap:8px;padding:8px 14px;text-align:left;transition:background .15s,border-color .15s}
#sg .chips.c3 .chip,#sg .seg2 .chip{justify-content:center;text-align:center;padding:8px}
#sg .chip[aria-pressed="true"]{border-color:var(--bur);background:var(--bur);color:#F7F1EA}
#sg .chip .e{font-size:20px}
#sg label{display:block;margin:18px 0 6px;font-size:13px;color:var(--mut);font-weight:600}
#sg label small{font-weight:400}
#sg input.t{width:100%;height:52px;border-radius:14px;border:1px solid var(--line);background:var(--card);padding:0 14px;font-size:16px}
#sg input.t:focus{outline:2px solid var(--bur);outline-offset:1px;border-color:var(--bur)}
#sg input.age{width:110px;text-align:center;font-size:20px;font-weight:700}
#sg .mixg{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#sg .mix{display:flex;align-items:center;gap:10px;min-height:56px;border-radius:16px;border:1px solid var(--line);background:var(--card);padding:8px 12px;text-align:left;font-size:14px;font-weight:600}
#sg .mix .d{display:flex;flex:none}
#sg .mix .d i{width:20px;height:20px;border-radius:50%;border:1.5px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.18);margin-left:-6px}
#sg .mix .d i:first-child{margin-left:0;width:24px;height:24px}
#sg .mix[aria-pressed="true"]{border-color:var(--bur);box-shadow:inset 0 0 0 1.5px var(--bur);background:#FBF3F0}
#sg .mix.auto{grid-column:1/-1;justify-content:center}
#sg .seg2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#sg .foot{position:sticky;bottom:0;margin:auto -18px 0;padding:22px 18px max(14px,env(safe-area-inset-bottom));background:linear-gradient(rgba(247,241,234,0),var(--bg) 34%);display:flex;gap:10px}
#sg .foot .btn{flex:1;min-height:52px;border-radius:16px;font-size:16px}
#sg .foot .btn.ghost{flex:0 0 auto;padding:0 18px}
#sg .cards{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;margin:6px -18px 0;padding:6px 18px 12px;scrollbar-width:none}
#sg .cards::-webkit-scrollbar{display:none}
#sg .sc{flex:0 0 82%;scroll-snap-align:center;border-radius:24px;background:var(--card);border:1px solid var(--line);overflow:hidden;box-shadow:0 14px 34px -22px rgba(43,30,33,.5);display:flex;flex-direction:column}
#sg .sc .pv{display:block;width:100%;border:0;padding:0;background:#EFE6DC;aspect-ratio:400/440;overflow:hidden;position:relative}
#sg .sc .pv svg{width:100%;height:auto;display:block;margin-top:-3%}
#sg .sc .pv .zoom{position:absolute;right:10px;top:10px;width:36px;height:36px;border-radius:12px;background:rgba(255,253,249,.92);display:grid;place-items:center;font-size:16px;color:var(--ink)}
#sg .sc .bd{padding:14px 16px 16px;display:flex;flex-direction:column;gap:4px;flex:1}
#sg .sc .n{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--bur);font-weight:700}
#sg .sc h3{font-size:20px;line-height:1.2}
#sg .sc p{margin:0 0 10px;font-size:13px;color:var(--mut)}
#sg .sc .btn{margin-top:auto;min-height:48px;border-radius:14px;width:100%}
#sg .pager{display:flex;justify-content:center;gap:6px;margin-top:2px}
#sg .pager i{width:7px;height:7px;border-radius:4px;background:var(--line);transition:all .2s}
#sg .pager i.on{background:var(--bur);width:18px}
#sg .more{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:14px}
#sg .more .btn{min-height:48px;border-radius:14px;padding:0 18px}
#sgz{position:fixed;inset:0;z-index:45;background:rgba(43,30,33,.82);display:grid;place-items:center;padding:16px}
#sgz .box{background:var(--card);border-radius:22px;max-width:460px;width:100%;overflow:hidden}
#sgz .box svg{display:block;width:100%;height:auto;max-height:68svh;background:#EFE6DC}
#sgz .row{display:flex;gap:10px;padding:12px}
#sgz .row .btn{flex:1;min-height:48px;border-radius:14px}
@media(min-width:760px){
 #sg .cards{display:grid;grid-template-columns:repeat(3,1fr);overflow:visible;margin:10px 0 0;padding:0}
 #sg .pager{display:none}
 #sg .fan{height:256px}
 #sg .fan .pv{width:164px}#sg .fan .p0{width:184px}#sg .fan .p1{left:calc(50% - 196px)}#sg .fan .p2{left:calc(50% + 32px)}
}
@media(prefers-reduced-motion:reduce){#sg *{transition:none!important}}
`;
(function () { const st = document.createElement('style'); st.textContent = SG_CSS; document.head.appendChild(st); })();

let SG_SCREEN = 0, SG_RESUME = false;
function openStart(screen, resume) {
  SG_SCREEN = screen; SG_RESUME = !!resume;
  let el = document.getElementById('sg');
  if (!el) { el = document.createElement('section'); el.id = 'sg'; el.setAttribute('aria-label', 'Почеток'); document.body.appendChild(el); el.addEventListener('click', sgClick); el.addEventListener('input', sgInput); }
  sgRender();
}
function closeStart() { document.getElementById('sg')?.remove(); document.getElementById('sgz')?.remove(); }
function sgTop(back) {
  return `<div class="top">${back ? '<button type="button" class="back" data-sg="back" aria-label="Назад">←</button>' : `<a class="brand" href="/${LANG}" target="_top">dekora</a>`}<span class="sp"></span><button type="button" class="own" data-sg="own">Сам ќе направам</button></div>`;
}
function sgDots(n) { return `<div class="dots" role="img" aria-label="Прашање ${n} од 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`; }
function sgFoot(next, label) { return `<div class="foot"><button type="button" class="btn ghost" data-sg="skip">Прескокни</button><button type="button" class="btn pri" data-sg="${next}">${label}</button></div>`; }
function sgRender() {
  const el = document.getElementById('sg'); if (!el) return;
  el.classList.toggle('res', SG_SCREEN === 4);
  let h = '';
  if (SG_SCREEN === 0) {
    const demo = [['ringDrape', { ev: 'bday', who: 'girl', age: '18', name: 'Михаела', mix: 'Пудра', indoor: true }], ['arch1Bow', { ev: 'bday', who: 'girl', name: 'Ема', mix: 'Нуд и злато', indoor: true }], ['signGreen', { ev: 'christ', who: 'boy', name: 'Лука', mix: 'Жалфија и крем', indoor: true }]];
    const pv = demo.map(([k, A], i) => `<div class="pv p${i}">${sgSvg(sgBuild(k, A, 21 + i), 'w' + i + '_')}</div>`);
    h = `${sgTop(false)}<div class="fan" aria-hidden="true">${pv[1]}${pv[2]}${pv[0]}</div>
      <p class="kick">Декорации со балони</p>
      <h1>Дизајнирај ја <i>твојата</i> декорација</h1>
      <p class="lead">Види ја пред да ја нарачаш. Барањето е бесплатно и без обврска: ние ти потврдуваме датум и цена.</p>
      <button type="button" class="choice pri" data-sg="suggest"><span class="em">✨</span><span><b>Предлози за мене</b><span>Одговори на 3 прашања и добиј 3 готови дизајни</span></span><span class="go" aria-hidden="true">→</span></button>
      <button type="button" class="choice" data-sg="own"><span class="em">🎨</span><span><b>Сам ќе направам</b><span>Избери сè чекор по чекор</span></span><span class="go" aria-hidden="true">→</span></button>
      ${SG_RESUME ? '<button type="button" class="resume" data-sg="resume">Продолжи го претходниот дизајн</button>' : ''}
      <p class="fine">Трае околу 2 минути · Без плаќање однапред</p>`;
  } else if (SG_SCREEN === 1) {
    h = `${sgTop(true)}${sgDots(1)}<h2>Каков е поводот?</h2><p class="lead">Ќе ти предложиме дизајни што одат со него.</p>
      <div class="chips">${SG_EVENTS.map(([k, l, e]) => `<button type="button" class="chip" data-sgev="${k}" aria-pressed="${SGA.ev === k}"><span class="e" aria-hidden="true">${e}</span>${l}</button>`).join('')}</div>
      ${sgFoot('n1', 'Следно')}`;
  } else if (SG_SCREEN === 2) {
    const ev = SGA.ev || 'other';
    let body = '';
    const who = (opts) => `<div class="chips ${opts.length === 3 ? 'c3' : ''}">${opts.map(([k, l]) => `<button type="button" class="chip" data-sgwho="${k}" aria-pressed="${SGA.who === k}">${l}</button>`).join('')}</div>`;
    const name = (lab, ph) => `<label for="sgname">${lab} <small>· по избор</small></label><input id="sgname" class="t" data-sgf="name" maxlength="40" autocomplete="off" placeholder="${ph}" value="${esc(SGA.name)}">`;
    if (ev === 'bday') body = `<h2>За кого е роденденот?</h2>${who([['girl', 'Девојче / жена'], ['boy', 'Момче / маж']])}<label for="sgage">Колку години полни? <small>· по избор</small></label><input id="sgage" class="t age" data-sgf="age" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="18" value="${esc(SGA.age)}">${name('Име', 'пр. Михаела')}`;
    else if (ev === 'first' || ev === 'christ' || ev === 'baby') body = `<h2>За кого е прославата?</h2>${who([['girl', 'Девојче'], ['boy', 'Момче'], ['neutral', 'Неутрално']])}${name('Име на бебето', 'пр. Лука')}`;
    else if (ev === 'wed') body = `<h2>Чија е прославата?</h2>${name('Имиња на младенците', 'пр. Ана & Марко')}`;
    else if (ev === 'biz') body = `<h2>Каде ќе стои декорацијата?</h2><div class="chips c3">${[['in', 'Влез'], ['win', 'Излог'], ['inside', 'Внатре']].map(([k, l]) => `<button type="button" class="chip" data-sgplace="${k}" aria-pressed="${SGA.place === k}">${l}</button>`).join('')}</div>${name('Име на бизнисот', 'пр. Кафе Роза')}`;
    else body = `<h2>За кого е прославата?</h2>${name('Име', 'пр. Михаела')}`;
    h = `${sgTop(true)}${sgDots(2)}${body}<p class="lead" style="margin-top:14px">${ev === 'biz' ? 'Секогаш може да смениш сè подоцна.' : 'Името и бројот ги ставаме во натписот. Секогаш може да ги смениш.'}</p>${sgFoot('n2', 'Следно')}`;
  } else if (SG_SCREEN === 3) {
    const rec = sgRecMix(SGA);
    const list = [rec, ...SG_COMMON.filter((n) => n !== rec)].slice(0, 8);
    h = `${sgTop(true)}${sgDots(3)}<h2>Кои бои ти се допаѓаат?</h2><p class="lead">Првата е нашиот предлог за овој повод.</p>
      <div class="mixg">${list.map((n) => `<button type="button" class="mix" data-sgmix="${esc(n)}" aria-pressed="${SGA.mix === n}"><span class="d" aria-hidden="true">${mixCols(n).slice(0, 3).map((c) => `<i style="background:${c}"></i>`).join('')}</span>${esc(n)}</button>`).join('')}
      <button type="button" class="mix auto" data-sgmix="" aria-pressed="${!SGA.mix}">✨ Изберете вие за мене</button></div>
      ${SGA.ev === 'biz' ? '' : `<label>Каде е прославата?</label><div class="seg2"><button type="button" class="chip" data-sgin="1" aria-pressed="${SGA.indoor}">Внатре</button><button type="button" class="chip" data-sgin="0" aria-pressed="${!SGA.indoor}">Надвор</button></div>`}
      <div class="foot"><button type="button" class="btn pri" data-sg="show">Покажи ми дизајни</button></div>`;
  } else {
    h = `${sgTop(true)}<p class="kick">Твоите предлози</p><h2>Избери еден и уреди го по твое</h2><p class="lead">Сè може да се смени: основа, бои, текст и додатоци.</p>
      <div class="cards" id="sgcards">${SG_LIST.map((x, i) => `<article class="sc"><button type="button" class="pv" data-sgzoom="${i}" aria-label="Зголеми: ${esc(x.title)}">${sgSvg(x.st, 'c' + SG_PAGE + i + '_')}<span class="zoom" aria-hidden="true">⤢</span></button><div class="bd"><span class="n">Предлог ${SG_PAGE * 3 + i + 1}</span><h3>${esc(x.title)}</h3><p>${esc(x.inc)}</p><button type="button" class="btn pri" data-sgpick="${i}">Уреди го</button></div></article>`).join('')}</div>
      <div class="pager" id="sgpager" aria-hidden="true">${SG_LIST.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
      <div class="more"><button type="button" class="btn" data-sg="again">↻ Сакам друго</button><button type="button" class="btn ghost" data-sg="own">Сам ќе направам</button></div>`;
  }
  el.innerHTML = `<div class="in">${h}</div>`;
  el.scrollTop = 0;
  const cards = document.getElementById('sgcards');
  if (cards) cards.addEventListener('scroll', () => { const w = cards.firstElementChild ? cards.firstElementChild.getBoundingClientRect().width + 14 : 1; const i = Math.round(cards.scrollLeft / w); document.querySelectorAll('#sgpager i').forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
}
function sgInput(e) {
  const f = e.target.dataset && e.target.dataset.sgf; if (!f) return;
  if (f === 'age') { const v = e.target.value.replace(/\D/g, '').slice(0, 2); if (v !== e.target.value) e.target.value = v; SGA.age = v; }
  else SGA[f] = e.target.value;
}
function sgShow(page) { SG_PAGE = page; SG_LIST = sgMake(page); SG_SCREEN = 4; sgRender(); }
function sgUse(i) {
  const x = SG_LIST[i]; if (!x) return;
  const n = normalize(JSON.parse(JSON.stringify(x.st)));
  if (!n) return;
  S = n; S.step = 1; GEN.key = ''; ALLDONE = true;
  ORIGIN.start = 'suggest'; ORIGIN.pick = `${x.key}#${SG_PAGE * 3 + i + 1}`; ORIGIN.snap = snap(); saveOrigin();
  closeStart(); resetVB(); render(); paint(); persist(); buzz();
  const r = document.querySelector('.right'); if (window.innerWidth >= 960 && r) r.scrollTo({ top: 0 }); else window.scrollTo({ top: 0 });
  setTimeout(() => toast('Ова е твојот дизајн. Допри било кој чекор горе за да смениш нешто.', 4200), 250);
}
function sgZoom(i) {
  const x = SG_LIST[i]; if (!x) return;
  const o = document.createElement('div'); o.id = 'sgz'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', x.title);
  o.innerHTML = `<div class="box">${sgSvg(x.st, 'z' + i + '_')}<div class="row"><button type="button" class="btn" data-z="close">Затвори</button><button type="button" class="btn pri" data-z="use">Уреди го</button></div></div>`;
  o.onclick = (e) => { const b = e.target.closest('[data-z]'); if (e.target === o || (b && b.dataset.z === 'close')) o.remove(); else if (b && b.dataset.z === 'use') { o.remove(); sgUse(i); } };
  document.body.appendChild(o);
}
function sgClick(e) {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.sgev) { SGA.ev = d.sgev; SGA.who = null; buzz(); SG_SCREEN = 2; sgRender(); return; }
  if (d.sgwho) { SGA.who = d.sgwho; buzz(); document.querySelectorAll('[data-sgwho]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sgwho === SGA.who))); return; }
  if (d.sgplace) { SGA.place = d.sgplace; SGA.indoor = d.sgplace === 'inside'; document.querySelectorAll('[data-sgplace]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sgplace === SGA.place))); return; }
  if (d.sgmix !== undefined) { SGA.mix = d.sgmix || null; buzz(); document.querySelectorAll('[data-sgmix]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.sgmix || null) === SGA.mix))); return; }
  if (d.sgin) { SGA.indoor = d.sgin === '1'; document.querySelectorAll('[data-sgin]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.sgin === '1') === SGA.indoor))); return; }
  if (d.sgpick) { sgUse(+d.sgpick); return; }
  if (d.sgzoom) { sgZoom(+d.sgzoom); return; }
  switch (d.sg) {
    case 'own': closeStart(); ORIGIN.start = 'own'; ORIGIN.pick = null; ORIGIN.snap = null; saveOrigin(); if (!ALLDONE) { S.step = 0; render(); paint(); } return;
    case 'resume': closeStart(); return;
    case 'suggest': SG_SCREEN = 1; sgRender(); return;
    case 'back': SG_SCREEN = SG_SCREEN === 4 ? 3 : Math.max(0, SG_SCREEN - 1); sgRender(); return;
    case 'n1': if (!SGA.ev) SGA.ev = 'other'; SG_SCREEN = 2; sgRender(); return;
    case 'n2': SG_SCREEN = 3; sgRender(); return;
    case 'skip': if (SG_SCREEN === 1) { SGA.ev = SGA.ev || 'other'; SG_SCREEN = 2; sgRender(); } else if (SG_SCREEN === 2) { SG_SCREEN = 3; sgRender(); } else sgShow(0); return;
    case 'show': sgShow(0); return;
    case 'again': sgShow(SG_PAGE + 1); return;
  }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('sgz')?.remove(); });

/* First visit shows the start screen; a saved draft goes straight back to the editor. Deep links:
   ?start=suggest opens the questions, ?base=ring&style=cascade opens the editor on that base. */
const HAD_DRAFT = (() => { try { return !!localStorage.getItem('dekora-designer-v5'); } catch (e) { return false; } })();
(function () {
  const qb = Q.get('base'), qs = Q.get('style');
  if (qb && BASES[qb]) {
    S.base = qb; if (qs && STYLES[qb][qs]) S.style[qb] = qs; S.step = 1; GEN.key = ''; render(); paint(); persist();
  } else if (Q.get('start') === 'suggest') openStart(1, HAD_DRAFT);
  else if (!HAD_DRAFT) openStart(0, false);
})();
