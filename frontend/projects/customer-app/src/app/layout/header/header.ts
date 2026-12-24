import { isDecorQuery } from '../../core/decor-query';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import {
  Category,
  HomepageContent,
  ProductListItem,
  resolveAssetUrl,
  resolveLocalizedText,
  resolveProductName,
} from '@dekora/shared';
import { CountdownStrip, SeasonFx, seasonNow } from '@dekora/ui';
import { HomepageContentApi } from '../../core/api/homepage-content.api';
import { filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { AuthService } from '../../core/auth/auth.service';
import { CartService } from '../../core/cart/cart.service';
import { FlyToCartService } from '../../core/cart/fly-to-cart.service';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { Locale, SUPPORTED_LOCALES } from '../../i18n/locale';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { formatDen } from '../../pages/home/home';

/**
 * Site header (prototype Home.dc.html): sticky cream bar with menu + search, centred wordmark,
 * saved-gifts heart and bag. On Home the category pills stick with it. The menu is a drawer from
 * the left; search drops from the top with live results.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, TranslatePipe, CountdownStrip, SeasonFx],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  /** Snow on the wordmark from December to February. */
  protected readonly winter = seasonNow() === 'winter';

  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly productsApi = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly flyToCart = inject(FlyToCartService);
  protected readonly translation = inject(TranslationService);
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  protected readonly wishlist = inject(WishlistService);

  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly localeLabel: Record<Locale, string> = { mk: 'MK', en: 'EN', sq: 'AL' };
  protected readonly localeName: Record<Locale, string> = { mk: 'Македонски', en: 'English', sq: 'Shqip' };
  protected readonly langOpen = signal(false);
  protected readonly dmUrl = INSTAGRAM_DM_URL;

  private readonly bagRef = viewChild<ElementRef<HTMLElement>>('bagLink');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Path without the locale prefix and query, e.g. "" for home, "shop", "product/123". */
  protected readonly path = computed(() => {
    const segs = this.url().split(/[?#]/)[0].split('/').filter(Boolean);
    return segs.slice(1).join('/');
  });
  protected readonly isHome = computed(() => this.path() === '');

  protected readonly categories = signal<Category[]>([]);
  /** Storefront › Menu decides what's offered here; the featured one goes first, with its own design. */
  private readonly menuCats = computed(() => this.categories().filter((c) => c.showInMenu !== false || c.isFeatured));
  protected readonly featured = computed(() => this.menuCats().find((c) => c.isFeatured) ?? null);
  protected readonly occasions = computed(() => this.menuCats().filter((c) => !c.isProductType));
  protected readonly types = computed(() => this.menuCats().filter((c) => c.isProductType && c !== this.featured()));
  /** Phone menu tiles: at most 6. With an odd count the last cell is "All gifts", so the grid has no gap. */
  protected readonly typeTiles = computed(() => {
    const t = this.types();
    return t.length > 6 ? t.slice(0, 5) : t;
  });
  protected readonly allTile = computed(() => this.typeTiles().length % 2 === 1);
  protected readonly otherOccasions = computed(() => this.occasions().filter((c) => c !== this.featured()));
  /** Home pills: campaign first, then product types, then the other occasions. */
  protected readonly pills = computed(() => {
    const f = this.featured();
    return [...(f ? [f] : []), ...this.types(), ...this.otherOccasions()];
  });

  /** Top strip from Storefront › promo banner. Counts to its end, or rolls every 24h. */
  private readonly content = signal<HomepageContent | null>(null);
  private readonly shop = inject(ShopSettingsStore);
  protected readonly promo = computed(() => {
    const c = this.content();
    const locale = this.translation.currentLocale();
    // A live shop-wide sale takes over the strip, counting down to its end.
    const sale = this.shop.sale();
    if (sale) {
      return {
        text: `${sale.name} · -${sale.percent}%`,
        endsAt: sale.endsAt ?? c?.effectivePromoBannerEndsAt ?? null,
        link: `/${locale}/shop`,
      };
    }
    if (!c?.promoBannerEnabled || !c.promoBannerText) return null;
    const text = resolveLocalizedText(locale, c.promoBannerText, c.promoBannerTextEn, c.promoBannerTextSq);
    const raw = c.promoBannerLink?.trim();
    const link = !raw ? null : /^https?:\/\//i.test(raw) ? raw : `/${locale}${raw.startsWith('/') ? raw : '/' + raw}`;
    return { text, endsAt: c.effectivePromoBannerEndsAt, link };
  });

  // Computer nav: featured occasion + types inline; anything beyond 5 goes into "More".
  private readonly navCats = computed(() => this.pills());
  protected readonly deskLinks = computed(() => this.navCats().slice(0, 4));
  protected readonly moreLinks = computed(() => this.navCats().slice(4));
  protected readonly moreOpen = signal(false);
  private readonly queryCat = computed(() => {
    const m = this.url().match(/[?&]category=([^&#]+)/);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  });
  protected readonly isShopAll = computed(() => this.path() === 'shop' && !this.queryCat());
  protected isCat(c: Category): boolean {
    return this.path() === 'shop' && this.queryCat() === c.name;
  }

  protected readonly menuOpen = signal(false);
  protected readonly searchOpen = signal(false);
  protected readonly q = signal('');
  /** Balloon decorations live in the designer, not in the shop: lead there. */
  protected readonly decorQuery = computed(() => isDecorQuery(this.q()));
  protected readonly results = signal<ProductListItem[]>([]);
  protected readonly searching = signal(false);
  protected readonly bagHit = signal(0);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private prevCount = this.cart.itemCount();

  constructor() {
    inject(HomepageContentApi).get().subscribe({ next: (c) => this.content.set(c), error: () => {} });
    this.categoriesApi.getAll().subscribe({
      next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)),
      error: () => {},
    });

    // Bag squash (bagHit) + count flip whenever the bag count changes.
    effect(() => {
      const n = this.cart.itemCount();
      if (n !== this.prevCount) {
        this.prevCount = n;
        this.bagHit.update((k) => k + 1);
      }
    });

    // Close overlays on navigation.
    effect(() => {
      this.url();
      this.menuOpen.set(false);
      this.searchOpen.set(false);
      this.moreOpen.set(false);
    });

    // Lock page scroll while an overlay is open.
    effect(() => {
      const locked = this.menuOpen() || this.searchOpen();
      if (this.isBrowser) this.doc.body.style.overflow = locked ? 'hidden' : '';
    });

    afterNextRender(() => {
      const el = this.bagRef()?.nativeElement;
      if (el) this.flyToCart.registerCartTarget(el);
    });
  }

  protected link(...parts: (string | number)[]): (string | number)[] {
    return ['/', this.translation.currentLocale(), ...parts];
  }

  protected shopLink(c: Category): { path: (string | number)[]; query: Record<string, string> } {
    return { path: this.link('shop'), query: { category: c.name } };
  }

  /** Little drawing for a product type in the phone menu. */
  protected typeKind(c: Category): string {
    const h = `${c.name} ${c.nameEn ?? ''} ${c.nameSq ?? ''}`.toLowerCase();
    if (/букет|bouquet|buqet/.test(h)) return 'bouquet';
    if (/балон|balloon|balon/.test(h)) return 'balloon';
    if (/мече|мечк|плиш|teddy|bear|arush|pelush/.test(h)) return 'bear';
    if (/кути|box|kuti/.test(h)) return 'box';
    if (/слатк|sweet|ëmbl|embl|чоко|choco/.test(h)) return 'sweet';
    if (/роз|rose|trëndaf/.test(h)) return 'rose';
    return 'flower';
  }

  protected catName(c: Category): string {
    return resolveProductName(this.translation.currentLocale(), c);
  }

  protected switchLanguage(locale: Locale): void {
    const [pathPart, query = ''] = this.router.url.split('?');
    const segments = pathPart.split('/').filter(Boolean);
    segments[0] = locale;
    this.router.navigateByUrl('/' + segments.join('/') + (query ? '?' + query : ''));
  }

  protected openMenu(): void {
    this.searchOpen.set(false);
    this.menuOpen.set(true);
  }

  protected openSearch(): void {
    this.menuOpen.set(false);
    this.q.set('');
    this.results.set([]);
    this.searchOpen.set(true);
    setTimeout(() => this.searchInput()?.nativeElement.focus(), 60);
    // "Popular right now" results before typing: trending products.
    this.productsApi.getTrending(3).subscribe({ next: (r) => this.popularProducts.set(r), error: () => {} });
  }
  protected readonly popularProducts = signal<ProductListItem[]>([]);

  protected closeSearch(): void {
    this.searchOpen.set(false);
  }

  protected clearSearch(): void {
    const el = this.searchInput()?.nativeElement;
    if (el) {
      el.value = '';
      el.focus();
    }
    clearTimeout(this.searchTimer);
    this.q.set('');
    this.results.set([]);
    this.searching.set(false);
  }

  protected onSearch(e: Event): void {
    const value = (e.target as HTMLInputElement).value;
    this.q.set(value);
    clearTimeout(this.searchTimer);
    if (!value.trim()) {
      this.results.set([]);
      this.searching.set(false);
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => {
      this.productsApi.getAll({ search: value.trim() }).subscribe({
        next: (r) => {
          this.results.set(r.slice(0, 6));
          this.searching.set(false);
        },
        error: () => this.searching.set(false),
      });
    }, 220);
  }

  protected submitSearch(): void {
    const term = this.q().trim();
    if (!term) return;
    this.router.navigate(this.link('shop'), { queryParams: { q: term } });
  }

  protected img(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url, 320);
  }

  protected den(n: number): string {
    return formatDen(n);
  }
  protected name(p: ProductListItem): string {
    return resolveProductName(this.translation.currentLocale(), p);
  }

  protected menuDelay(i: number): string {
    return 60 + i * 40 + 'ms';
  }
}
