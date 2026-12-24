import { Component, DestroyRef, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { Category, ProductListItem, resolveAssetUrl, resolveProductName } from '@dekora/shared';
import { BottomSheet, EmText, ProductCard } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { SeoService } from '../../core/seo.service';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../home/home';
import { GiftSets } from '../../components/gift-sets/gift-sets';
import { isDecorQuery } from '../../core/decor-query';

type SortKey = 'rec' | 'asc' | 'desc' | 'new';
type PriceKey = '' | 'u1000' | 'u600' | '600-1000' | '1000-2500' | '2500+';
const PAGE = 16;
/** The colour dots of a family card. */
const HEX: Record<string, string> = {
  red: '#B3212F', pink: '#F2A7B8', gold: '#C9A24A', beige: '#D9C3A5', cream: '#F3EBDD', brown: '#8A5A3B', blue: '#8DB6E0',
};
/** The price sheet, dearest first. */
export const PRICE_BANDS: { key: Exclude<PriceKey, ''>; min: number; max: number }[] = [
  { key: '2500+', min: 2500.01, max: Infinity },
  { key: '1000-2500', min: 1000, max: 2500 },
  { key: 'u1000', min: 0, max: 999.99 },
];
/** Older links (?price=u600) still filter. */
const OLD_BANDS: typeof PRICE_BANDS = [
  { key: 'u600', min: 0, max: 599.99 },
  { key: '600-1000', min: 600, max: 999.99 },
];

/**
 * Where the visitor was, so Back from a product lands on the same card with the same products
 * loaded (not at the top with the list loading again).
 */
let memory: { url: string; y: number; shown: number; all: ProductListItem[]; cats: Category[] } | null = null;

/** A shop card: one product, or a family (the same teddy in several colours) as one. */
export interface ShopCard {
  p: ProductListItem;
  name: string;
  price: number;
  range: boolean;
  swatches: string[];
  members: number;
  /** Members on sale now (not sold out): the card says "−10%" or "до −20%". */
  avail: number;
  saleMin: number;
  saleMax: number;
}

/**
 * The recommended order: the owner's picks first, then 1.000–2.500 ден, above 2.500, 600–999,
 * below 600; dearer first inside each; never more than two of the same kind in a row; sold out last.
 */
export function recommended(list: ProductListItem[], pins: string[]): ProductListItem[] {
  const kindOf = (p: ProductListItem) => p.kind ?? p.categories[0] ?? '';
  // The picks keep their order, but never two of a kind side by side (six teddies picked in a row).
  const picks = pins.map((id) => list.find((p) => p.id === id)).filter((p): p is ProductListItem => !!p && !p.soldOut);
  const pinned: ProductListItem[] = [];
  while (picks.length) {
    const last = pinned.length ? kindOf(pinned[pinned.length - 1]) : null;
    const i = Math.max(0, picks.findIndex((p) => kindOf(p) !== last));
    pinned.push(picks.splice(i, 1)[0]);
  }
  const pinIds = new Set(pinned.map((p) => p.id));
  const band = (n: number) => (n >= 1000 && n <= 2500 ? 0 : n > 2500 ? 1 : n >= 600 ? 2 : 3);
  const rest = list
    .filter((p) => !pinIds.has(p.id) && !p.soldOut)
    .sort((a, b) => band(a.lowestPrice) - band(b.lowestPrice) || b.lowestPrice - a.lowestPrice);
  // At most two of a kind in a row: take the next one that breaks a run of two.
  const mixed: ProductListItem[] = [];
  const kind = (p: ProductListItem) => p.kind ?? p.categories[0] ?? '';
  while (rest.length) {
    const n = mixed.length;
    const run = n >= 2 && kind(mixed[n - 1]) === kind(mixed[n - 2]) ? kind(mixed[n - 1]) : null;
    const i = run === null ? 0 : Math.max(0, rest.findIndex((p) => kind(p) !== run));
    mixed.push(rest.splice(i, 1)[0]);
  }
  return [...pinned, ...mixed, ...list.filter((p) => p.soldOut)];
}

/** The kind most of a list is (teddies on Мечиња, bouquets on Букети), when it's most of it. */
export function mainKind(list: ProductListItem[]): string | null {
  const n = new Map<string, number>();
  for (const p of list) if (p.kind) n.set(p.kind, (n.get(p.kind) ?? 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] >= list.length * 0.4 && top[1] < list.length ? top[0] : null;
}

function topPicks(all: ProductListItem[]): string[] {
  return all.filter((p) => p.isTrending).sort((a, b) => (a.trendingOrder ?? 999) - (b.trendingOrder ?? 999)).map((p) => p.id).slice(0, 5);
}

/**
 * A category without the owner's own picks: the gifts made for it first. One whose name says the
 * occasion ("Букет за роденден" in Роденден), then the owner's top picks that belong to fewer
 * occasions (a teddy tagged with every occasion doesn't open each of them).
 */
export function madeFor(list: ProductListItem[], category: string, occasions: string[]): string[] {
  const word = category.toLowerCase().replace(/^ден(от)? на /, '').slice(0, 6);
  const occ = (p: ProductListItem) => p.categories.filter((c) => occasions.includes(c)).length;
  const named = (p: ProductListItem) => (word.length >= 4 && p.name.toLowerCase().includes(word) ? 1 : 0);
  return list
    .filter((p) => !p.soldOut && (named(p) || p.isTrending))
    .sort((a, b) => named(b) - named(a) || occ(a) - occ(b) || (a.trendingOrder ?? 999) - (b.trendingOrder ?? 999))
    .map((p) => p.id)
    .slice(0, 5);
}

/** Families become one card, where the first member stood. */
export function toCards(list: ProductListItem[], locale: string, collapse: boolean): ShopCard[] {
  const cards: ShopCard[] = [];
  const byFamily = new Map<string, ShopCard>();
  const label = (p: ProductListItem) =>
    (locale === 'en' ? p.familyLabelEn : locale === 'sq' ? p.familyLabelSq : p.familyLabel) ?? p.familyLabel ?? resolveProductName(locale, p);
  for (const p of list) {
    const key = collapse ? p.familyKey : null;
    const fam = key ? byFamily.get(key) : undefined;
    if (fam) {
      fam.members++;
      if (!p.soldOut) {
        fam.avail++;
        const d = p.isDiscounted ? p.discountPercent ?? 0 : 0;
        fam.saleMax = Math.max(fam.saleMax, d);
        fam.saleMin = Math.min(fam.saleMin, d);
        const hex = HEX[p.colorFamily ?? ''];
        if (hex && !fam.swatches.includes(hex)) fam.swatches.push(hex);
        if (p.lowestPrice !== fam.price) fam.range = true;
        fam.price = Math.min(fam.price, p.lowestPrice);
      }
      continue;
    }
    const card: ShopCard = {
      p,
      name: resolveProductName(locale, p),
      price: p.lowestPrice,
      range: !!p.hasPriceRange,
      swatches: HEX[p.colorFamily ?? ''] ? [HEX[p.colorFamily!]] : [],
      members: 1,
      avail: p.soldOut ? 0 : 1,
      saleMin: p.isDiscounted ? p.discountPercent ?? 0 : 0,
      saleMax: p.isDiscounted ? p.discountPercent ?? 0 : 0,
    };
    if (key) {
      byFamily.set(key, card);
      card.name = label(p);
    }
    cards.push(card);
  }
  for (const c of cards) if (c.members < 2) { c.swatches = []; c.name = resolveProductName(locale, c.p); }
  return cards;
}

/** Shop: photo chips by type, occasion and "price and order" sheets, the recommended order,
 * teddies as families, the ready-made sets after the first eight. Every filter is in the link. */
@Component({
  selector: 'app-shop',
  imports: [TranslatePipe, ProductCard, EmText, BottomSheet, GiftSets, RouterLink],
  templateUrl: './shop.html',
  styleUrl: './shop.scss',
})
export class Shop {
  private readonly productsApi = inject(ProductsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  protected readonly translation = inject(TranslationService);
  protected readonly wishlist = inject(WishlistService);
  protected readonly dmUrl = INSTAGRAM_DM_URL;
  protected readonly bands = PRICE_BANDS;

  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly categories = signal<Category[]>([]);
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType));
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));

  // Old links used ?category= for types too ("?category=Букети"): still work.
  protected readonly type = computed(() => {
    const t = this.query().get('type') ?? '';
    const c = this.query().get('category') ?? '';
    return t || (this.types().some((x) => x.name === c) ? c : '');
  });
  protected readonly occasion = computed(() => {
    const c = this.query().get('category') ?? '';
    return this.types().some((x) => x.name === c) ? '' : c;
  });
  protected readonly price = computed(() => (this.query().get('price') ?? '') as PriceKey);
  protected readonly sort = computed(() => (this.query().get('sort') ?? 'rec') as SortKey);
  protected readonly q = computed(() => this.query().get('q') ?? '');

  protected readonly typeCat = computed(() => this.types().find((c) => c.name === this.type()) ?? null);
  protected readonly occCat = computed(() => this.occasions().find((c) => c.name === this.occasion()) ?? null);

  /** The whole catalogue (small): filtered here, so chips and counts are instant. */
  private readonly all = signal<ProductListItem[]>([]);
  private readonly found = signal<ProductListItem[] | null>(null);
  protected readonly loading = signal(true);
  protected readonly shown = signal(PAGE);
  protected readonly gen = signal(0);
  protected readonly sheet = signal<'occasion' | 'order' | null>(null);
  /** The occasion coming up (from the gifting calendar), offered first. */
  protected readonly season = signal<{ category: string; daysLeft: number } | null>(null);

  private readonly filtered = computed(() => {
    const base = this.q() ? (this.found() ?? []) : this.all();
    const t = this.type();
    const o = this.occasion();
    const band = [...this.bands, ...OLD_BANDS].find((b) => b.key === this.price());
    return base.filter(
      (p) =>
        (!t || p.categories.includes(t)) &&
        (!o || p.categories.includes(o)) &&
        (!band || (p.lowestPrice >= band.min && p.lowestPrice <= band.max)),
    );
  });

  protected readonly ordered = computed(() => {
    const list = this.filtered();
    // A search keeps the best matches first.
    if (this.q()) return list;
    switch (this.sort()) {
      case 'asc':
        return [...list].sort((a, b) => +a.soldOut - +b.soldOut || a.lowestPrice - b.lowestPrice);
      case 'desc':
        return [...list].sort((a, b) => +a.soldOut - +b.soldOut || b.lowestPrice - a.lowestPrice);
      case 'new':
        return [...list].sort((a, b) => +a.soldOut - +b.soldOut);
      default: {
        const cat = this.occCat() ?? this.typeCat();
        const own = cat?.pinnedProductIds;
        const pins = own?.length ? own : cat ? madeFor(list, cat.name, this.occasions().map((o) => o.name)) : topPicks(this.all());
        // A product type (Мечиња): the things that are that first (the teddies), then the ones
        // that only have it in them (a bouquet with a teddy, a box with one).
        if (this.typeCat() && !this.occCat()) {
          const main = mainKind(list);
          if (main) {
            const mine = list.filter((p) => p.kind === main);
            const rest = list.filter((p) => p.kind !== main);
            const ord = [...recommended(mine, pins), ...recommended(rest, pins)];
            return [...ord.filter((p) => !p.soldOut), ...ord.filter((p) => p.soldOut)];
          }
        }
        return recommended(list, pins);
      }
    }
  });
  protected readonly decorQuery = computed(() => isDecorQuery(this.q() ?? ''));
  protected readonly cards = computed(() => toCards(this.ordered(), this.translation.currentLocale(), !this.q()));
  protected readonly visible = computed(() => this.cards().slice(0, this.shown()));
  /** The first card large (the owner's first pick) in the recommended order. */
  protected readonly featureFirst = computed(() => this.sort() === 'rec' && !this.q() && !this.price() && this.cards().length >= 5);
  protected readonly showSets = computed(() => !this.q() && !this.price() && this.cards().length > 8);
  protected readonly filtersOn = computed(() => !!(this.occasion() || this.price() || this.sort() !== 'rec'));

  /** A photo for each type chip: the owner's tile photo, else the first in that type. */
  protected readonly typeChips = computed(() =>
    this.types()
      .map((c) => {
        const first = recommended(this.all().filter((p) => p.categories.includes(c.name)), c.pinnedProductIds ?? [])[0];
        return { c, image: this.img(c.sampleImageUrl ?? first?.primaryImageUrl ?? null) };
      })
      .filter((x) => this.all().length === 0 || this.all().some((p) => p.categories.includes(x.c.name))),
  );
  protected readonly allImage = computed(() => this.img(this.all().find((p) => p.isFeatured)?.primaryImageUrl ?? this.all()[0]?.primaryImageUrl ?? null));

  protected readonly title = computed(() => {
    const loc = this.translation.currentLocale();
    if (this.q()) return this.translation.translate('ui.shop.resultsFor', { term: this.q() });
    const t = this.typeCat();
    const o = this.occCat();
    if (t && o) return `${resolveProductName(loc, t)} · ${resolveProductName(loc, o)}`;
    if (t || o) return resolveProductName(loc, (t ?? o)!);
    return this.translation.translate('ui.shop.allTitle');
  });

  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly seo = inject(SeoService);

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    const nav = this.router.getCurrentNavigation();
    let url = nav?.finalUrl ? this.router.serializeUrl(nav.finalUrl) : this.router.url;
    const back = isBrowser && nav?.trigger === 'popstate' && !!memory && memory.url === url && memory.all.length > 0;
    let skipReset = back;
    if (back && memory) {
      this.all.set(memory.all);
      this.categories.set(memory.cats);
      this.shown.set(memory.shown);
      this.loading.set(false);
      const y = memory.y;
      // The cards are there at once; hold the place until the router has finished scrolling.
      // Held for a moment (until the router has finished its own scrolling), unless the visitor
      // starts scrolling themselves.
      let tries = 0;
      let touched = false;
      const stop = () => (touched = true);
      window.addEventListener('touchstart', stop, { once: true, passive: true });
      window.addEventListener('wheel', stop, { once: true, passive: true });
      const hold = () => {
        if (touched) return;
        if (Math.abs(window.scrollY - y) > 2) window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        if (++tries < 16) setTimeout(hold, 50);
      };
      setTimeout(hold, 0);
    }
    if (isBrowser) {
      let y = 0;
      const onScroll = () => (y = window.scrollY);
      window.addEventListener('scroll', onScroll, { passive: true });
      const sub = this.router.events.subscribe((e) => {
        if (e instanceof NavigationEnd && e.urlAfterRedirects.split('?')[0] === url.split('?')[0]) url = e.urlAfterRedirects;
      });
      inject(DestroyRef).onDestroy(() => {
        window.removeEventListener('scroll', onScroll);
        sub.unsubscribe();
        memory = { url, y, shown: this.shown(), all: this.all(), cats: this.categories() };
      });
    }
    // Each type and occasion is its own page for Google ("Букети | Dekora"); prices, orders,
    // combinations and searches aren't indexed.
    effect(() => {
      const c = this.typeCat() ?? this.occCat();
      const loc = this.translation.currentLocale();
      const name = c ? resolveProductName(loc, c) : null;
      const t = (k: string, p?: Record<string, string>) => this.translation.translate(k, p);
      const param = this.typeCat() ? 'type' : 'category';
      this.seo.set({
        title: name ?? t('ui.seo.shopTitle'),
        description: name ? t('ui.seo.categoryDesc', { cat: name }) : t('ui.seo.shopDesc'),
        path: 'shop',
        query: c ? `?${param}=${encodeURIComponent(c.name)}` : '',
        noindex: !!this.q() || !!this.price() || this.sort() !== 'rec' || !!(this.typeCat() && this.occCat()),
        jsonLd: this.seo.breadcrumbLd([
          { name: 'Dekora', path: '' },
          { name: t('ui.seo.shopTitle'), path: 'shop' },
          ...(c && name ? [{ name, path: `shop?${param}=${encodeURIComponent(c.name)}` }] : []),
        ]),
      });
    });
    if (!back) inject(CategoriesApi)
      .getAll()
      .subscribe({ next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)), error: () => {} });
    this.http.get<{ category: string; daysLeft: number }[]>(`${environment.apiUrl}/season`).subscribe({
      next: (s) => this.season.set(s[0] ?? null),
      error: () => {},
    });
    if (!back) this.productsApi.getAll().subscribe({
      next: (p) => {
        this.all.set(p);
        this.loading.set(false);
        this.gen.update((g) => g + 1);
      },
      error: () => this.loading.set(false),
    });
    effect(() => {
      const search = this.q();
      if (skipReset) skipReset = false;
      else this.shown.set(PAGE);
      if (!search) {
        this.found.set(null);
        return;
      }
      this.loading.set(true);
      this.productsApi.getAll({ search }).subscribe({
        next: (p) => {
          this.found.set(p);
          this.loading.set(false);
          this.gen.update((g) => g + 1);
        },
        error: () => this.loading.set(false),
      });
    });
  }

  private go(params: Record<string, string | null>): void {
    this.shown.set(PAGE);
    this.gen.update((g) => g + 1);
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected pickType(c: Category | null): void {
    // ?category= now only holds an occasion; an old type in it moves to ?type=.
    this.go({ type: c?.name ?? null, category: this.occasion() || null, q: null });
  }
  protected pickOccasion(name: string | null): void {
    this.go({ category: name, type: this.type() || null });
    this.sheet.set(null);
  }
  protected pickPrice(k: PriceKey): void {
    this.go({ price: k === this.price() ? null : k || null });
  }
  protected pickSort(k: SortKey): void {
    this.go({ sort: k === 'rec' ? null : k });
  }
  protected clearAll(): void {
    this.go({ category: null, price: null, sort: null, q: null });
  }
  protected countFor(name: string): number {
    // Counted the way the grid shows them: a teddy in five colours is one card.
    const list = this.all().filter((p) => p.categories.includes(name) && (!this.type() || p.categories.includes(this.type())));
    return toCards(list, this.translation.currentLocale(), true).length;
  }

  protected onSearch(e: Event): void {
    const value = (e.target as HTMLInputElement).value;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.go({ q: value.trim() || null }), 300);
  }

  protected occName(name: string): string {
    const c = this.occasions().find((o) => o.name === name);
    return c ? this.catName(c) : name;
  }
  protected catName(c: Category): string {
    return resolveProductName(this.translation.currentLocale(), c);
  }
  protected img(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url);
  }
  protected link(p: ProductListItem): (string | number)[] {
    return ['/', this.translation.currentLocale(), 'product', p.slug || p.id];
  }
  protected priceText(c: ShopCard): string {
    return this.translation.translate(c.range ? 'ui.common.fromPrice' : 'ui.common.price', { price: formatDen(c.price) });
  }
  protected oldPrice(c: ShopCard): string | null {
    const p = c.p;
    return c.members === 1 && p.isDiscounted && p.basePrice > p.lowestPrice
      ? this.translation.translate('ui.common.price', { price: formatDen(p.basePrice) })
      : null;
  }
  protected tag(c: ShopCard): string | null {
    const p = c.p;
    if (c.members === 1 && p.isDiscounted && p.discountPercent) return `−${p.discountPercent}%`;
    // A family: the sale shows too ("−10%", or "до −20%" when the colours differ).
    if (c.members > 1 && c.saleMax > 0)
      return c.saleMin === c.saleMax ? `−${c.saleMax}%` : this.translation.translate('ui.shop.upTo', { n: c.saleMax });
    if (p.isFeatured) return this.translation.translate('ui.common.bestseller');
    return null;
  }
  protected note(c: ShopCard): string | null {
    // Every colour on sale, as on the product page (not only the ones that have a dot).
    return c.members > 1 && c.avail > 1 ? this.translation.translate('ui.shop.colours', { n: c.avail }) : null;
  }
  protected bandLabel(k: string): string {
    return this.translation.translate('ui.shop.band.' + k);
  }
  protected delay(i: number): string {
    return (i % PAGE) * 40 + 'ms';
  }
}
