import { isDecorQuery } from '../../core/decor-query';
import { InstallService } from '../../core/install.service';
import { OwnBouquetService } from '../../core/own-bouquet.service';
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
  resolveProductName, completions, searchCatalogue, sizeName } from '@dekora/shared';
import { CategoryIcon, CountdownStrip, SeasonFx, categoryIcon, seasonNow } from '@dekora/ui';
import { HomepageContentApi } from '../../core/api/homepage-content.api';
import { filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { CatalogueStore } from '../../core/catalogue.store';
import { covers } from '../../core/covers';
import { ProductsApi } from '../../core/api/products.api';
import { AuthService } from '../../core/auth/auth.service';
import { CartService } from '../../core/cart/cart.service';
import { FlyToCartService } from '../../core/cart/fly-to-cart.service';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { Locale, SUPPORTED_LOCALES } from '../../i18n/locale';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { PeopleService, whoIn } from '../../core/people.service';
import { texts } from '../../core/texts';
import { PicksService } from '../../core/picks.service';
import { Combos } from '../../components/combos/combos';
import { TranslationService } from '../../i18n/translation.service';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { formatDen } from '../../core/money';

/** The category with its own step-by-step page. */
const TEDDIES = 'Мечиња';
/** Букети has its own page too. */
const BOUQUETS = 'Букети';

/**
 * Site header (prototype Home.dc.html): sticky cream bar with menu + search, centred wordmark,
 * saved-gifts heart and bag. On Home the category pills stick with it. The menu is a drawer from
 * the left; search drops from the top with live results.
 */
@Component({
  selector: 'app-header',
  imports: [Combos, RouterLink, TranslatePipe, CountdownStrip, SeasonFx, CategoryIcon],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  /** Snow on the wordmark from December to February. */
  protected readonly winter = seasonNow() === 'winter';

  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /** „Составете свој букет“ in the menu, while the owner has it on. */
  protected readonly own = inject(OwnBouquetService);
  private readonly productsApi = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly flyToCart = inject(FlyToCartService);
  protected readonly translation = inject(TranslationService);
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  protected readonly wishlist = inject(WishlistService);
  protected readonly install = inject(InstallService);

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
  /** Phone menu: five kinds with their photos, the sixth cell is „Сите“, so it is two rows of three. */
  protected readonly menuTypes = computed(() => this.types().slice(0, 5));
  private readonly typeCovers = computed(() => covers(this.menuTypes(), this.catalogue.products()));
  protected typeCover(c: Category): string | null {
    return resolveAssetUrl(environment.apiUrl, this.typeCovers().get(c.id) ?? null, 160);
  }
  /** Which row of the phone menu is open: occasions or balloon decorations. */
  protected readonly menuRow = signal<'occ' | 'dz' | null>(null);
  protected toggleRow(k: 'occ' | 'dz'): void {
    this.menuRow.update((v) => (v === k ? null : k));
  }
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

  protected readonly x = texts({
    mk: { app: 'Апликација', all: 'Сите', build: 'Комплет подарок', decor: 'Декорации', mine: 'Моите луѓе', bouquet: 'Составете свој букет', bouquetSub: 'Од 7 до 101 роза, круг или срце' },
    en: { app: 'App', all: 'All', build: 'Gift set', decor: 'Decorations', mine: 'My people', bouquet: 'Make your own bouquet', bouquetSub: '7 to 101 roses, round or a heart' },
    sq: { app: 'Aplikacioni', all: 'Të gjitha', build: 'Set dhuratash', decor: 'Dekorime', mine: 'Njerëzit e mi', bouquet: 'Krijoni buqetën tuaj', bouquetSub: '7 deri 101 trëndafila, rreth apo zemër' },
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
  private readonly catalogue = inject(CatalogueStore);
  /** What the API found (it also reads descriptions), for the words it was asked about. */
  private readonly server = signal<{ q: string; list: ProductListItem[] }>({ q: '', list: [] });
  /** Read in the browser at once, the same way as on the shop page: scripts, slips, colours, prices. */
  protected readonly smart = computed(() => {
    const q = this.q().trim(), s = this.server();
    return q && this.catalogue.products().length ? searchCatalogue(q, this.catalogue.products(), this.catalogue.categories(), s.q === q ? s.list : []) : null;
  });
  protected readonly ot = texts({ mk: { over: 'малку над буџетот' }, en: { over: 'a little over budget' }, sq: { over: 'pak mbi buxhet' } });
  private readonly picks = inject(PicksService);
  private readonly people = inject(PeopleService);
  /** The last one costs a little more than was typed, and says so. */
  protected readonly over = computed(() => (whoIn(this.q().trim()).rel ? null : (this.smart()?.over[0] ?? null)));
  protected sizeOf(s: { name: string; nameEn?: string | null; nameSq?: string | null }): string {
    const l = this.translation.currentLocale();
    return (l === 'en' ? s.nameEn : l === 'sq' ? s.nameSq : null) || sizeName(l, s.name);
  }
  protected readonly results = computed(() => {
    const w = whoIn(this.q().trim());
    if (w.rel) {
      const l = this.picks.forPerson(w.rel);
      if (!w.rest) return l.slice(0, 6);
      const hit = new Set(searchCatalogue(w.rest, this.catalogue.products(), this.catalogue.categories(), []).items.map((p) => p.id)), some = l.filter((p) => hit.has(p.id));
      return (some.length ? some : l).slice(0, 6);
    }
    return (this.smart()?.items ?? this.server().list).slice(0, this.over() ? 5 : 6);
  });
  protected readonly searching = signal(false);
  protected readonly hints = computed(() =>
    this.q().trim().length < 2 ? [] : completions(this.q(), this.catalogue.products(), this.catalogue.categories().map((c) => ({ label: this.catName(c) })), this.translation.currentLocale() as 'mk' | 'en' | 'sq', 3),
  );
  /** The last few searches, on this device only. */
  protected readonly recent = signal<string[]>([]);
  protected useTerm(t: string): void {
    this.q.set(t);
    const el = this.searchInput()?.nativeElement;
    if (el) { el.value = t; el.focus(); }
    this.ask(t);
  }
  protected forget(): void {
    this.recent.set([]);
    this.store([]);
  }
  private keep(t: string): void {
    const list = [t, ...this.recent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5);
    this.recent.set(list);
    this.store(list);
  }
  private store(list: string[]): void {
    try {
      localStorage.setItem('dekora.searches', JSON.stringify(list));
    } catch {
      /* private mode */
    }
  }
  private readRecent(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem('dekora.searches') ?? '[]');
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : [];
    } catch {
      return [];
    }
  }
  protected readonly bagHit = signal(0);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private prevCount = this.cart.itemCount();

  constructor() {
    if (this.isBrowser) void this.own.load();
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
    // Мечиња has its own page (one question per screen); its old shop address still works.
    if (c.name === TEDDIES) return { path: this.link('teddies'), query: {} };
    if (c.name === BOUQUETS) return { path: this.link('bouquets'), query: {} };
    return { path: this.link('shop'), query: { category: c.name } };
  }

  /** The owner's icon for a category, or the one that fits its name. */
  protected readonly catIcon = categoryIcon;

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
    this.menuRow.set(null);
    this.catalogue.load();
    this.menuOpen.set(true);
  }

  protected openSearch(): void {
    this.menuOpen.set(false);
    this.q.set('');
    this.recent.set(this.readRecent());
    this.catalogue.load();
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
    this.searching.set(false);
  }

  protected onSearch(e: Event): void {
    const value = (e.target as HTMLInputElement).value;
    this.q.set(value);
    this.ask(value);
  }
  private ask(value: string): void {
    clearTimeout(this.searchTimer);
    const q = value.trim();
    this.searching.set(!!q && !this.results().length);
    if (!q) return;
    this.searchTimer = setTimeout(() => {
      this.productsApi.getAll({ search: q }).subscribe({
        next: (list) => {
          this.server.set({ q, list });
          this.searching.set(false);
        },
        error: () => this.searching.set(false),
      });
    }, 220);
  }
  protected keepTerm(): void {
    this.keep(this.q().trim());
  }
  protected submitSearch(): void {
    const term = this.q().trim();
    if (!term) return;
    this.keep(term);
    // "црвени рози за мама": the roses are searched, the mum decides the order.
    const w = whoIn(term);
    if (w.rel) {
      this.people.choose(null);
      this.people.early.set(w.rel);
    }
    this.router.navigate(this.link('shop'), { queryParams: { q: (w.rel ? w.rest : term) || null } });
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
