import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { InstallOffer } from '../../components/install-offer/install-offer';
import { RouterLink } from '@angular/router';
import {
  Category,
  HomepageContent,
  ProductListItem,
  ReviewAdmin,
  campaignStyle,
  orderBy,
  resolveAssetUrl,
  resolveLocalizedText,
  resolveProductName,
} from '@dekora/shared';
import { Coin, EmText, ProductCard, injectCountdown, splitLink } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { SeoService } from '../../core/seo.service';
import { ContactInfoApi } from '../../core/api/faq.api';
import { ContactInfo } from '@dekora/shared';
import { CategoriesApi } from '../../core/api/categories.api';
import { HomepageContentApi } from '../../core/api/homepage-content.api';
import { ProductsApi } from '../../core/api/products.api';
import { RecentlyViewedService } from '../../core/recently-viewed.service';
import { ReviewsApi } from '../../core/api/reviews.api';
import { AuthService } from '../../core/auth/auth.service';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { RevealOnScrollDirective } from '../../core/reveal/reveal-on-scroll.directive';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { GiftSets } from '../../components/gift-sets/gift-sets';
import { covers } from '../../core/covers';
import { formatDen } from '../../core/money';
import { texts } from '../../core/texts';
import { Yours } from '../../components/yours/yours';
import { OwnEntry } from '../../ui/own-entry';
import { OwnBouquetService } from '../../core/own-bouquet.service';
import { DecorHome } from '../../components/decor-home/decor-home';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { orderOf, sizeOf } from '../teddies/teddies.data';

const VALENTINES = 'Ден на вљубените';

