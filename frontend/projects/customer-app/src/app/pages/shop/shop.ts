import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Category, ProductListItem, resolveAssetUrl, resolveProductName } from '@dekora/shared';
import { EmText, ProductCard } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { SeoService } from '../../core/seo.service';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../home/home';

type SortKey = 'popular' | 'priceAsc' | 'priceDesc';
const PAGE = 12;

/** Shop (prototype Shop.dc.html): eyebrow + big title, search, underline tabs, 2-col grid, show more. */
@Component({
  selector: 'app-shop',
  imports: [TranslatePipe, ProductCard, EmText],
  templateUrl: './shop.html',
  styleUrl: './shop.scss',
})
export class Shop {
  private readonly productsApi = inject(ProductsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly translation = inject(TranslationService);
  protected readonly wishlist = inject(WishlistService);
  protected readonly dmUrl = INSTAGRAM_DM_URL;

  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly category = computed(() => this.query().get('category') ?? '');
  protected readonly q = computed(() => this.query().get('q') ?? '');

  protected readonly categories = signal<Category[]>([]);
  protected readonly tabs = computed(() => {
    const c = this.categories();
    return [...c.filter((x) => x.isProductType), ...c.filter((x) => !x.isProductType)];
  });
  protected readonly current = computed(() => this.categories().find((c) => c.name === this.category()) ?? null);

  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly sort = signal<SortKey>('popular');
  protected readonly shown = signal(PAGE);
  /** Bumps on every filter change so the cards replay their staggered rise. */
  protected readonly gen = signal(0);

  protected readonly sorted = computed(() => {
    const list = [...this.products()];
    switch (this.sort()) {
      case 'priceAsc':
        return list.sort((a, b) => a.lowestPrice - b.lowestPrice);
      case 'priceDesc':
        return list.sort((a, b) => b.lowestPrice - a.lowestPrice);
      default:
        // Popular: in stock first, then featured/trending, keeping the server's order otherwise.
        return list
          .map((p, i) => ({ p, i, s: (p.soldOut ? 100 : 0) - (p.isFeatured ? 2 : 0) - (p.isTrending ? 1 : 0) }))
          .sort((a, b) => a.s - b.s || a.i - b.i)
          .map((x) => x.p);
    }
  });
  protected readonly visible = computed(() => this.sorted().slice(0, this.shown()));

  protected readonly title = computed(() => {
    const c = this.current();
    if (c) return resolveProductName(this.translation.currentLocale(), c);
    if (this.q()) return this.translation.translate('ui.shop.resultsFor', { term: this.q() });
    return this.translation.translate('ui.shop.allTitle');
  });

  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly seo = inject(SeoService);

  constructor() {
    // Each category is its own page for Google ("Букети | Dekora"); search results aren't indexed.
    effect(() => {
      const c = this.current();
      const name = c ? resolveProductName(this.translation.currentLocale(), c) : null;
      const t = (k: string, p?: Record<string, string>) => this.translation.translate(k, p);
      this.seo.set({
        title: name ?? t('ui.seo.shopTitle'),
        description: name ? t('ui.seo.categoryDesc', { cat: name }) : t('ui.seo.shopDesc'),
        path: 'shop',
        query: c ? `?category=${encodeURIComponent(c.name)}` : '',
        noindex: !!this.q(),
        jsonLd: this.seo.breadcrumbLd([
          { name: 'Dekora', path: '' },
          { name: t('ui.seo.shopTitle'), path: 'shop' },
          ...(c && name ? [{ name, path: `shop?category=${encodeURIComponent(c.name)}` }] : []),
        ]),
      });
    });
    inject(CategoriesApi)
      .getAll()
      .subscribe({ next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)), error: () => {} });

    effect(() => {
      const category = this.category();
      const search = this.q();
      this.loading.set(true);
      this.shown.set(PAGE);
      this.productsApi.getAll({ search: search || undefined, category: category || undefined }).subscribe({
        next: (p) => {
          this.products.set(p);
          this.loading.set(false);
          this.gen.update((g) => g + 1);
        },
        error: () => this.loading.set(false),
      });
    });
  }

  protected pick(c: Category | null): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: c?.name ?? null, q: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected onSearch(e: Event): void {
    const value = (e.target as HTMLInputElement).value;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { q: value.trim() || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }, 300);
  }

  protected onSort(e: Event): void {
    this.sort.set((e.target as HTMLSelectElement).value as SortKey);
  }

  protected catName(c: Category): string {
    return resolveProductName(this.translation.currentLocale(), c);
  }
  protected name(p: ProductListItem): string {
    return resolveProductName(this.translation.currentLocale(), p);
  }
  protected img(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url);
  }
  protected link(p: ProductListItem): (string | number)[] {
    return ['/', this.translation.currentLocale(), 'product', p.slug || p.id];
  }
  protected price(p: ProductListItem): string {
    return this.translation.translate('ui.common.fromPrice', { price: formatDen(p.lowestPrice) });
  }
  protected oldPrice(p: ProductListItem): string | null {
    return p.isDiscounted && p.basePrice > p.lowestPrice
      ? this.translation.translate('ui.common.price', { price: formatDen(p.basePrice) })
      : null;
  }
  protected tag(p: ProductListItem): string | null {
    if (p.isDiscounted && p.discountPercent) return `−${p.discountPercent}%`;
    if (p.isFeatured) return this.translation.translate('ui.common.bestseller');
    if (p.isTrending) return this.translation.translate('ui.shop.trending');
    return null;
  }
  protected delay(i: number): string {
    return (i % PAGE) * 45 + 'ms';
  }
}
