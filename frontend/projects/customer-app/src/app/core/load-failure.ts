import { HttpErrorResponse } from '@angular/common/http';
import { RESPONSE_INIT, inject } from '@angular/core';

/** The API answered "there is no such thing": the only failure that may become a "not found" page. */
export const isMissing = (e: unknown): boolean => e instanceof HttpErrorResponse && e.status === 404;

/**
 * What a page that loads one item tells the visitor and Google when that load fails.
 * Call in an injection context (a constructor or field).
 * - `missing()`: HTTP 404, so the address leaves Google for good.
 * - `unavailable()`: HTTP 503 with Retry-After and no copy kept. Google comes back later and
 *   the page keeps its place (a short API restart must never look like a missing product).
 */
export function loadFailure() {
  const init = inject(RESPONSE_INIT, { optional: true });
  const headers = () => (init?.headers instanceof Headers ? init.headers : null);
  return {
    missing(): void {
      if (init) init.status = 404;
    },
    unavailable(): void {
      if (!init) return;
      init.status = 503;
      headers()?.set('Retry-After', '120');
      headers()?.set('Cache-Control', 'no-store');
    },
  };
}
