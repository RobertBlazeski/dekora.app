import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, throwError } from 'rxjs';

/** The last change that didn't go through, shown as one bar at the top until it is closed. */
@Injectable({ providedIn: 'root' })
export class SaveErrors {
  readonly message = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string): void {
    this.message.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(null), 8000);
  }
  dismiss(): void {
    clearTimeout(this.timer);
    this.message.set(null);
  }
}

// Saving, deleting or reordering that fails must never look like it worked: many buttons only
// update the list on success, so without this a failed tap simply did nothing. Reading (GET),
// logging in again (401) and form checks the page explains itself (400/422) are left to the page.
const QUIET = ['/translate', '/suggestions', '/auth/'];
export const saveErrorsInterceptor: HttpInterceptorFn = (req, next) => {
  const errors = inject(SaveErrors);
  if (req.method === 'GET' || QUIET.some((q) => req.url.includes(q))) return next(req);
  return next(req).pipe(
    catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse && ![400, 401, 422].includes(e.status)) {
        const server = typeof e.error?.message === 'string' ? e.error.message : null;
        errors.show(
          e.status === 0
            ? 'Not saved: no connection. Check the internet and try again.'
            : e.status === 403
              ? 'Not saved: your account can’t change this.'
              : e.status === 404
                ? 'Not saved: this was already removed. Refresh the page.'
                : server
                  ? `Not saved: ${server}`
                  : 'Not saved: something went wrong on the server. Try again in a minute.',
        );
      }
      return throwError(() => e);
    }),
  );
};
