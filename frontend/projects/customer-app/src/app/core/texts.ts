import { Signal, computed, inject } from '@angular/core';
import { Locale } from '../i18n/locale';
import { TranslationService } from '../i18n/translation.service';

/** Texts that live next to the page that uses them, in the three languages of the shop. */
export function texts<T>(all: Record<Locale, T>): Signal<T> {
  const locale = inject(TranslationService).currentLocale;
  return computed(() => all[locale()]);
}
/** "За {name}" with the name put in. */
export const fill = (s: string, v: Record<string, string | number>): string =>
  Object.entries(v).reduce((r, [k, x]) => r.replaceAll(`{${k}}`, String(x)).replaceAll(`{${k}+}`, accusative(String(x))), s);

/** Albanian "për Blertën", "për Erionin", "për Besnikun": `{name+}` in a text. Anything that isn't one plain Latin name stays as written. */
export function accusative(n: string): string {
  const w = n.trim();
  if (!/^[A-ZÇËa-zçë]{2,}$/.test(w)) return n;
  if (/[ij]a$/i.test(w)) return w;
  if (/a$/i.test(w)) return w.slice(0, -1) + 'ën';
  if (/[eëoui]$/i.test(w)) return w + 'n';
  return w + (/[kgh]$/i.test(w) ? 'un' : 'in');
}
