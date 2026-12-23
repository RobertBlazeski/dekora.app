// Cloudflare Pages: photos at https://dekora.mk/uploads/... are fetched once from the API and then
// kept in Cloudflare's cache near the visitor (a photo's file name never changes its content).
// API_URL is the same Pages environment variable the build uses (…/api).
export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const origin = String(env.API_URL || 'https://dekora-api.onrender.com/api').replace(/\/api\/?$/, '');
  const cache = caches.default;
  const key = new Request(url.toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;

  const res = await fetch(`${origin}${url.pathname}${url.search}`, { cf: { cacheEverything: true, cacheTtl: 31536000 } });
  if (!res.ok) return new Response(res.status === 404 ? 'Not found' : 'Error', { status: res.status });
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  out.headers.delete('Set-Cookie');
  waitUntil(cache.put(key, out.clone()));
  return out;
}
