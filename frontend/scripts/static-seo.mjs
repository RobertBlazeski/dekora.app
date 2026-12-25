// robots.txt and sitemap.xml for the static (browser-rendered) shop build.
// The server-rendered shop serves these itself (src/server.ts); a static host has no server,
// so they are written as files at build time from the live catalogue. Same rules as server.ts.
//   node scripts/static-seo.mjs <output folder>      (needs SITE_URL and API_URL)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const out = process.argv[2];
const SITE_URL = (process.env.SITE_URL || 'https://dekora.mk').replace(/\/$/, '');
const API_URL = (process.env.API_URL || '').replace(/\/$/, '');
// Uploads live on the API here (no proxy in front of it), so relative photo paths point there.
const API_ORIGIN = API_URL.replace(/\/api$/, '');
const LOCALES = ['mk', 'en', 'sq'];
const NL = '\n';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const get = async (path) => {
  try {
    const r = await fetch(`${API_URL}${path}`);
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
};
const abs = (u) => (u ? (/^https?:/.test(u) ? u : `${API_ORIGIN}${u}`) : undefined);

const [products, categories, decor] = await Promise.all([get('/products'), get('/categories'), get('/decor-items')]);
if (!products.length) console.warn('static-seo: no products from the API; the sitemap has only the fixed pages');

const pages = [
  { path: '', priority: '1.0', changefreq: 'daily' },
  { path: '/shop', priority: '0.9', changefreq: 'daily' },
  ...categories.map((c) => ({ path: `/shop?category=${encodeURIComponent(c.name)}`, priority: '0.8', changefreq: 'weekly' })),
  ...products.map((p) => ({ path: `/product/${p.slug || p.id}`, priority: '0.8', changefreq: 'weekly', image: abs(p.primaryImageUrl), title: p.name })),
  { path: '/build', priority: '0.8', changefreq: 'weekly' },
  { path: '/decorations', priority: '0.8', changefreq: 'weekly' },
  ...decor.map((d) => ({ path: `/decorations/${d.slug}`, priority: '0.7', changefreq: 'monthly', image: abs(d.images?.[0]), title: d.title })),
  { path: '/decor-designer', priority: '0.6', changefreq: 'monthly' },
  { path: '/faq', priority: '0.5', changefreq: 'monthly' },
  { path: '/track', priority: '0.3', changefreq: 'yearly' },
  { path: '/terms', priority: '0.2', changefreq: 'yearly' },
  { path: '/privacy', priority: '0.2', changefreq: 'yearly' },
  { path: '/refund-policy', priority: '0.2', changefreq: 'yearly' },
];
const urls = pages.flatMap((pg) =>
  LOCALES.map((l) => {
    const alts = LOCALES.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${esc(`${SITE_URL}/${a}${pg.path}`)}"/>`).join(NL);
    const img = pg.image ? `${NL}    <image:image><image:loc>${esc(pg.image)}</image:loc>${pg.title ? `<image:title>${esc(pg.title)}</image:title>` : ''}</image:image>` : '';
    return [
      '  <url>',
      `    <loc>${esc(`${SITE_URL}/${l}${pg.path}`)}</loc>`,
      alts,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(`${SITE_URL}/mk${pg.path}`)}"/>`,
      `    <changefreq>${pg.changefreq}</changefreq>`,
      `    <priority>${pg.priority}</priority>${img}`,
      '  </url>',
    ].join(NL);
  }),
);
writeFileSync(
  join(out, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>${NL}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${NL}${urls.join(NL)}${NL}</urlset>${NL}`,
);

const privatePaths = ['cart', 'checkout', 'order-confirmed', 'profile', 'wishlist', 'login', 'signup', 'forgot-password', 'reset-password'];
const robots = ['User-agent: *', 'Allow: /', ...LOCALES.flatMap((l) => privatePaths.map((p) => `Disallow: /${l}/${p}`)), 'Disallow: /dev/', '', `Sitemap: ${SITE_URL}/sitemap.xml`, ''];
writeFileSync(join(out, 'robots.txt'), robots.join(NL));
console.log(`static-seo: sitemap with ${urls.length} addresses (${products.length} products), robots.txt`);

// ---------- link previews ----------
// Instagram, Viber, WhatsApp and Facebook read only the plain HTML file. A static host answers every
// address with the same one, so a gift sent to a friend would show just "Dekora". Each gift (and a
// few fixed pages) therefore gets its own small copy of index.html with its name, words and photo;
// the app itself is the same. A gift added later opens as before, and gets its copy at the next build.
const shell = ['index.html', 'index.csr.html'].map((f) => join(out, f)).find(existsSync);
if (shell) {
  const TEXT = Object.fromEntries(
    LOCALES.map((l) => [l, JSON.parse(readFileSync(new URL(`../projects/customer-app/src/app/i18n/translations/${l}.json`, import.meta.url), 'utf8')).ui]),
  );
  const clip = (t, n = 158) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
  const bare = readFileSync(shell, 'utf8')
    .replace(/<title>[^<]*<\/title>/, '')
    .replace(/<meta[^>]+(?:name|property)="(?:description|robots|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/g, '')
    .replace(/<link[^>]+rel="canonical"[^>]*>\s*/g, '');
  const copy = (file, l, path, { title, text, image, hide }) => {
    const m = (k, v, a = 'property') => `<meta ${a}="${k}" content="${esc(v)}">`;
    const tags = [
      `<title>${esc(title)}</title>`,
      m('description', clip(text), 'name'),
      hide ? m('robots', 'noindex, nofollow', 'name') : '',
      m('og:site_name', 'Dekora'), m('og:type', 'website'), m('og:title', title), m('og:description', clip(text)), m('og:url', `${SITE_URL}/${l}${path}`),
      m('og:image', image || `${SITE_URL}/brand/hero-valentine.jpg`), m('twitter:card', 'summary_large_image', 'name'),
    ].join('');
    const to = join(out, file);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, bare.replace(/<head([^>]*)>/, `<head$1>${tags}`).replace(/<html lang="[^"]*"/, `<html lang="${l}"`));
  };
  const say = (l, mk, en, sq) => (l === 'en' ? en : l === 'sq' ? sq : null) || mk;
  let n = 0;
  for (const l of LOCALES) {
    const t = TEXT[l];
    copy(`${l}/shop.html`, l, '/shop', { title: `${t.seo.shopTitle} | Dekora`, text: t.seo.shopDesc });
    copy(`${l}/faq.html`, l, '/faq', { title: `${t.seo.faqTitle} | Dekora`, text: t.seo.faqDesc });
    copy(`${l}/build.html`, l, '/build', { title: `${say(l, 'Составете подарок', 'Put a gift together', 'Krijoni një dhuratë')} | Dekora`, text: t.seo.homeDesc });
    for (const p of products) {
      if (!/^[\w-]+$/.test(p.slug || p.id)) continue;
      const name = say(l, p.name, p.nameEn, p.nameSq).replace(/\s+/g, ' ').trim();
      copy(`${l}/product/${p.slug || p.id}.html`, l, `/product/${p.slug || p.id}`, { title: `${name} | Dekora`, text: t.seo.productDesc.replace('{{name}}', name), image: abs(p.primaryImageUrl) });
      n++;
    }
    for (const d of decor) {
      if (!/^[\w-]+$/.test(d.slug || '')) continue;
      copy(`${l}/decorations/${d.slug}.html`, l, `/decorations/${d.slug}`, { title: `${say(l, d.title, d.titleEn, d.titleSq)} | Dekora`, text: say(l, d.description, d.descriptionEn, d.descriptionSq) || t.seo.homeDesc, image: abs(d.images?.[0]) });
      n++;
    }
  }
  // Everything else (and the front page) at least says who Dekora is.
  copy(shell.slice(out.length).replace(/^[\\/]/, ''), 'mk', '', { title: TEXT.mk.seo.homeTitle, text: TEXT.mk.seo.homeDesc });
  console.log(`static-seo: ${n} pages with their own link preview`);
}
