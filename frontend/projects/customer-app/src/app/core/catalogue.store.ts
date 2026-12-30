import { Injectable, computed, inject, signal } from '@angular/core';
import { Category, ProductListItem, Thing } from '@dekora/shared';
import { CategoriesApi } from './api/categories.api';
import { ProductsApi } from './api/products.api';

/**
 * The whole (small) catalogue, loaded once when something first needs it: instant search, matching
 * and "what goes with this" all think over the same list. Refreshed after five minutes.
 */
@Injectable({ providedIn: 'root' })
export class CatalogueStore {
  private readonly productsApi = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly list = signal<ProductListItem[]>([]);
  private readonly cats = signal<Category[]>([]);
  private at = 0;

  readonly products = this.list.asReadonly();
  readonly categories = this.cats.asReadonly();
  readonly occasions = computed(() => this.cats().filter((c) => !c.isProductType).map((c) => c.name));
  readonly byId = computed(() => new Map(this.list().map((p) => [p.id, p])));

  load(): void {
    if (Date.now() - this.at < 300_000) return;
    this.at = Date.now();
    this.productsApi.getAll().subscribe({ next: (p) => this.list.set(p), error: () => (this.at = 0) });
    if (!this.cats().length) this.categoriesApi.getAll().subscribe({ next: (c) => this.cats.set(c), error: () => {} });
  }

  /** The bag's lines as things to match: one per product, at the price that was chosen. */
  things(lines: readonly { productId: string; unitPrice: number; design?: string | null; designTone?: string | null }[]): Thing[] {
    const seen = new Map<string, Thing>();
    for (const l of lines) {
      // A bouquet made in the builder isn't in the list: it is a bouquet of roses in the colour of its first roses,
      // so the bag suggests what goes with that (a teddy, sweets) and never a second bouquet.
      if (l.design) {
        if (!seen.has(l.productId)) seen.set(l.productId, { id: l.productId, name: 'Букет рози', lowestPrice: l.unitPrice, categories: ['Букети'] as never, kind: 'bouquet', colorFamily: l.designTone ?? null });
        continue;
      }
      const p = this.byId().get(l.productId);
      if (p && !seen.has(p.id)) seen.set(p.id, { ...p, lowestPrice: l.unitPrice });
    }
    return [...seen.values()];
  }
}
