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
    const cfg = JSON.parse(JSON.stringify(S));
    cfg.panel.big.img = cfg.panel.small.img = cfg.sign.img = null;
    delete cfg.form;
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
