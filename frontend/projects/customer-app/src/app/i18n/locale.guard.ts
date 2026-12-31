import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { DEFAULT_LOCALE, isLocale } from './locale';
import { TranslationService } from './translation.service';

// Validates the :lang route param and puts the app into that locale. An address without a
// language keeps where it was going: dekora.mk/bouquets → /mk/bouquets (people type and share it
// like that), /p/<slug> → /mk/product/<slug>, an unknown language (/fr/shop) → /mk/shop, and the
// old „al“ → /sq/…. Never a dead end.
export const localeGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const translation = inject(TranslationService);
  const lang = route.paramMap.get('lang');

  if (!isLocale(lang)) {
    return router.parseUrl(withLocale(state.url, lang ?? ''));
  }

  if (translation.has(lang)) {
    translation.setLocale(lang);
    return true;
  }
  return translation.load(lang).then(() => {
    translation.setLocale(lang);
    return true;
  });
};

/** Where an address without a (known) language should go. */
export function withLocale(url: string, first: string): string {
  const rest = url.replace(/^\/[^/?#]*/, '');
  if (first === 'p') return `/${DEFAULT_LOCALE}/product${rest}`;
  if (/^[a-z]{2}$/i.test(first)) return `/${first.toLowerCase() === 'al' ? 'sq' : DEFAULT_LOCALE}${rest}`;
  return `/${DEFAULT_LOCALE}${url.startsWith('/') ? url : '/' + url}`;
}