/** Home (prototype Home.dc.html) — all sections, in the prototype's order. */
@Component({
  selector: 'app-home',
  imports: [TranslatePipe, RouterLink, RevealOnScrollDirective, ProductCard, Coin, EmText, DecorHome, GiftSets, Yours, InstallOffer, OwnEntry],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly productsApi = inject(ProductsApi);
  /** „Составете свој букет“ shows once the owner has it on (the entry loads that itself). */
  protected readonly own = inject(OwnBouquetService);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  protected readonly wishlist = inject(WishlistService);

  protected readonly dmUrl = INSTAGRAM_DM_URL;

  protected readonly content = signal<HomepageContent | null>(null);
  protected readonly picks = signal<ProductListItem[]>([]);
  protected readonly allProducts = signal<ProductListItem[]>([]);
  private readonly viewedIds = inject(RecentlyViewedService).ids;
  /** "Still deciding?": what this visitor opened lately, still in stock (needs 2 to show). */
  protected readonly stillDeciding = computed(() => {
    const byId = new Map(this.allProducts().map((p) => [p.id, p]));
    const list = this.viewedIds().map((id) => byId.get(id)).filter((p): p is ProductListItem => !!p && !p.soldOut && !!p.primaryImageUrl);
    return list.length >= 2 ? list.slice(0, 8) : [];
  });
  protected readonly categories = signal<Category[]>([]);
  protected readonly reviews = signal<ReviewAdmin[]>([]);
  /** The product's name in the visitor's language; the review itself stays as written. */
  protected reviewProduct(r: ReviewAdmin): string {
    const l = this.translation.currentLocale();
    return (l === 'en' ? r.productNameEn : l === 'sq' ? r.productNameSq : null) || r.productName;
  }
  protected readonly coinMinimum = signal(300);
  protected readonly coinValue = signal(0.6);

  protected readonly locale = this.translation.currentLocale;
  protected readonly shop = inject(ShopSettingsStore);

  // ---------- Hero ----------
  protected readonly heroTitle = computed(() => {
    const c = this.content();
    return c?.bannerTitle ? resolveLocalizedText(this.locale(), c.bannerTitle, c.bannerTitleEn, c.bannerTitleSq) : this.t('ui.home.heroTitle');
  });
  /** Owner's banner sub line (Storefront › Home page banner › small line); shown under the headline. */
  protected readonly heroSub = computed(() => {
    const c = this.content();
    return c?.bannerSubtitle ? resolveLocalizedText(this.locale(), c.bannerSubtitle, c.bannerSubtitleEn, c.bannerSubtitleSq) : '';
  });
  protected readonly heroCta = computed(() => {
    const c = this.content();
    return c?.bannerCtaLabel ? resolveLocalizedText(this.locale(), c.bannerCtaLabel, c.bannerCtaLabelEn, c.bannerCtaLabelSq) : this.t('ui.home.heroCta');
  });
  /** Until the owner sets another link, the Valentine's button opens the Valentine's category. */
  protected readonly heroCtaLink = computed(() => this.localPath(this.content()?.bannerCtaLink?.trim() || `/shop?category=${encodeURIComponent(VALENTINES)}`));

  /** „За Денот на вљубените: нарачајте до 5 февруари.“ The same date as the product page (delivery
   *  days, Sundays, closed days); gone once that day has passed. */
  private readonly season = signal<{ category: string; daysLeft: number }[]>([]);
  protected readonly valBy = computed(() => {
    const s = this.season().find((x) => x.category === VALENTINES);
    if (!s) return null;
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + s.daysLeft);
    const by = orderBy(day, now, this.shop.deliveryRules());
    // "5 февруари" never splits over two lines
    return by ? this.shop.dayMonth(by).replace(' ', '\u00a0') : null;
  });

  /** „Колку големо мече сакате?“: three real teddies, small to big. */
  protected readonly teddyPhotos = computed(() => {
    const bears = this.allProducts()
      .filter((p) => p.kind === 'bear' && !p.soldOut && !!p.primaryImageUrl && !!sizeOf(p))
      .sort((a, b) => sizeOf(a)! - sizeOf(b)! || orderOf(a) - orderOf(b));
    const one = (cm: number) => bears.find((p) => sizeOf(p) === cm);
    const pick = [one(30) ?? bears[0], one(100) ?? bears[1], one(160) ?? bears[2]].filter((p, i, a): p is ProductListItem => !!p && a.indexOf(p) === i);
    return pick.map((p) => resolveAssetUrl(environment.apiUrl, p.primaryImageUrl, 320)!);
  });
  protected readonly ctaParts = computed(() => splitLink(this.heroCtaLink()));
  /** Storefront banner photo if the owner set one, else the Valentine's hero. */
  protected readonly heroImage = computed(() => resolveAssetUrl(environment.apiUrl, this.content()?.bannerImageUrl ?? null, 1600) ?? 'brand/hero-valentine.jpg');

  // ---------- Hero product ("The one everyone's ordering") ----------
  protected readonly heroProduct = computed(() => {
    const f = this.content()?.featuredProduct;
    if (f) {
      const full = this.allProducts().find((p) => p.id === f.id);
      return {
        id: f.id,
        slug: full?.slug ?? null,
        name: resolveProductName(this.locale(), f),
        image: this.img(f.primaryImageUrl),
        price: f.lowestPrice,
        discount: full?.isDiscounted ? full.discountPercent : null,
      };
    }
    const p = this.picks()[0];
    return p
      ? { id: p.id, slug: p.slug ?? null, name: this.name(p), image: this.img(p.primaryImageUrl), price: p.lowestPrice, discount: p.isDiscounted ? p.discountPercent : null }
      : null;
  });

  // ---------- Categories ----------
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType));
  protected readonly hx = texts({
    mk: { set: 'Комплет подарок', setSub: 'Изберете сами што ќе има во него' },
    en: { set: 'Gift set', setSub: 'Choose yourself what goes in it' },
    sq: { set: 'Set dhuratash', setSub: 'Zgjidhni vetë çfarë ka brenda' },
  });
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));

  private readonly covers = computed(() => covers([...this.types(), ...this.occasions()], this.allProducts()));
  /** The round tiles are about 116px wide (up to 190 on a computer): 320px copies are plenty. */
  protected cover(c: Category): string | null {
    return resolveAssetUrl(environment.apiUrl, this.covers().get(c.id) ?? null, 320);
  }

  // ---------- Countdown section (Storefront › Countdown section) ----------
  /** The owner's seasonal section (Valentine's, Mother's Day…): shown from its start until its end. */
  protected readonly campaign = computed(() => {
    const c = this.content();
    if (!c?.campaignEnabled || !c.campaignEndsAt || !c.campaignTitle) return null;
    const now = this.valNow();
    if (c.campaignStartsAt && now < Date.parse(c.campaignStartsAt)) return null;
    if (now >= Date.parse(c.campaignEndsAt)) return null;
    const l = this.locale();
    const link = splitLink(this.localPath(c.campaignLink?.trim() || '/shop'));
    return {
      eyebrow: c.campaignEyebrow ? resolveLocalizedText(l, c.campaignEyebrow, c.campaignEyebrowEn, c.campaignEyebrowSq) : '',
      title: resolveLocalizedText(l, c.campaignTitle, c.campaignTitleEn, c.campaignTitleSq),
      text: c.campaignText ? resolveLocalizedText(l, c.campaignText, c.campaignTextEn, c.campaignTextSq) : '',
      cta: c.campaignCtaLabel ? resolveLocalizedText(l, c.campaignCtaLabel, c.campaignCtaLabelEn, c.campaignCtaLabelSq) : this.t('ui.home.campCta'),
      path: link.path,
      query: link.query,
      style: campaignStyle(c.campaignColor),
    };
  });
  private readonly valCd = injectCountdown(() => this.content()?.campaignEndsAt ?? null);
  private readonly valNow = () => Date.now();
  protected readonly clock = computed(() => {
    const c = this.valCd();
    return [{ v: String(c.days), l: 'ui.home.days' }];
  });

  // ---------- Coins ----------
  protected readonly points = computed(() => this.auth.currentUser()?.points ?? 0);

  private readonly contactInfo = signal<ContactInfo | null>(null);

  constructor() {
    const seo = inject(SeoService);
    effect(() => {
      this.locale();
      const c = this.contactInfo();
      seo.set({
        title: this.t('ui.seo.homeTitle'),
        fullTitle: true,
        description: this.t('ui.seo.homeDesc'),
        path: '',
        image: this.content()?.bannerImageUrl ? this.heroImage() : null,
        jsonLd: [seo.storeLd(c?.phoneNumbers ?? [], c?.email ?? '', c?.instagramHandle ?? 'dekora.mk'), seo.websiteLd()],
      });
    });
    this.load();
    // Back on the tab with something still missing (the API was away): ask again.
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      void this.own.load();
      const doc = inject(DOCUMENT);
      const back = () => {
        if (doc.visibilityState === 'visible' && (!this.content() || !this.allProducts().length || !this.categories().length)) this.load(true);
      };
      doc.addEventListener('visibilitychange', back);
      inject(DestroyRef).onDestroy(() => doc.removeEventListener('visibilitychange', back));
    }
  }

  private readonly contactApi = inject(ContactInfoApi);
  private readonly contentApi = inject(HomepageContentApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly rulesApi = inject(BusinessRulesApi);
  /** Everything the page shows; `missing` = only what hasn't come yet. */
  private load(missing = false): void {
    if (!missing || !this.contactInfo()) this.contactApi.get().subscribe({ next: (c) => this.contactInfo.set(c), error: () => {} });
    if (!missing || !this.content()) this.contentApi.get().subscribe({ next: (c) => this.content.set(c), error: () => {} });
    if (!missing || !this.picks().length) this.productsApi.getTrending(12).subscribe({ next: (p) => this.picks.set(p), error: () => {} });
    if (!missing || !this.allProducts().length) this.productsApi.getAll().subscribe({ next: (p) => this.allProducts.set(p), error: () => {} });
    if (!missing || !this.season().length) this.productsApi.season().subscribe((s) => this.season.set(s));
    if (!missing || !this.categories().length)
      this.categoriesApi.getAll().subscribe({
        next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)),
        error: () => {},
      });
    if (!missing || !this.reviews().length) this.reviewsApi.getRecent(8).subscribe({ next: (r) => this.reviews.set(r), error: () => {} });
    if (!missing)
      this.rulesApi.get().subscribe({
        next: (r) => {
          this.coinMinimum.set(r.pointsRedemptionMinimum);
          this.coinValue.set(r.pointsRedemptionValue);
        },
        error: () => {},
      });
  }

  protected t(key: string, params?: Record<string, string | number>): string {
    return this.translation.translate(key, params);
  }

  protected link(...parts: (string | number)[]): (string | number)[] {
    return ['/', this.locale(), ...parts];
  }

  protected catQuery(c: Category): Record<string, string> {
    return { category: c.name };
  }

  protected catName(c: Category): string {
    return resolveProductName(this.locale(), c);
  }

  protected name(p: ProductListItem): string {
    return resolveProductName(this.locale(), p);
  }

  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null);
  }

  protected price(n: number): string {
    return this.t('ui.common.price', { price: formatDen(n) });
  }

  protected oldPrice(p: ProductListItem): string | null {
    return p.isDiscounted && p.basePrice > p.lowestPrice ? this.t('ui.common.price', { price: formatDen(p.basePrice) }) : null;
  }

  protected tag(p: ProductListItem): string | null {
    if (p.soldOut) return this.t('ui.common.soldOut');
    if (p.isDiscounted && p.discountPercent) return `−${p.discountPercent}%`;
    if (p.isFeatured) return this.t('ui.common.bestseller');
    return null;
  }

  protected toggleSave(p: ProductListItem): void {
    this.wishlist.toggle(p.id);
  }

  protected stars(n: number): string {
    return '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
  }

  protected firstName(full: string): string {
    return (full || '').trim().split(/\s+/)[0] || full;
  }

  private localPath(raw: string): string {
    if (/^https?:\/\//i.test(raw)) return raw;
    return `/${this.locale()}${raw.startsWith('/') ? raw : '/' + raw}`;
  }

  protected isExternal(url: string): boolean {
    return /^https?:\/\//i.test(url);
  }
}

