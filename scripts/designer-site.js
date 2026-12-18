/* ---------- Dekora website: API connection (added to the approved prototype by build-designer.py) ---------- */
(function () {
  for (const id of ['brandLink', 'homeLink']) { const a = document.getElementById(id); if (a) a.href = '/' + LANG; }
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
      city: F.city === 'Друг град' ? (F.cityOther || '').trim() || F.city : F.city,
      contactVia: F.contact || 'phone',
      instagram: F.contact === 'ig' ? cleanIg(F.ig) : null,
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


/* ---------- Contact: how the customer wants to be reached ---------- */
const CONTACT_LABEL = { phone: 'Повик', viber: 'Viber', wa: 'WhatsApp', ig: 'Instagram' };
let SHOP_PHONE = '078 296 443', SHOP_IG = 'dekora.mk';
if (API) {
  fetch(API + '/contact-info').then((r) => (r.ok ? r.json() : null)).then((c) => {
    if (!c) return;
    if (Array.isArray(c.phoneNumbers) && c.phoneNumbers[0]) SHOP_PHONE = c.phoneNumbers[0];
    if (c.instagramHandle) SHOP_IG = String(c.instagramHandle).replace(/^@/, '');
  }).catch(() => {});
}
const intlPhone = (p) => '389' + String(p).replace(/\D/g, '').replace(/^389/, '').replace(/^0/, '');
const cleanIg = (h) => String(h || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');

document.getElementById('panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-contact]');
  if (!b) return;
  S.form.contact = b.dataset.contact;
  buzz(); render(); persist();
  if (S.form.contact === 'ig') setTimeout(() => document.getElementById('fig')?.focus(), 60);
});

// The brief names the real city and how to reach the customer.
const protoSummary = summaryText;
summaryText = function () {
  const F = S.form;
  let t = protoSummary();
  if (F.city === 'Друг град' && (F.cityOther || '').trim()) t = t.replace(', Друг град', ', ' + F.cityOther.trim());
  const c = F.contact || 'phone';
  t += `\n• Контакт: ${CONTACT_LABEL[c]}${c === 'ig' && F.ig ? ' @' + cleanIg(F.ig) : ''}`;
  return t;
};

/* ---------- After sending: what happens next, and a one-tap way to write to us first ---------- */
function showSent(ref) {
  const F = S.form, c = F.contact || 'phone';
  // Written out by hand: not every phone/browser ships Macedonian date names.
  const MK_DAYS = ['недела', 'понеделник', 'вторник', 'среда', 'четврток', 'петок', 'сабота'];
  const MK_MONTHS = ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'];
  const dd = F.date ? new Date(F.date + 'T12:00') : null;
  const when = dd ? `${MK_DAYS[dd.getDay()]}, ${dd.getDate()} ${MK_MONTHS[dd.getMonth()]}` : '';
  const msg = `Здраво Dekora! Го испратив барањето ${ref} за декорација${when ? ' на ' + when : ''}${F.city ? ' (' + (F.city === 'Друг град' ? (F.cityOther || '').trim() : F.city) + ')' : ''}. Моето име е ${F.name.trim()}.`;
  const reach = { phone: `ќе ти се јавиме на ${esc(F.phone.trim())}`, viber: `ќе ти пишеме на Viber (${esc(F.phone.trim())})`, wa: `ќе ти пишеме на WhatsApp (${esc(F.phone.trim())})`, ig: `ќе ти пишеме на Instagram (@${esc(cleanIg(F.ig))})` }[c];
  const wa = `https://wa.me/${intlPhone(SHOP_PHONE)}?text=${encodeURIComponent(msg)}`;
  const vb = `viber://chat?number=%2B${intlPhone(SHOP_PHONE)}`;
  const o = document.createElement('div');
  o.className = 'sent';
  o.innerHTML = `<div class="sent-box" role="dialog" aria-modal="true" aria-labelledby="sentT">
    <div class="sent-ok" aria-hidden="true"><i class="sb"></i><i class="sb"></i><i class="sb"></i><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>
    <h2 id="sentT">Барањето е испратено!</h2>
    <p class="sent-ref">Број на барањето <b>${esc(ref)}</b></p>
    <ol class="sent-steps">
      <li><b>Го проверуваме датумот</b><span>дали сме слободни${when ? ' на ' + esc(when) : ''}.</span></li>
      <li><b>Во рок од 24 часа ${reach}</b><span>со цената и деталите.</span></li>
      <li><b>Потврдуваш и ние доаѓаме</b><span>плаќаш на денот, во готово.</span></li>
    </ol>
    <p class="sent-fast">Сакаш побрзо? Пиши ни прв, пораката е подготвена:</p>
    <div class="sent-ch">
      <button type="button" class="btn pri" data-sent="ig"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>Instagram</button>
      <a class="btn" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>
      <a class="btn" href="${vb}" data-sent="vb">Viber</a>
    </div>
    <div class="sent-more">
      <button type="button" class="btn ghost" data-sent="save">Зачувај слика од дизајнот</button>
      <a class="btn ghost" href="/${LANG}" target="_top">Назад во Dekora</a>
    </div></div>`;
  o.onclick = async (e) => {
    const b = e.target.closest('[data-sent]');
    if (b && b.dataset.sent === 'save') { savePng(); return; }
    if (b && (b.dataset.sent === 'ig' || b.dataset.sent === 'vb')) {
      try { await navigator.clipboard.writeText(msg); } catch (err) {}
      if (b.dataset.sent === 'ig') {
        toast('Пораката е копирана, залепи ја во Instagram', 3200);
        setTimeout(() => window.open(`https://ig.me/m/${SHOP_IG}`, '_blank', 'noopener'), 500);
      } else toast('Пораката е копирана, залепи ја во Viber', 3200);
      return;
    }
    if (e.target === o) o.remove();
  };
  document.body.appendChild(o);
  try { localStorage.removeItem('dekora-designer-v5'); } catch (e) {}
  try { sessionStorage.removeItem('dekora-origin'); } catch (e) {}
}

/* ---------- Dekora look on top of the prototype ---------- */
const SITE_CSS = `
header.top{gap:10px;background:rgba(247,241,234,.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
header.top .home{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px 0 10px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:13px;font-weight:600;text-decoration:none;flex:none}
header.top .home:hover{border-color:var(--bur);color:var(--bur)}
header.top .brand{display:block;line-height:0;flex:none}
header.top .brand img{height:26px;width:auto;display:block}
header.top .sub{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:15px;color:var(--mut);padding-left:12px;border-left:1px solid var(--line);margin-left:2px;white-space:nowrap}
@media(max-width:600px){header.top .home{width:40px;padding:0;justify-content:center}header.top .home span{display:none}header.top .brand img{height:22px}header.top .sub{display:none}}
.toast{background:var(--card);color:var(--ink);border:1px solid var(--line);border-left:4px solid var(--bur);border-radius:14px;padding:12px 16px;box-shadow:0 16px 36px -14px rgba(43,30,33,.35);font-weight:600;line-height:1.4;max-width:min(440px,92vw)}
.coach{background:var(--card);color:var(--ink);border:1px solid var(--line);box-shadow:0 18px 40px -16px rgba(43,30,33,.4);border-radius:18px;padding:14px 16px 12px}
.coach:before{background:var(--card);border-left:1px solid var(--line);border-top:1px solid var(--line)}
.coach .ic{vertical-align:-4px;margin-right:2px}
.coach b{color:var(--bur)}
.coach button{background:var(--bur);color:#F7F1EA;min-height:40px;padding:8px 18px}
.quick button{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--bur);font-size:12.5px;font-weight:600}
.sec h2{position:relative}
.sec>h2:first-child::after{content:'';display:block;width:56px;height:10px;margin-top:8px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 10'%3E%3Cpath d='M0 5h20M36 5h20' stroke='%23C9A36A' stroke-width='1'/%3E%3Cpath d='M28 5c-3-4-7-4-6 0 1 3 5 2 6 0 1 2 5 3 6 0 1-4-3-4-6 0z' fill='%238E1330'/%3E%3C/svg%3E") no-repeat}
.stage{background:radial-gradient(120% 80% at 50% 30%,#F4ECE3 0%,#EFE6DC 55%,#E9DED2 100%)}
@media(min-width:960px){.right{background:linear-gradient(180deg,#FBF7F2,#F7F1EA 40%);border-left:1px solid var(--line)}.stage{box-shadow:0 30px 60px -40px rgba(43,30,33,.45)}}
.sent{position:fixed;inset:0;z-index:50;background:rgba(43,30,33,.72);display:grid;place-items:center;padding:16px;overflow-y:auto}
.sent-box{background:var(--card);border-radius:24px;padding:26px 20px 18px;max-width:440px;width:100%;box-shadow:0 30px 60px -30px rgba(0,0,0,.5)}
.sent-ok{width:60px;height:60px;margin:0 auto 12px;border-radius:50%;background:var(--bur);color:#F7F1EA;display:grid;place-items:center;box-shadow:0 0 0 8px var(--blush)}
.sent-box h2{text-align:center;font-size:27px;margin:0 0 4px}
.sent-ref{text-align:center;margin:0 0 16px;font-size:14px;color:var(--mut)}.sent-ref b{color:var(--ink);letter-spacing:.04em}
.sent-steps{list-style:none;margin:0 0 16px;padding:0;counter-reset:s}
.sent-steps li{position:relative;padding:0 0 12px 40px;counter-increment:s;font-size:14px;line-height:1.4}
.sent-steps li::before{content:counter(s);position:absolute;left:0;top:0;width:26px;height:26px;border-radius:50%;background:var(--blush);color:var(--bur);font-weight:700;font-size:13px;display:grid;place-items:center}
.sent-steps li:not(:last-child)::after{content:'';position:absolute;left:12.5px;top:28px;bottom:2px;width:1px;background:var(--line)}
.sent-steps b{display:block}.sent-steps span{color:var(--mut)}
.sent-fast{margin:0 0 8px;font-size:13.5px;font-weight:600}
.sent-ch{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:8px}
.sent-ch .btn{min-height:46px;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;color:inherit;font-size:14px}
.sent-ch .btn.pri{color:#fff}
.sent-more{display:grid;gap:4px;margin-top:12px}
.sent-more .btn{min-height:44px;text-decoration:none;color:var(--bur);display:inline-flex;align-items:center;justify-content:center}
`;
(function () { const st = document.createElement('style'); st.textContent = SITE_CSS; document.head.appendChild(st); })();

/* ---------- Start screen: "Предлози за мене" or "Сам ќе направам" (handoff §2b) ---------- */
// Where the design came from (sent with the request so the owner can see which suggestions work).
const ORIGIN = (() => { try { return JSON.parse(sessionStorage.getItem('dekora-origin')) || { start: 'own', pick: null, snap: null }; } catch (e) { return { start: 'own', pick: null, snap: null }; } })();
function saveOrigin() { try { sessionStorage.setItem('dekora-origin', JSON.stringify(ORIGIN)); } catch (e) {} }
var ALLDONE = false; // var: the step chips read it while the page boots

const SG_EVENTS = [
  ['bday', 'Роденден'], ['first', 'Прв роденден'], ['christ', 'Крштевка'], ['wed', 'Свадба / веридба'],
  ['baby', 'Бебешка забава'], ['grad', 'Матура'], ['biz', 'Отворање / бизнис'], ['other', 'Друго'],
];
// Line drawings in the Dekora style (burgundy hairline, rounded ends) instead of emoji.
const SG_IC = {
  bday: '<path d="M4 20.5h16M5.5 20.5v-6.2c0-1 .8-1.8 1.8-1.8h9.4c1 0 1.8.8 1.8 1.8v6.2"/><path d="M5.5 16c1.4 1.1 2.8 1.1 4.2 0s2.8-1.1 4.2 0 2.8 1.1 4.6 0"/><path d="M12 12.5V9"/><path d="M12 9c-1.1-.9-1.2-2.2 0-3.8 1.2 1.6 1.1 2.9 0 3.8z"/>',
  first: '<path d="M12 2.8c2.9 0 4.8 2.3 4.8 5.1 0 3.2-2.4 6.1-4.8 6.1S7.2 11.1 7.2 7.9c0-2.8 1.9-5.1 4.8-5.1z"/><path d="M11.2 14l.8 1.2.8-1.2M12 15.2c0 2.2-1.6 2.8-1 6"/><path d="M10.9 6.2l1.4-1V11"/>',
  christ: '<path d="M3.5 12.5c3.2.2 5.2-1 6.6-3.3C11.6 6.6 13.6 5 16.3 5c1.4 0 2.4.6 2.9 1.5l2.1.6-2 1.2c-.1 4.6-3.3 8.2-8 8.2H8.6L5.5 19.5V16c-1.3-.8-2-2.1-2-3.5z"/><path d="M9.5 12.5c1.6-.3 3-1.2 3.8-2.7"/><circle cx="16.6" cy="7.4" r=".7" fill="currentColor" stroke="none"/>',
  wed: '<circle cx="9" cy="14.5" r="5"/><circle cx="15" cy="14.5" r="5"/><path d="M10.6 4.8L12 3.2l1.4 1.6L12 6.6z"/>',
  baby: '<path d="M4.5 10.5h15a7.5 7.5 0 0 1-15 0z"/><path d="M12 10.5V3.2a7.3 7.3 0 0 1 7.5 7.3"/><circle cx="8" cy="20.3" r="1.4"/><circle cx="16" cy="20.3" r="1.4"/><path d="M2.5 7.5h2l1 3"/>',
  grad: '<path d="M2.5 9.3L12 5.5l9.5 3.8L12 13z"/><path d="M6.5 11v4.2c0 1.5 2.5 2.8 5.5 2.8s5.5-1.3 5.5-2.8V11"/><path d="M21.5 9.3v5.2"/>',
  biz: '<path d="M4.5 11v9.5h15V11"/><path d="M3 10.5L5 4h14l2 6.5"/><path d="M3 10.5c0 1.4 1.3 2.3 3 2.3s3-.9 3-2.3c0 1.4 1.3 2.3 3 2.3s3-.9 3-2.3c0 1.4 1.3 2.3 3 2.3s3-.9 3-2.3"/><path d="M10 20.5V16h4v4.5"/>',
  other: '<path d="M11 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z"/><path d="M18.5 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  suggest: '<path d="M4 20L15 9"/><path d="M13.5 7.5l3 3"/><path d="M17 2.5l.8 2.2 2.2.8-2.2.8L17 8.5l-.8-2.2-2.2-.8 2.2-.8z"/><path d="M8 4l.5 1.4L10 6l-1.5.5L8 8l-.5-1.5L6 6l1.5-.6z"/><path d="M19.5 13l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>',
  own: '<path d="M4 20.5l1-4.5L16.3 4.7a2 2 0 0 1 2.9 0l.1.1a2 2 0 0 1 0 2.9L8 19z"/><path d="M14.5 6.5l3 3"/><path d="M4 20.5h7"/>',
};
const SG_OCC = new Set(['bday', 'first', 'christ', 'wed', 'baby', 'grad', 'biz', 'other']);
// Occasion icons are the drawn Dekora set (white line art, used as a mask so they take the text colour).
const sgIcon = (k, size = 24) => SG_OCC.has(k) ? `<i class="oi" style="--oi:url(/brand/occasions/${k}.png);width:${size + 4}px;height:${size + 4}px" aria-hidden="true"></i>` : `<svg class="sgi" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SG_IC[k] || ''}</svg>`;
const SG_FORM_EV = { bday: 'Роденден', first: 'Прв роденден', christ: 'Крштевка', wed: 'Свадба', baby: 'Бебешка забава', grad: 'Матура', biz: 'Отворање / бизнис', other: 'Друго' };
const SG_PH = { girl: 'Михаела', boy: 'Марко', neutral: 'Лука', couple: 'Ана & Марко' };
const SG_COMMON = ['Пудра', 'Нуд и злато', 'Бордо и злато', 'Бебе сина', 'Корал и бела', 'Жалфија и крем', 'Шампањ', 'Розево злато', 'Морнарско', 'Девојче', 'Момче', 'Матура'];
const mixCols = (n) => ((MIXES.find((m) => m[0] === n) || MIXES[0])[1]).slice();
const SGA = { ev: null, who: null, age: '', name: '', mix: null, cols: [], indoor: true, place: 'in' };
const SG_OWN = '__own';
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
  let o = sgOrderRaw(A);
  // Satin and watercolour bows read as girly: never offer them for a boy, a neutral baby, matura or a business.
  const kidEv = ['bday', 'first', 'christ', 'baby'].includes(A.ev);
  if (A.who === 'boy' || A.who === 'neutral' || (kidEv && !A.who) || A.ev === 'grad' || A.ev === 'biz') {
    o = o.filter((k) => !SG_GIRLY.has(k));
    if (A.ev !== 'biz') for (const k of ['arch1Corner', 'signCorners', 'ringCloth', 'signGreen', 'arch2Texts', 'mirrorText']) if (o.length < 6 && !o.includes(k)) o.push(k);
  }
  return o;
}
const SG_GIRLY = new Set(['arch1Bow', 'signBow', 'signFirst']);
function sgOrderRaw(A) {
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
  st.cols = A.mix === SG_OWN && A.cols && A.cols.length ? A.cols.slice(0, 4) : mixCols(A.mix && A.mix !== SG_OWN ? A.mix : sgRecMix(A));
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
#sg .top .brand{line-height:0}#sg .top .brand img{height:24px;width:auto}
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
#sg .choice .em{flex:none;width:50px;height:50px;border-radius:16px;display:grid;place-items:center;background:var(--blush);color:var(--bur)}
#sg .choice b{display:block;font-size:17px}
#sg .choice span{font-size:13.5px;color:var(--mut)}
#sg .choice.pri{background:var(--bur);border-color:var(--bur);color:#F7F1EA}
#sg .choice.pri span{color:rgba(247,241,234,.85)}
#sg .choice.pri .em{background:rgba(255,255,255,.14);color:#F7F1EA}
#sg .choice .go{margin-left:auto;font-size:20px;opacity:.8}
#sg .resume{display:block;margin:0 auto;border:0;background:none;color:var(--bur);font-weight:600;font-size:14px;min-height:44px;text-decoration:underline;text-underline-offset:3px}
#sg .fine{margin-top:auto;padding:16px 0 max(18px,env(safe-area-inset-bottom));text-align:center;font-size:12.5px;color:var(--mut)}
#sg .chips{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#sg .chips.c3{grid-template-columns:repeat(3,1fr)}
#sg .chip{min-height:58px;border-radius:16px;border:1px solid var(--line);background:var(--card);font-weight:600;font-size:15px;display:flex;align-items:center;gap:10px;padding:8px 12px;text-align:left;transition:background .15s,border-color .15s}
#sg .chips.c3 .chip,#sg .seg2 .chip{justify-content:center;text-align:center;padding:8px}
#sg .chip[aria-pressed="true"]{border-color:var(--bur);background:var(--bur);color:#F7F1EA}
#sg .chip .e{flex:none;width:38px;height:38px;border-radius:12px;background:var(--blush);color:var(--bur);display:grid;place-items:center;transition:background .15s,color .15s}
#sg .chip[aria-pressed="true"] .e{background:rgba(255,255,255,.16);color:#F7F1EA}
#sg .mix.auto .oi{color:var(--bur)}
#sg .oi{display:inline-block;flex:none;background:currentColor;-webkit-mask:var(--oi) center/contain no-repeat;mask:var(--oi) center/contain no-repeat}
#sg .mix.auto{grid-column:auto}
#sg .mix .rb{background:conic-gradient(#EBC2C5,#F2D16B,#8FAE8B,#7FB3E0,#C8A2C8,#EBC2C5)!important}
#sg .pick{margin-top:12px;border:1px solid var(--line);border-radius:20px;background:var(--card);padding:14px;box-shadow:0 10px 26px -20px rgba(43,30,33,.5)}
#sg .pk-top{position:sticky;top:0;z-index:2;background:var(--card);margin:-14px -14px 0;padding:14px 14px 6px;border-radius:20px 20px 0 0;box-shadow:0 10px 12px -12px rgba(43,30,33,.25)}
#sg .pk-h{display:flex;justify-content:space-between;align-items:baseline;font-size:15px}#sg .pk-h span{font-size:13px;color:var(--mut)}
#sg .pk-sel{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px;min-height:40px;align-items:center}
#sg .pk-empty{font-size:13px;color:var(--mut)}
#sg .pk-chip{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 10px 0 6px;border-radius:20px;border:1px solid var(--line);background:var(--bg);font-size:13px;font-weight:600;color:var(--ink)}
#sg .pk-chip i{width:24px;height:24px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
#sg .pk-chip svg{color:var(--mut)}
#sg .pk-g{margin:12px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut);font-weight:700}
#sg .pk-row{display:flex;flex-wrap:wrap;gap:6px}
#sg .sw{width:40px;height:40px;border-radius:50%;border:2px solid var(--card);box-shadow:0 0 0 1px var(--line),inset 0 -6px 10px rgba(0,0,0,.08),inset 0 5px 8px rgba(255,255,255,.35);position:relative;padding:0}
#sg .sw[aria-pressed="true"]{box-shadow:0 0 0 2.5px var(--bur),inset 0 -6px 10px rgba(0,0,0,.08)}
#sg .sw[aria-pressed="true"]::after{content:"";position:absolute;inset:0;margin:auto;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px var(--bur)}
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
#sg .sc .acts{margin-top:auto;display:grid;gap:8px}
#sg .sc .btn{min-height:48px;border-radius:14px;width:100%}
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
  return `<div class="top">${back ? '<button type="button" class="back" data-sg="back" aria-label="Назад"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' : `<a class="back" href="/${LANG}" target="_top" aria-label="Назад на почетната страница"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>`}<a class="brand" href="/${LANG}" target="_top" aria-label="Dekora"><img src="/brand/dekora_word.svg" alt="Dekora" width="97" height="30"></a><span class="sp"></span><button type="button" class="own" data-sg="own">Сам ќе направам</button></div>`;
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
      <button type="button" class="choice pri" data-sg="suggest"><span class="em">${sgIcon('suggest', 26)}</span><span><b>Предлози за мене</b><span>Одговори на 3 прашања и добиј 3 готови дизајни</span></span><span class="go" aria-hidden="true">→</span></button>
      <button type="button" class="choice" data-sg="own"><span class="em">${sgIcon('own', 26)}</span><span><b>Сам ќе направам</b><span>Избери сè чекор по чекор</span></span><span class="go" aria-hidden="true">→</span></button>
      ${SG_RESUME ? '<button type="button" class="resume" data-sg="resume">Продолжи го претходниот дизајн</button>' : ''}
      <p class="fine">Трае околу 2 минути · Без плаќање однапред</p>`;
  } else if (SG_SCREEN === 1) {
    h = `${sgTop(true)}${sgDots(1)}<h2>Каков е поводот?</h2><p class="lead">Ќе ти предложиме дизајни што одат со него.</p>
      <div class="chips">${SG_EVENTS.map(([k, l]) => `<button type="button" class="chip" data-sgev="${k}" aria-pressed="${SGA.ev === k}"><span class="e">${sgIcon(k)}</span>${l}</button>`).join('')}</div>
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
      <button type="button" class="mix own${SGA.mix === SG_OWN ? ' open' : ''}" data-sgmix="${SG_OWN}" aria-pressed="${SGA.mix === SG_OWN}" aria-expanded="${SGA.mix === SG_OWN}"><span class="d" aria-hidden="true">${SGA.cols.length ? SGA.cols.map((c) => `<i style="background:${c}"></i>`).join('') : '<i class="rb"></i>'}</span>Мои бои</button>
      <button type="button" class="mix auto" data-sgmix="" aria-pressed="${!SGA.mix}">${sgIcon('other', 20)} Изберете вие</button></div>
      ${SGA.mix === SG_OWN ? sgPicker() : ''}
      ${SGA.ev === 'biz' ? '' : `<label>Каде е прославата?</label><div class="seg2"><button type="button" class="chip" data-sgin="1" aria-pressed="${SGA.indoor}">Внатре</button><button type="button" class="chip" data-sgin="0" aria-pressed="${!SGA.indoor}">Надвор</button></div>`}
      <div class="foot"><button type="button" class="btn pri" data-sg="show">Покажи ми дизајни</button></div>`;
  } else {
    h = `${sgTop(true)}<p class="kick">Твоите предлози</p><h2>Избери еден и уреди го по твое</h2><p class="lead">Сè може да се смени: основа, бои, текст и додатоци.</p>${SG_FROM_EDIT ? '<button type="button" class="resume" data-sg="resume">Врати се на мојот дизајн</button>' : ''}
      <div class="cards" id="sgcards">${SG_LIST.map((x, i) => `<article class="sc"><button type="button" class="pv" data-sgzoom="${i}" aria-label="Зголеми: ${esc(x.title)}">${sgSvg(x.st, 'c' + SG_PAGE + i + '_')}<span class="zoom" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span></button><div class="bd"><span class="n">Предлог ${SG_PAGE * 3 + i + 1}</span><h3>${esc(x.title)}</h3><p>${esc(x.inc)}</p><div class="acts"><button type="button" class="btn pri" data-sgreq="${i}">Побарај го овој дизајн</button><button type="button" class="btn" data-sgpick="${i}">Уреди го</button></div></div></article>`).join('')}</div>
      <div class="pager" id="sgpager" aria-hidden="true">${SG_LIST.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
      <div class="more"><button type="button" class="btn" data-sg="again"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px;margin-right:6px"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4.5h-4.5"/></svg>Сакам други</button><button type="button" class="btn ghost" data-sg="own">Сам ќе направам</button></div>`;
  }
  el.innerHTML = `<div class="in">${h}</div>`;
  el.scrollTop = 0;
  const cards = document.getElementById('sgcards');
  if (cards) cards.addEventListener('scroll', () => { const w = cards.firstElementChild ? cards.firstElementChild.getBoundingClientRect().width + 14 : 1; const i = Math.round(cards.scrollLeft / w); document.querySelectorAll('#sgpager i').forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
}
function sgPicker() {
  const sel = SGA.cols;
  return `<div class="pick" id="sgpick"><div class="pk-top"><div class="pk-h"><b>Избери до 4 бои</b><span>${sel.length}/4</span></div>
    <div class="pk-sel">${sel.length ? sel.map((c, i) => `<button type="button" class="pk-chip" data-sgrm="${i}" aria-label="Отстрани ${esc(sgColName(c))}"><i style="background:${c}"></i>${esc(sgColName(c))}<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>`).join('') : '<span class="pk-empty">Допри боја подолу. Првата е главната боја.</span>'}</div></div>
    ${COLGROUPS.map(([g, cs]) => `<p class="pk-g">${esc(g)}</p><div class="pk-row">${cs.map(([n, c]) => `<button type="button" class="sw" data-sgcol="${c}" aria-pressed="${sel.includes(c)}" aria-label="${esc(n)}" title="${esc(n)}" style="background:${c}"></button>`).join('')}</div>`).join('')}</div>`;
}
const sgColName = (c) => (COLS.find((x) => x[1] === c) || ['Боја'])[0];
function sgPickRefresh() {
  const p = document.getElementById('sgpick'); if (!p) return;
  const tmp = document.createElement('div'); tmp.innerHTML = sgPicker(); p.replaceWith(tmp.firstElementChild);
  const own = document.querySelector('.mix.own .d'); if (own) own.innerHTML = SGA.cols.length ? SGA.cols.map((c) => `<i style="background:${c}"></i>`).join('') : '<i class="rb"></i>';
}
function sgInput(e) {
  const f = e.target.dataset && e.target.dataset.sgf; if (!f) return;
  if (f === 'age') { const v = e.target.value.replace(/\D/g, '').slice(0, 2); if (v !== e.target.value) e.target.value = v; SGA.age = v; }
  else SGA[f] = e.target.value;
}
function sgShow(page) { SG_PAGE = page; SG_LIST = sgMake(page); SG_SCREEN = 4; sgRender(); }
function sgUse(i, toRequest) {
  const x = SG_LIST[i]; if (!x) return;
  const n = normalize(JSON.parse(JSON.stringify(x.st)));
  if (!n) return;
  S = n; S.step = 1; GEN.key = ''; ALLDONE = true;
  ORIGIN.start = 'suggest'; ORIGIN.pick = `${x.key}#${SG_PAGE * 3 + i + 1}`; ORIGIN.snap = snap(); saveOrigin();
  closeStart(); resetVB(); render(); paint(); persist(); buzz();
  const r = document.querySelector('.right'); if (window.innerWidth >= 960 && r) r.scrollTo({ top: 0 }); else window.scrollTo({ top: 0 });
  SG_FROM_EDIT = false; sgHomeLink();
  if (toRequest) { go(STEPS.length - 1); setTimeout(() => toast('Уште датумот и контактот. Дизајнот може да го смениш и подоцна.', 4200), 250); return; }
  setTimeout(() => toast('Ова е твојот дизајн. Допри било кој чекор горе за да смениш нешто.', 4200), 250);
}
// After picking a suggestion, the top-left button leads back to the suggestions instead of the shop.
let SG_FROM_EDIT = false;
function sgHomeLink() {
  const a = document.getElementById('homeLink'); if (!a) return;
  const back = SG_LIST.length > 0 && ORIGIN.start === 'suggest';
  a.setAttribute('aria-label', back ? 'Назад на предлозите' : 'Назад на почетната страница');
  const t = a.querySelector('span'); if (t) t.textContent = back ? 'Предлози' : 'Почетна';
  if (!a.dataset.sgBound) {
    a.dataset.sgBound = '1';
    a.addEventListener('click', (e) => {
      if (!(SG_LIST.length > 0 && ORIGIN.start === 'suggest') || document.getElementById('sg')) return;
      e.preventDefault(); SG_FROM_EDIT = true; openStart(4);
    });
  }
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
  if (d.sgmix !== undefined) {
    const wasOwn = SGA.mix === SG_OWN;
    SGA.mix = d.sgmix || null; buzz();
    if (wasOwn !== (SGA.mix === SG_OWN)) { const y = document.getElementById('sg').scrollTop; sgRender(); document.getElementById('sg').scrollTop = y; if (SGA.mix === SG_OWN) document.getElementById('sgpick')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    document.querySelectorAll('[data-sgmix]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.sgmix || null) === SGA.mix))); return;
  }
  if (d.sgcol) {
    const c = d.sgcol, i = SGA.cols.indexOf(c);
    if (i >= 0) SGA.cols.splice(i, 1); else if (SGA.cols.length >= 4) { toast('Најмногу 4 бои. Отстрани една за да додадеш друга.'); return; } else SGA.cols.push(c);
    buzz(); sgPickRefresh(); return;
  }
  if (d.sgrm !== undefined) { SGA.cols.splice(+d.sgrm, 1); buzz(); sgPickRefresh(); return; }
  if (d.sgin) { SGA.indoor = d.sgin === '1'; document.querySelectorAll('[data-sgin]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.sgin === '1') === SGA.indoor))); return; }
  if (d.sgpick) { sgUse(+d.sgpick); return; }
  if (d.sgreq) { sgUse(+d.sgreq, true); return; }
  if (d.sgzoom) { sgZoom(+d.sgzoom); return; }
  switch (d.sg) {
    case 'own': closeStart(); ORIGIN.start = 'own'; ORIGIN.pick = null; ORIGIN.snap = null; saveOrigin(); if (!ALLDONE) { S.step = 0; render(); paint(); } return;
    case 'resume': SG_FROM_EDIT = false; closeStart(); return;
    case 'suggest': SG_SCREEN = 1; sgRender(); return;
    case 'back': SG_FROM_EDIT = false; SG_SCREEN = SG_SCREEN === 4 ? 3 : Math.max(0, SG_SCREEN - 1); sgRender(); return;
    case 'n1': if (!SGA.ev) SGA.ev = 'other'; SG_SCREEN = 2; sgRender(); return;
    case 'n2': SG_SCREEN = 3; sgRender(); return;
    case 'skip': if (SG_SCREEN === 1) { SGA.ev = SGA.ev || 'other'; SG_SCREEN = 2; sgRender(); } else if (SG_SCREEN === 2) { SG_SCREEN = 3; sgRender(); } else sgShow(0); return;
    case 'show': if (SGA.mix === SG_OWN && !SGA.cols.length) { toast('Избери барем една боја или „Изберете вие“.'); document.getElementById('sgpick')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } sgShow(0); return;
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

// City names stay Macedonian (they match the owner's list); English and Albanian pages show them
// in Latin letters, with the Albanian names people in Tetovo use.
const CITY_NAMES = {
  Тетово: ['Tetovo', 'Tetovë'], Гостивар: ['Gostivar', 'Gostivar'], Скопје: ['Skopje', 'Shkup'], Кичево: ['Kičevo', 'Kërçovë'],
  Струга: ['Struga', 'Strugë'], Дебар: ['Debar', 'Dibër'], Охрид: ['Ohrid', 'Ohër'], Куманово: ['Kumanovo', 'Kumanovë'],
  Битола: ['Bitola', 'Manastir'], Велес: ['Veles', 'Veles'], Прилеп: ['Prilep', 'Prilep'], Штип: ['Štip', 'Shtip'],
  Струмица: ['Strumica', 'Strumicë'], Кавадарци: ['Kavadarci', 'Kavadar'], Кочани: ['Kočani', 'Koçan'], Маврово: ['Mavrovo', 'Mavrovë'],
};
const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ѓ: 'gj', е: 'e', ж: 'ž', з: 'z', ѕ: 'dz', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ќ: 'kj', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š' };
function cityLabel(c) {
  if (LANG === 'mk' || !c) return c;
  const known = CITY_NAMES[c];
  if (known) return known[LANG === 'sq' ? 1 : 0];
  return c.replace(/[\u0400-\u04FF]/g, (ch) => { const l = LAT[ch.toLowerCase()]; return l === undefined ? ch : ch === ch.toLowerCase() ? l : l[0].toUpperCase() + l.slice(1); });
}

// ---- motion: screens slide in only when they change, taps answer, the picked design settles in,
// and the sent dialog draws its tick. Only transform-type properties and opacity move; the page's
// reduced-motion rule switches all of it off.
const MOTION_CSS = `
@keyframes dkIn{from{opacity:0;translate:0 14px}to{opacity:1;translate:0 0}}
@keyframes dkFade{from{opacity:0}to{opacity:1}}
@keyframes dkDeal{from{opacity:0;translate:0 46px}to{opacity:1;translate:0 0}}
@keyframes dkFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes dkPop{0%{scale:.92}60%{scale:1.04}100%{scale:1}}
@keyframes dkDot{from{transform:scaleX(.36)}to{transform:none}}
@keyframes dkShine{0%{transform:translateX(-120%)}35%,100%{transform:translateX(120%)}}
@keyframes dkSettle{from{opacity:0;scale:.95}to{opacity:1;scale:1}}
@keyframes dkBox{from{opacity:0;translate:0 24px;scale:.96}to{opacity:1;translate:0 0;scale:1}}
@keyframes dkPopIn{from{opacity:0;scale:.3}to{opacity:1;scale:1}}
@keyframes dkDraw{from{stroke-dashoffset:24}to{stroke-dashoffset:0}}
@keyframes dkRing{0%{opacity:.9;scale:.8}100%{opacity:0;scale:1.6}}
@keyframes dkUp{0%{opacity:0;translate:0 0}15%{opacity:1}100%{opacity:0;translate:var(--x) -96px}}
#sg .in.enter>*{animation:dkIn .5s cubic-bezier(.2,.8,.2,1) both}
#sg .in.enter>*:nth-child(2){animation-delay:.04s}#sg .in.enter>*:nth-child(3){animation-delay:.08s}
#sg .in.enter>*:nth-child(4){animation-delay:.12s}#sg .in.enter>*:nth-child(5){animation-delay:.16s}
#sg .in.enter>*:nth-child(6){animation-delay:.2s}#sg .in.enter>*:nth-child(n+7){animation-delay:.24s}
#sg .in.enter.back>*{animation:dkFade .3s ease both;animation-delay:0s}
#sg .in.enter>.top{animation:none}
#sg .in .fan,#sg .in.enter>.fan{animation:dkFloat 6s ease-in-out 1.3s infinite}
#sg .in.enter .fan .pv{animation:dkDeal .7s cubic-bezier(.2,.8,.2,1) both}
#sg .in.enter .fan .p1{animation-delay:.05s}#sg .in.enter .fan .p2{animation-delay:.15s}#sg .in.enter .fan .p0{animation-delay:.28s}
#sg .in.enter:not(.back) .dots i.on:not(:has(+ i.on)){transform-origin:left center;animation:dkDot .45s cubic-bezier(.2,.8,.2,1) .1s both}
#sg .in.enter .sc{animation:dkIn .6s cubic-bezier(.2,.8,.2,1) both}
#sg .in.enter .sc:nth-child(1){animation-delay:.14s}#sg .in.enter .sc:nth-child(2){animation-delay:.26s}#sg .in.enter .sc:nth-child(3){animation-delay:.38s}
#sg .pop{animation:dkPop .38s cubic-bezier(.34,1.56,.64,1)}
#sg .choice.pri{position:relative;overflow:hidden}
#sg .choice.pri::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.2) 50%,transparent 65%);transform:translateX(-120%);animation:dkShine 5.5s ease-in-out 1.6s infinite;pointer-events:none}
#panel.step-in>*{animation:dkIn .45s cubic-bezier(.2,.8,.2,1) both}
#panel.step-in>*:nth-child(2){animation-delay:.05s}#panel.step-in>*:nth-child(n+3){animation-delay:.1s}
html.dk-arrive .stage{animation:dkSettle .8s cubic-bezier(.2,.8,.2,1) both}
html.dk-arrive #panel>*{animation:dkIn .6s cubic-bezier(.2,.8,.2,1) .2s both}
.sent{animation:dkFade .3s ease both}
.sent-box{animation:dkBox .55s cubic-bezier(.2,.8,.2,1) .05s both}
.sent-ok{position:relative;animation:dkPopIn .6s cubic-bezier(.34,1.56,.64,1) .25s both}
.sent-ok::after{content:'';position:absolute;inset:-8px;border-radius:50%;border:2px solid var(--blush);opacity:0;animation:dkRing 1s ease-out .6s}
.sent-ok path{stroke-dasharray:24;animation:dkDraw .45s ease-out .65s both}
.sent-ok .sb{position:absolute;left:calc(50% - 6px);top:-4px;width:12px;height:15px;border-radius:50% 50% 50% 50%/45% 45% 55% 55%;opacity:0;animation:dkUp 2.2s ease-out .9s both}
.sent-ok .sb:nth-child(1){--x:-26px;background:#E7B3BC}
.sent-ok .sb:nth-child(2){--x:4px;background:#C9A36A;animation-delay:1.05s;width:10px;height:13px}
.sent-ok .sb:nth-child(3){--x:28px;background:var(--bur);animation-delay:1.2s}
.sent-steps li{animation:dkIn .5s cubic-bezier(.2,.8,.2,1) both}
.sent-steps li:nth-child(1){animation-delay:.5s}.sent-steps li:nth-child(2){animation-delay:.6s}.sent-steps li:nth-child(3){animation-delay:.7s}
@media(prefers-reduced-motion:reduce){#sg *,#panel *,.stage,.sent,.sent *{animation:none!important}}
`;
(function () { const st = document.createElement('style'); st.textContent = MOTION_CSS; document.head.appendChild(st); })();

let SG_SHOWN = -1, SG_TAP = null;
// The tapped option is re-drawn with the whole screen, so remember it and let the new one answer.
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('#sg [aria-pressed]');
  const a = b && [...b.attributes].find((x) => x.name.startsWith('data-sg'));
  SG_TAP = a ? [a.name, a.value] : null;
  setTimeout(() => { SG_TAP = null; }, 0);
}, true);
function sgMotion() {
  const inEl = document.querySelector('#sg .in');
  if (!inEl) return;
  if (SG_SCREEN !== SG_SHOWN) {
    inEl.classList.add('enter');
    if (SG_SHOWN >= 0 && SG_SCREEN < SG_SHOWN) inEl.classList.add('back');
  }
  SG_SHOWN = SG_SCREEN;
  if (SG_TAP) {
    const t = [...document.querySelectorAll(`#sg [${SG_TAP[0]}]`)].find((x) => x.getAttribute(SG_TAP[0]) === SG_TAP[1]);
    if (t) t.classList.add('pop');
  }
}
const sgRenderPlain = sgRender;
sgRender = function () { sgRenderPlain(); sgMotion(); };
const closeStartPlain = closeStart;
closeStart = function () { SG_SHOWN = -1; closeStartPlain(); };
const sgUsePlain = sgUse;
sgUse = function (i, toRequest) {
  sgUsePlain(i, toRequest);
  const h = document.documentElement;
  h.classList.add('dk-arrive');
  setTimeout(() => h.classList.remove('dk-arrive'), 1200);
};
const goPlain = go;
go = function (i) {
  const was = S.step;
  const r = goPlain.apply(this, arguments);
  const p = document.getElementById('panel');
  if (p && S.step !== was) {
    p.classList.remove('step-in'); void p.offsetWidth; p.classList.add('step-in');
    clearTimeout(go.t); go.t = setTimeout(() => p.classList.remove('step-in'), 700);
  }
  return r;
};
// The start screen may already be on the page before this part runs.
if (document.querySelector('#sg .in')) sgMotion();

