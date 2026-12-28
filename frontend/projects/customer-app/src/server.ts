import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

// ---------- SEO: sitemap.xml and robots.txt ----------
// SITE_URL = the public shop address; API_URL = where this server can reach the API.
const SITE_URL = (process.env['SITE_URL'] || 'https://dekora.mk').replace(/\/$/, '');
const API_URL = (process.env['API_URL'] || 'http://localhost:5297/api').replace(/\/$/, '');
const LOCALES = ['mk', 'en', 'sq'];

/** The last sitemap built with every API answer in it, and when. */
let sitemapCache: { xml: string; at: number } | null = null;
/** Did every API call of the last build answer? A broken build is never kept. */
let sitemapWhole = true;

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function buildSitemap(): Promise<string> {
  sitemapWhole = true;
  const get = async <T>(path: string): Promise<T[]> => {
    try {
      const r = await fetch(`${API_URL}${path}`);
      if (r.ok) return (await r.json()) as T[];
    } catch {
      /* counted below */
    }
    sitemapWhole = false;
    return [];
  };
  const [products, categories, decor] = await Promise.all([
    get<{ id: string; slug?: string | null; primaryImageUrl?: string | null; name: string; kind?: string | null; soldOut?: boolean }>('/products'),
    get<{ name: string; isProductType?: boolean; productCount?: number }>('/categories'),
    get<{ slug: string; title: string; images: string[] }>('/decor-items'),
  ]);
  const abs = (u?: string | null) => (u ? (/^https?:/.test(u) ? u : `${SITE_URL}${u}`) : undefined);
  const pages: { path: string; priority: string; changefreq: string; image?: string; title?: string }[] = [
    { path: '', priority: '1.0', changefreq: 'daily' },
    { path: '/shop', priority: '0.9', changefreq: 'daily' },
    // The same address as each page's canonical: types are ?type=, occasions ?category=.
    // Мечиња and Букети have their own pages (/teddies, /bouquets), listed below; a category with
    // no products yet (Балони) isn't offered in the shop, so it isn't listed either.
    ...categories
      .filter((c) => c.productCount !== 0 && !(c.isProductType && (c.name === 'Мечиња' || c.name === 'Букети')))
      .map((c) => ({ path: `/shop?${c.isProductType ? 'type' : 'category'}=${encodeURIComponent(c.name)}`, priority: '0.8', changefreq: 'weekly' })),
    // Teddies open on the teddy page (core/teddy.guard.ts), so their own addresses only redirect.
    ...products.filter((p) => p.kind !== 'bear' || p.soldOut).map((p) => ({
      path: `/product/${p.slug || p.id}`,
      priority: '0.8',
      changefreq: 'weekly',
      // Uploads are served from the shop's own address (Caddy proxies /uploads to the API).
      image: p.primaryImageUrl ? (/^https?:/.test(p.primaryImageUrl) ? p.primaryImageUrl : `${SITE_URL}${p.primaryImageUrl}`) : undefined,
      title: p.name,
    })),
    { path: '/build', priority: '0.8', changefreq: 'weekly' },
    { path: '/teddies', priority: '0.8', changefreq: 'weekly' },
    { path: '/bouquets', priority: '0.9', changefreq: 'weekly' },
    { path: '/about', priority: '0.6', changefreq: 'monthly' },
    { path: '/personalizirani-podaroci', priority: '0.8', changefreq: 'weekly' },
    { path: '/decorations', priority: '0.8', changefreq: 'weekly' },
    ...decor.map((d) => ({ path: `/decorations/${d.slug}`, priority: '0.7', changefreq: 'monthly', image: abs(d.images[0]), title: d.title })),
    { path: '/decor-designer', priority: '0.6', changefreq: 'monthly' },
    { path: '/faq', priority: '0.5', changefreq: 'monthly' },
    { path: '/track', priority: '0.3', changefreq: 'yearly' },
    { path: '/terms', priority: '0.2', changefreq: 'yearly' },
    { path: '/privacy', priority: '0.2', changefreq: 'yearly' },
    { path: '/refund-policy', priority: '0.2', changefreq: 'yearly' },
  ];
  const urls = pages.flatMap((pg) =>
    LOCALES.map((l) => {
      const alts = LOCALES.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${xmlEscape(`${SITE_URL}/${a}${pg.path}`)}"/>`).join(String.fromCharCode(10));
      const img = pg.image
        ? `
    <image:image><image:loc>${xmlEscape(pg.image)}</image:loc>${pg.title ? `<image:title>${xmlEscape(pg.title)}</image:title>` : ''}</image:image>`
        : '';
      return `  <url>
    <loc>${xmlEscape(`${SITE_URL}/${l}${pg.path}`)}</loc>
${alts}
    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(`${SITE_URL}/mk${pg.path}`)}"/>
    <changefreq>${pg.changefreq}</changefreq>
    <priority>${pg.priority}</priority>${img}
  </url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join(String.fromCharCode(10))}
</urlset>
`;
}

app.get('/sitemap.xml', async (_req, res) => {
  // Rebuilt at most once an hour so new products appear without a deploy. A build where any
  // API call failed is not kept: the last good one is served, and the next request tries again.
  if (!sitemapCache || Date.now() - sitemapCache.at > 3_600_000) {
    const xml = await buildSitemap();
    if (sitemapWhole) sitemapCache = { xml, at: Date.now() };
    else if (!sitemapCache) {
      res.type('application/xml').set('Cache-Control', 'no-store').send(xml);
      return;
    }
  }
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(sitemapCache.xml);
});

app.get('/robots.txt', (_req, res) => {
  const privatePaths = ['cart', 'checkout', 'order-confirmed', 'profile', 'wishlist', 'login', 'signup', 'forgot-password', 'reset-password'];
  const lines = ['User-agent: *', 'Allow: /', ...LOCALES.flatMap((l) => privatePaths.map((p) => `Disallow: /${l}/${p}`)), 'Disallow: /dev/', '', `Sitemap: ${SITE_URL}/sitemap.xml`, ''];
  res.type('text/plain').send(lines.join(String.fromCharCode(10)));
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
