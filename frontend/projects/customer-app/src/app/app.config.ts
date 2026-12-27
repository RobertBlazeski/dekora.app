import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { transitions } from './core/transitions';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { authInterceptor } from './core/auth/auth.interceptor';
import { apiRetryInterceptor } from './core/api-retry.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Without this, navigating to a new product from a rail at the bottom of the current
      // page leaves the scroll position where it was — the new page loads scrolled to the
      // bottom instead of the top.
      // 'enabled': a new page starts at the top, Back returns to where the visitor was.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withViewTransitions(transitions),
    ),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, apiRetryInterceptor])),
    provideClientHydration(withEventReplay()),
  ],
};
