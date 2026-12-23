// UploadsController returns image URLs relative to the API's origin ("/uploads/xxx.jpg"), not
// under "/api" — so it can't just be appended to apiUrl. This resolves one against whichever
// app is calling it, by stripping the trailing "/api" off that app's own apiUrl to recover the
// shared origin (see Caddyfile — both /api/* and /uploads/* proxy to the same API container).
//
// Photos come in sizes (ImagesController: ?w=320|640|1080|1600, WebP): pages ask for the width
// they show, never the 2048px original. An app may also load photos from its own address (the
// shop on dekora.mk, where Cloudflare caches them) — see configureImages.

let imageOrigin: string | null = null;
let defaultWidth: number | null = null;

/** Call once at start-up: where photos load from (null = the API) and the usual width asked for. */
export function configureImages(opts: { origin?: string | null; defaultWidth?: number | null }): void {
  imageOrigin = opts.origin ?? null;
  defaultWidth = opts.defaultWidth ?? null;
}

export const IMAGE_WIDTHS = [320, 640, 1080, 1600] as const;

export function resolveAssetUrl(apiUrl: string, url: string | null | undefined, width?: number | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;

  const path = url.startsWith('/') ? url : `/${url}`;
  const isUpload = path.startsWith('/uploads/');
  const origin = isUpload && imageOrigin !== null ? imageOrigin : apiUrl.replace(/\/api\/?$/, '');
  const w = width === undefined ? defaultWidth : width;
  const sized = isUpload && w && !path.includes('?') ? `${path}?w=${w}` : path;
  return `${origin}${sized}`;
}

/** "…?w=640 640w, …?w=1080 1080w, …" for an <img srcset>, or null for a non-upload address. */
export function assetSrcset(apiUrl: string, url: string | null | undefined, widths: readonly number[] = IMAGE_WIDTHS): string | null {
  if (!url || /^https?:\/\//i.test(url) || !url.replace(/^\//, '').startsWith('uploads/')) return null;
  return widths.map((w) => `${resolveAssetUrl(apiUrl, url, w)} ${w}w`).join(', ');
}
