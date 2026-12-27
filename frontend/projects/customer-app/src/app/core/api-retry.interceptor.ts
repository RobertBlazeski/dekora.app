import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { PLATFORM_ID, inject } from '@angular/core';
import { retry, throwError, timer } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * In the browser, a read from the API that fails because the API is away for a moment (a restart,
 * a dropped connection) is tried again after 1 and then 3 seconds, so a page never stays empty
 * for want of one answer. A real answer (404, 400…) is not retried. On the server this is done
 * by ServerApiBackend.
 */
export const apiRetryInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || req.method !== 'GET' || !req.url.startsWith(environment.apiUrl)) return next(req);
  return next(req).pipe(
    retry({
      count: 2,
      delay: (e: unknown, n: number) =>
        e instanceof HttpErrorResponse && (e.status === 0 || e.status >= 500) ? timer(n === 1 ? 1000 : 3000) : throwError(() => e),
    }),
  );
};
