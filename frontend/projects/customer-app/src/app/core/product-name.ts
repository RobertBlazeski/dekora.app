import { computed, inject } from '@angular/core';
import { ProductListItem, resolveProductName } from '@dekora/shared';
import { TranslationService } from '../i18n/translation.service';
import { CatalogueStore } from './catalogue.store';

/**
 * A gift's name in the visitor's language, also where only the name written down when it was ordered
 * is known (orders, tracking): found by id, else by that name; gone from the shop, it stays as written.
 */
export function productNames(): (written: string, id?: string | null) => string {
  const catalogue = inject(CatalogueStore), tr = inject(TranslationService);
  catalogue.load();
  const byName = computed(() => {
    const m = new Map<string, ProductListItem>();
    for (const p of catalogue.products()) for (const n of [p.name, p.nameEn, p.nameSq]) if (n) m.set(n.trim().toLowerCase(), p);
    return m;
  });
  return (written, id) => {
    const p = (id && catalogue.byId().get(id)) || byName().get(written.trim().toLowerCase());
    return p ? resolveProductName(tr.currentLocale(), p) : written;
  };
}

/** Whether these words (a ribbon's text) name that person: "Ана" is in "Само за Ана", not in "Тијана". */
export function names(words: string | null | undefined, name: string): boolean {
  const n = name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !!n && !!words && new RegExp(`(^|[^\\p{L}])${n}($|[^\\p{L}])`, 'iu').test(words);
}
