import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { DEFAULT_LOCALE, Locale } from './locale';
import mk from './translations/mk.json';

type Dictionary = Record<string, unknown>;

// Macedonian (also the fallback for a missing text) comes with the app; the other two are fetched
// only by who reads them, so nobody downloads three languages to see one.
const DICTIONARIES: Partial<Record<Locale, Dictionary>> = { mk };
const FETCH: Partial<Record<Locale, () => Promise<{ default: Dictionary }>>> = {
  en: () => import('./translations/en.json'),
  sq: () => import('./translations/sq.json'),
};

const waiting: Partial<Record<Locale, Promise<void>>> = {};
function fetchLanguage(locale: Locale): Promise<void> {
  if (DICTIONARIES[locale]) return Promise.resolve();
  return (waiting[locale] ??= FETCH[locale]!().then(
    (m) => void (DICTIONARIES[locale] = m.default),
    () => void delete waiting[locale],
  ));
}
// The address already says which language is needed: ask for it at once, while the app is starting,
// so an Albanian or English page doesn't wait for one more round trip.
if (typeof location !== 'undefined') {
  const first = /^\/(en|sq)(?:\/|$)/.exec(location.pathname)?.[1] as Locale | undefined;
  if (first) void fetchLanguage(first);
}

// Translates static UI chrome (nav, headings, buttons) only. Product Name/Description come
// straight from the API untouched — the owner writes them once, in one language, and they
// display the same regardless of the selected UI language.
@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly document = inject(DOCUMENT);
  private readonly locale = signal<Locale>(DEFAULT_LOCALE);

  readonly currentLocale = this.locale.asReadonly();

  constructor() {
    // Runs during SSR too — DOCUMENT is the server's virtual document there, so the
    // rendered HTML already carries the correct lang attribute for crawlers.
    effect(() => {
      this.document.documentElement.lang = this.locale();
    });
  }

  /** True when the language can be shown at once; otherwise wait for load(). */
  has(locale: Locale): boolean {
    return !!DICTIONARIES[locale];
  }
  /** Fetch a language. When that fails (no signal) the page still opens, in Macedonian. */
  load(locale: Locale): Promise<void> {
    return fetchLanguage(locale);
  }
  setLocale(locale: Locale): void {
    this.locale.set(locale);
  }

  translate(key: string, params?: Record<string, string | number>): string {
    // Singular: "1 оценка", not "1 оценки". A key may have a "<key>_one" twin used when n/count is 1.
    const one = params && (Number(params['n']) === 1 || Number(params['count']) === 1);
    const value =
      (one ? this.lookup(DICTIONARIES[this.locale()] ?? mk, key + '_one') : undefined) ??
      this.lookup(DICTIONARIES[this.locale()] ?? mk, key) ??
      this.lookup(mk, key);

    if (typeof value !== 'string') return key;
    if (!params) return value;

    return Object.entries(params).reduce(
      (result, [paramKey, paramValue]) => result.replaceAll(`{{${paramKey}}}`, String(paramValue)),
      value,
    );
  }

  private lookup(dictionary: Dictionary, key: string): unknown {
    return key.split('.').reduce<unknown>((node, segment) => {
      if (node && typeof node === 'object' && segment in (node as Dictionary)) {
        return (node as Dictionary)[segment];
      }
      return undefined;
    }, dictionary);
  }
}
