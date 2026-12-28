import { FetchBackend, HttpBackend, HttpErrorResponse, HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable, RESPONSE_INIT, inject } from '@angular/core';
import { Observable, catchError, defer, filter, from, lastValueFrom, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

// How the shop's server (SSR) talks to the API while it builds a page. Only used on the server
// (app.config.server.ts).
//
// - Straight to the API inside the server (API_URL, e.g. http://api:8080/api) instead of out to
//   the public address and back in through Caddy.
// - The public data every visitor sees the same way (home page content, products, categories,
//   reviews, settings…) is kept for 60 seconds and shared: 20 visits at the same moment ask the
//   API once. Never anything sent with a sign-in.
// - A failed request is tried once more after a short pause; if it still fails, the last good
//   answer of the past 10 minutes is used.
// - If something is still missing, the page goes out marked "don't keep" (Cache-Control:
//   no-store) and the browser loads what's missing itself (api-retry.interceptor.ts).
// Only answers that came back whole are kept, so an incomplete page is never repeated.

const PUBLIC = environment.apiUrl.replace(/\/$/, '');
const INTERNAL = (process.env['API_URL'] || PUBLIC).replace(/\/$/, '');
// Lists, and one product or decoration by id or slug: a short API failure then uses the last good answer.
const SHARED =
  /^\/(homepage-content|products|products\/trending|products\/addons|products\/(by-slug\/)?[^/?]+|season|categories|reviews\/recent|business-rules|contact-info|shop-settings|gift-sets|delivery-cities|faq|decor-items|decor-items\/[^/?]+)(\?|$)/;
const FRESH_MS = 60_000;
const STALE_MS = 10 * 60_000;

const kept = new Map<string, { at: number; res: HttpResponse<unknown> }>();
const flying = new Map<string, Promise<HttpResponse<unknown>>>();

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The API not there (restarting) or failing: worth one more try. A 404 or 400 is an answer. */
const worthRetry = (e: unknown) => !(e instanceof HttpErrorResponse) || e.status === 0 || e.status >= 500;
/** Every page gets its own copy, so nothing a page does to the data reaches the next visitor. */
const copy = (res: HttpResponse<unknown>) => res.clone({ body: structuredClone(res.body) });

@Injectable()
export class ServerApiBackend implements HttpBackend {
  private readonly fetch = inject(FetchBackend);
  private readonly init = inject(RESPONSE_INIT, { optional: true });

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    if (!req.url.startsWith(PUBLIC + '/')) return this.fetch.handle(req);
    const path = req.url.slice(PUBLIC.length);
    const direct = req.clone({ url: INTERNAL + path });
    const shared = req.method === 'GET' && !req.headers.has('Authorization') && SHARED.test(path);
    if (shared) return defer(() => from(this.shared(req.urlWithParams, direct)));
    if (req.method !== 'GET') return this.fetch.handle(direct);
    return defer(() => from(this.once(direct).catch((e) => (worthRetry(e) ? pause(300).then(() => this.once(direct)) : Promise.reject(e))))).pipe(
      catchError((e) => {
        if (worthRetry(e)) this.incomplete();
        return throwError(() => e);
      }),
    );
  }

  private async shared(key: string, req: HttpRequest<unknown>): Promise<HttpResponse<unknown>> {
    const hit = kept.get(key);
    if (hit && Date.now() - hit.at < FRESH_MS) return copy(hit.res);
    let ask = flying.get(key);
    if (!ask) {
      ask = this.once(req)
        .catch((e) => (worthRetry(e) ? pause(300).then(() => this.once(req)) : Promise.reject(e)))
        .then((res) => {
          kept.set(key, { at: Date.now(), res });
          return res;
        })
        .finally(() => flying.delete(key));
      flying.set(key, ask);
    }
    try {
      return copy(await ask);
    } catch (e) {
      // Only for a failure: a 404 is an answer (the product is gone), never covered by an old copy.
      if (hit && worthRetry(e) && Date.now() - hit.at < STALE_MS) return copy(hit.res);
      if (worthRetry(e)) this.incomplete();
      throw e;
    }
  }

  private once(req: HttpRequest<unknown>): Promise<HttpResponse<unknown>> {
    return lastValueFrom(this.fetch.handle(req).pipe(filter((e): e is HttpResponse<unknown> => e instanceof HttpResponse)));
  }

  /** Something on this page is missing: no one (browser, proxy) may keep this copy. */
  private incomplete(): void {
    const h = this.init?.headers;
    if (h instanceof Headers) h.set('Cache-Control', 'no-store');
  }
}
