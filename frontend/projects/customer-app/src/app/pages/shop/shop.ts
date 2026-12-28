import { Component, DestroyRef, ElementRef, Injector, PLATFORM_ID, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { Category, ProductListItem, SearchResult, completions, fitsIn, fitsPrice, kindOf, pricesOf, overBudget, sizeName, sizeNote, makesIt, orderBy, recommend, resolveAssetUrl, resolveProductName, searchCatalogue } from '@dekora/shared';
import { BottomSheet, EmText, ProductCard, canMove } from '@dekora/ui';
import { PeopleService, likes, whoIn } from '../../core/people.service';
import { Combos } from '../../components/combos/combos';
import { Wish } from '../../core/combos.service';
import { fill, texts } from '../../core/texts';
import { REL_TEXT, WhoService } from '../../shell/who.service';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { GiftRow } from '../../components/gift-row/gift-row';
import { FlyToCartService } from '../../core/cart/fly-to-cart.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { SeoService } from '../../core/seo.service';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../core/money';
import { GiftSets } from '../../components/gift-sets/gift-sets';
import { isDecorQuery } from '../../core/decor-query';

type SortKey = 'rec' | 'asc' | 'desc' | 'new';
/** A band's key, or the customer's own range ("1200-3000"). */
type PriceKey = string;
const PAGE = 16;
/** "за мама" may still become "за мама црвени рози": a little more patience. */
const w9 = (v: string): number => (whoIn(v.trim()).rel ? 900 : 300);
/** The colour dots of a family card. */
const HEX: Record<string, string> = {
  red: '#B3212F', pink: '#F2A7B8', gold: '#C9A24A', beige: '#D9C3A5', cream: '#F3EBDD', brown: '#8A5A3B', blue: '#8DB6E0',
};
/** The price sheet, dearest first. */
export const PRICE_BANDS: { key: string; min: number; max: number }[] = [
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
  imports: [NgTemplateOutlet, Combos, TranslatePipe, ProductCard, EmText, BottomSheet, GiftSets, RouterLink, GiftRow],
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
  protected readonly quick = inject(QuickAddService);
  private readonly settings = inject(ShopSettingsStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly dmUrl = INSTAGRAM_DM_URL;
  protected readonly people = inject(PeopleService);
  protected readonly who = inject(WhoService);
  protected readonly rt = texts(REL_TEXT);
  protected readonly fill = fill;
  protected readonly x = texts({
    mk: { for: 'За {name}: прво најпогодните', forR: 'Прво најпогодните за {r}', off: 'Исклучи', ask: 'За кого е подарокот?', over: 'Малку над {m} ден' },
    en: { for: 'For {name}: what suits best comes first', forR: 'What suits best comes first: {r}', off: 'Turn off', ask: 'Who is the gift for?', over: 'A little over {m} MKD' },
    sq: { for: 'Për {name+}: së pari ajo që shkon më shumë', forR: 'Së pari ajo që shkon më shumë: {r}', off: 'Çaktivizo', ask: 'Për kë është dhurata?', over: 'Pak mbi {m} den' },
  });
  protected nobody(): void {
    this.people.choose(null);
    this.people.early.set(null);
  }
  protected readonly bands = PRICE_BANDS;
  protected money(n: number): string {
    return `${formatDen(n)} ${this.translation.translate('ui.cur')}`;
  }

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
    const base = this.q() ? (this.smart()?.items ?? []) : this.all();
    const t = this.type();
    const o = this.occasion();
    const band = this.bandOf(this.price());
    return base.filter(
      (p) =>
        (!t || p.categories.includes(t)) &&
        (!o || p.categories.includes(o)) &&
        (!band || fitsPrice(p, band.min, band.max)),
    );
  });

  /** What the combinations above the gifts are for: the words, the occasion and the budget chosen here. */
  protected readonly wish = computed<Wish>(() => {
    const b = this.price() ? this.bandOf(this.price()) : null;
    return { q: this.q(), occasion: this.occasion() || null, max: b && b.max < 1e6 ? Math.round(b.max) : undefined, min: b && b.min > 0 ? Math.round(b.min) : undefined };
  });

  /** A band, or the customer's own "od–do". */
  private bandOf(key: string): { min: number; max: number } | undefined {
    const own = /^(\d{2,5})-(\d{2,5})$/.exec(key);
    return [...this.bands, ...OLD_BANDS].find((b) => b.key === key) ?? (own ? { min: +own[1], max: +own[2] } : undefined);
  }

  // ---------- search: the server's finds, read again with colour, kind, price and typos ----------
  private readonly smart = computed<SearchResult | null>(() =>
    this.q() && this.found() ? searchCatalogue(this.q(), this.all(), this.categories(), this.found()!) : null,
  );
  /** "Разбравме: црвено · мече · до 2.000 ден". */
  protected readonly understood = computed(() => {
    const u = this.smart()?.understood;
    if (!u) return [];
    const t = (k: string, p?: Record<string, string>) => this.translation.translate(k, p);
    return [
      u.tone ? t('ui.tone.' + u.tone) : null,
      u.kind ? t('ui.kind.' + u.kind) : null,
      u.occasion ? this.occName(u.occasion) : null,
      u.min && u.max ? `${formatDen(u.min)}–${formatDen(u.max)} ${t('ui.cur')}` : u.max ? t('ui.shop.upToDen', { p: formatDen(u.max) }) : u.min ? t('ui.shop.fromDen', { p: formatDen(u.min) }) : null,
    ].filter((x): x is string => !!x);
  });
  protected readonly corrected = computed(() => this.smart()?.corrected ?? null);
  protected readonly closeOnly = computed(() => !!this.smart()?.close);
  /** Finishing the word being typed, from the shop's own names. */
  protected readonly typing = signal('');
  /** What is in the box. The address keeps the search trimmed and lags behind the typing, so the box shows
   *  what was typed ("до 1500" keeps its space) until the search changes from elsewhere (a link, back). */
  private readonly typed = signal<string | null>(null);
  private sentQ: string | null = null;
  protected readonly boxValue = computed(() => this.typed() ?? this.q());
  private readonly forgetTyped = effect(() => {
    const q = this.q();
    if (untracked(() => this.typed()) !== null && q !== this.sentQ) this.typed.set(null);
  });
  protected readonly hints = computed(() =>
    this.typing().trim().length < 2 ? [] : completions(this.typing(), this.all(), this.categories().map((c) => ({ label: this.catName(c) })), this.translation.currentLocale() as 'mk' | 'en' | 'sq'),
  );
  protected takeHint(h: string): void {
    this.typing.set('');
    this.go({ q: h });
  }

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
            const ord = [...this.rank(mine, pins, cat), ...this.rank(rest, pins, cat)];
            return [...ord.filter((p) => !p.soldOut), ...ord.filter((p) => p.soldOut)];
          }
        }
        return this.rank(list, pins, cat);
      }
    }
  });
  private rank(list: ProductListItem[], pins: string[], cat: Category | null): ProductListItem[] {
    const l = this.byShop(list, pins, cat), rel = this.people.rel();
    if (!rel) return l;
    const n = l.length || 1;
    return l.map((p, i) => ({ p, s: (p.soldOut ? -99 : 0) + (1 - i / n) * 9 + likes(p, rel, kindOf(p)) * 1.6 })).sort((a, b) => b.s - a.s).map((x) => x.p);
  }
  private byShop(list: ProductListItem[], pins: string[], cat: Category | null): ProductListItem[] {
    return recommend(list, {
      pins, occasion: this.occCat()?.name, occasionAlso: [cat?.nameEn, cat?.nameSq], occasions: this.occasions().map((o) => o.name), season: this.season()?.category,
    });
  }
  /** For the occasion coming up: does an order placed today make it, and until when it surely does. */
  protected readonly inTime = computed(() => {
    const s = this.season();
    const o = this.occasion();
    if (!s || (o && o !== s.category) || (!o && this.type())) return null;
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + s.daysLeft);
    const by = orderBy(day, now, this.settings.deliveryRules());
    return { state: makesIt(day, now, this.settings.deliveryRules()), by: by ? this.settings.dayMonth(by) : '', name: this.occName(s.category) };
  });
  protected readonly decorQuery = computed(() => isDecorQuery(this.q() ?? ''));
  protected readonly cards = computed(() => toCards(this.ordered(), this.translation.currentLocale(), !this.q()));
  /** Up to four that cost a little more than the budget typed or chosen: under their own heading, never mixed in. */
  protected readonly overMax = computed(() => (this.q() ? this.smart()?.understood.max : undefined) ?? this.wish().max);
  protected readonly over = computed(() => {
    const max = this.overMax();
    if (!max) return [];
    const t = this.type(), o = this.occasion(), loc = this.translation.currentLocale();
    return (this.q() ? (this.smart()?.over ?? []) : overBudget(this.all(), max))
      .filter(({ p }) => (!t || p.categories.includes(t)) && (!o || p.categories.includes(o)))
      .slice(0, 4)
      .map((x) => ({ ...x, name: resolveProductName(loc, x.p), label: x.size ? ((loc === 'en' ? x.size.nameEn : loc === 'sq' ? x.size.nameSq : null) || sizeName(loc, x.size.name)) + (sizeNote(x.size, loc) ? ', ' + sizeNote(x.size, loc) : '') : '', query: x.size ? { size: x.size.name } : null }));
  });
  protected readonly overTitle = computed(() => fill(this.x().over, { m: formatDen(this.overMax() ?? 0) }));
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
    if (isBrowser) this.glide(inject(Injector));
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
      const toBouquets = c?.name === 'Букети' && !this.occCat();
      this.seo.set({
        title: name ?? t('ui.seo.shopTitle'),
        description: name ? t('ui.seo.categoryDesc', { cat: name }) : t('ui.seo.shopDesc'),
        // /shop?type=Букети still works, but Google is told the bouquets page is the one.
        path: toBouquets ? 'bouquets' : 'shop',
        share: c?.name === 'Мечиња' ? 'teddies' : c?.name === 'Букети' ? 'bouquets' : c?.name === 'Ден на вљубените' ? 'valentines' : 'shop',
        query: c && !toBouquets ? `?${param}=${encodeURIComponent(c.name)}` : '',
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
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected pickType(c: Category | null): void {
    // Мечиња has its own page; /shop?type=Мечиња still works when it is opened directly.
    if (c?.name === 'Мечиња') {
      this.router.navigate(['/', this.translation.currentLocale(), 'teddies']);
      return;
    }
    // Букети too: the size helper, the pairs with a teddy, the name on the ribbon.
    if (c?.name === 'Букети') {
      this.router.navigate(['/', this.translation.currentLocale(), 'bouquets']);
      return;
    }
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
  /** Filters and orders don't redraw the shelf: cards that stay glide to their new place. */
  private glide(injector: Injector): void {
    effect(() => {
      this.visible();
      untracked(() => {
        if (!canMove()) return;
        const cards = () => [...this.host.nativeElement.querySelectorAll<HTMLElement>('.sh-card[data-id]')];
        // Before the new order is drawn: where everything is now.
        const was = new Map(cards().map((c) => [c.dataset['id'], c.getBoundingClientRect()]));
        if (!was.size) return;
        afterNextRender(
          () => {
            const h = innerHeight;
            const moves = cards().flatMap((c) => {
              const a = was.get(c.dataset['id']);
              const b = c.getBoundingClientRect();
              if (!a || (a.left === b.left && a.top === b.top && a.width === b.width)) return [];
              const seen = (r: DOMRect) => r.bottom > -80 && r.top < h + 80;
              return seen(a) || seen(b) ? [{ c, a, b }] : [];
            });
            for (const { c, a, b } of moves) {
              // From far away it comes the last stretch only.
              const dy = Math.max(-h * 0.6, Math.min(h * 0.6, a.top - b.top));
              c.getAnimations().forEach((x) => x.cancel());
              c.animate([{ transform: `translate(${a.left - b.left}px,${dy}px) scale(${Math.min(1.3, a.width / b.width)})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
            }
          },
          { injector },
        );
      });
    });
  }

  // ---------- the customer's own price range ----------
  protected readonly span = computed(() => {
    const n = this.all().flatMap((p) => pricesOf(p));
    return n.length ? { min: Math.floor(Math.min(...n) / 100) * 100, max: Math.ceil(Math.max(...n) / 100) * 100 } : { min: 0, max: 5000 };
  });
  protected readonly range = computed(() => {
    const b = this.price() ? this.bandOf(this.price()) : null;
    const s = this.span();
    return { from: Math.max(s.min, Math.floor((b?.min ?? s.min) / 50) * 50), to: Math.min(s.max, Math.ceil((b?.max ?? s.max) / 50) * 50) };
  });
  protected readonly bars = computed(() => {
    const s = this.span();
    const step = (s.max - s.min) / 18 || 1;
    const n = Array.from({ length: 18 }, () => 0);
    const cards = toCards(this.all().filter((p) => (!this.type() || p.categories.includes(this.type())) && (!this.occasion() || p.categories.includes(this.occasion()))), 'mk', true);
    // A gift counts where any of its sizes costs (once per bar).
    for (const c of cards) for (const b of new Set((c.members === 1 ? pricesOf(c.p) : [c.price]).map((x) => Math.max(0, Math.min(17, Math.floor((x - s.min) / step)))))) n[b]++;
    const top = Math.max(1, ...n);
    const r = this.range();
    return n.map((v, i) => ({ h: v ? 18 + (v / top) * 82 : 5, on: s.min + (i + 1) * step > r.from && s.min + i * step < r.to }));
  });
  protected onRange(which: 'from' | 'to', e: Event): void {
    const v = +(e.target as HTMLInputElement).value;
    const r = this.range();
    const s = this.span();
    const from = which === 'from' ? Math.min(v, r.to - 200) : r.from;
    const to = which === 'to' ? Math.max(v, r.from + 200) : r.to;
    this.go({ price: from <= s.min && to >= s.max ? null : `${from}-${to}` });
  }

  protected countFor(name: string): number {
    // Counted the way the grid shows them: a teddy in five colours is one card.
    const list = this.all().filter((p) => p.categories.includes(name) && (!this.type() || p.categories.includes(this.type())));
    return toCards(list, this.translation.currentLocale(), true).length;
  }

  protected onSearch(e: Event): void {
    const value = (e.target as HTMLInputElement).value;
    this.typing.set(value);
    this.typed.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      const w = whoIn(value.trim());
      if (w.rel) {
        // A person, not a word in a product's name: what suits them comes first.
        this.people.choose(null);
        this.people.early.set(w.rel);
      }
      this.sentQ = (w.rel ? w.rest : value.trim()) || '';
      this.go({ q: this.sentQ || null });
    }, w9(value));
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
    // With a budget chosen, the price of the size that fits (not a smaller one outside it).
    const band = c.members === 1 && this.price() ? this.bandOf(this.price()) : undefined;
    const fit = band ? fitsIn(c.p, band.min, band.max) : [];
    if (fit.length) return this.translation.translate(fit.length > 1 ? 'ui.common.fromPrice' : 'ui.common.price', { price: formatDen(fit[0].price) });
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
    const own = !PRICE_BANDS.some((b) => b.key === k) && !OLD_BANDS.some((b) => b.key === k) && /^(\d+)-(\d+)$/.exec(k);
    if (own) return `${formatDen(+own[1])} – ${formatDen(+own[2])} ${this.translation.translate('ui.cur')}`;
    return this.translation.translate('ui.shop.band.' + k);
  }
  protected readonly den = formatDen;
  protected hideHints(): void {
    setTimeout(() => this.typing.set(''), 150);
  }
  protected delay(i: number): string {
    return (i % PAGE) * 40 + 'ms';
  }
}
