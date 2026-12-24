import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Category,
  HomepageContent,
  ProductListItem,
  ReviewAdmin,
  campaignStyle,
  resolveAssetUrl,
  resolveLocalizedText,
  resolveProductName,
} from '@dekora/shared';
import { BalloonPreview, Coin, EmText, Marquee, ProductCard, RibbonPreview, injectCountdown, splitLink } from '@dekora/ui';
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
import { INSTAGRAM_DM_URL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../../core/brand';
import { RevealOnScrollDirective } from '../../core/reveal/reveal-on-scroll.directive';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { GiftSets } from '../../components/gift-sets/gift-sets';
import { DecorHome } from '../../components/decor-home/decor-home';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';


type OccKind = 'love' | 'birthday' | 'anniversary' | 'thanks' | 'surprise' | 'mother' | 'graduation' | 'baby' | 'wedding' | 'flower';
const OCC_MATCH: [OccKind, RegExp][] = [
  ['love', /вљуб|valentin|love|dashuri/],
  ['birthday', /роден|birthday|ditëlindj|ditelindj/],
  ['anniversary', /годишнин|anniversar|përvjetor|pervjetor/],
  ['wedding', /свадб|венчав|wedding|dasm/],
  ['thanks', /благодар|thank|falemnder|faleminder/],
  ['surprise', /без повод|just because|pa arsye|изненад|surprise/],
  ['mother', /мајк|мама|mother|mom|nën|8 март|march/],
  ['graduation', /матур|дипл|gradua|diplom/],
  ['baby', /бебе|бебинa|baby|bebe|foshnj/],
];

const TINTS = ['#D9C3B8', '#E6D6CC', '#CFB5AA', '#EADDD3', '#D3BCB1', '#E2CFC6', '#CDB3A8', '#E9DCD3'];

/** Home (prototype Home.dc.html) — all sections, in the prototype's order. */
@Component({
  selector: 'app-home',
  imports: [TranslatePipe, RouterLink, RevealOnScrollDirective, Marquee, ProductCard, Coin, RibbonPreview, BalloonPreview, EmText, DecorHome, GiftSets],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly productsApi = inject(ProductsApi);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  protected readonly wishlist = inject(WishlistService);

  protected readonly dmUrl = INSTAGRAM_DM_URL;
  protected readonly igUrl = INSTAGRAM_URL;
  protected readonly igHandle = INSTAGRAM_HANDLE;
  protected readonly tints = TINTS;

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
  protected readonly heroCtaLink = computed(() => this.localPath(this.content()?.bannerCtaLink?.trim() || '/shop'));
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
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));

  /** Which drawing an occasion gets (matched on its MK/EN/AL name, so new ones still fit). */
  protected occKind(c: Category): OccKind {
    const hay = `${c.name} ${c.nameEn ?? ''} ${c.nameSq ?? ''}`.toLowerCase();
    for (const [kind, re] of OCC_MATCH) if (re.test(hay)) return kind;
    return 'flower';
  }
  protected readonly occCounts = computed(() => {
    const m = new Map<string, number>();
    for (const p of this.allProducts()) for (const c of p.categories) m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  });
  /** First three types are the illustrated tiles; any others become burgundy tiles. */
  protected readonly typeTiles = computed(() => this.types().slice(0, 3));
  protected readonly typeExtra = computed(() => this.types().slice(3));

  // ---------- Personalised demo ----------
  protected readonly demoName = signal('');
  /** Empty → a short default in the visitor's language; typed → exactly what they typed. */
  protected readonly ribbonText = computed(() => {
    this.locale();
    return this.demoName().trim() || this.t('ui.home.ribbonDefault');
  });
  protected readonly balloonText = computed(() => {
    this.locale();
    return this.demoName().trim() || this.t('ui.home.demoName');
  });
  protected readonly ribbonSize = computed(() => {
    const n = this.ribbonText().length;
    return n > 24 ? 15 : n > 18 ? 18 : 22;
  });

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
    return [
      { v: String(c.days), l: 'ui.home.days' },
      { v: c.hours, l: 'ui.home.hours' },
      { v: c.minutes, l: 'ui.home.min' },
      { v: c.seconds, l: 'ui.home.sec' },
    ];
  });

  // ---------- Coins ----------
  protected readonly points = computed(() => this.auth.currentUser()?.points ?? 0);

  // ---------- Instagram grid (the shop's own photos) ----------
  // The best of the shop, not the newest: "Most ordered" and "★ Top pick" first, real gifts before
  // small extras, what's in season first (the list already comes season-first), one of each kind
  // (a bouquet, a box, a teddy...) before a second of any, and not the ones already shown in Top
  // picks above unless there aren't enough others.
  protected readonly gramPhotos = computed(() => {
    const withPhoto = this.allProducts().filter((p) => p.primaryImageUrl && !p.soldOut);
    const shown = new Set(this.picks().slice(0, 8).map((p) => p.id));
    const typeNames = new Set(this.types().map((c) => c.name));
    const kind = (p: ProductListItem) => p.categories.find((c) => typeNames.has(c)) ?? p.categories[0] ?? '';
    const score = (p: ProductListItem, i: number) =>
      (p.isFeatured ? 6 : 0) + (p.isTrending ? 4 : 0) + (p.isAddon ? 0 : 3) + (p.isDiscounted ? 1 : 0) - (shown.has(p.id) ? 5 : 0) - i * 0.05;
    const ranked = withPhoto.map((p, i) => ({ p, s: score(p, i) })).sort((a, b) => b.s - a.s).map((x) => x.p);
    const out: ProductListItem[] = [];
    const kinds = new Map<string, number>();
    for (let round = 1; out.length < 6 && round <= 6; round++) {
      for (const p of ranked) {
        if (out.length >= 6) break;
        if (out.includes(p) || (kinds.get(kind(p)) ?? 0) >= round) continue;
        out.push(p);
        kinds.set(kind(p), (kinds.get(kind(p)) ?? 0) + 1);
      }
    }
    // Full rows only (3 per row on phones, 6 on computers) so the grid never looks broken.
    const n = out.length >= 6 ? 6 : out.length >= 3 ? 3 : 0;
    return out.slice(0, n).map((p) => ({ id: p.slug || p.id, src: this.img(p.primaryImageUrl), alt: this.name(p) }));
  });

  private readonly contactInfo = signal<ContactInfo | null>(null);

  constructor() {
    inject(ContactInfoApi).get().subscribe({ next: (c) => this.contactInfo.set(c), error: () => {} });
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
    inject(HomepageContentApi).get().subscribe({ next: (c) => this.content.set(c), error: () => {} });
    this.productsApi.getTrending(12).subscribe({ next: (p) => this.picks.set(p), error: () => {} });
    this.productsApi.getAll().subscribe({ next: (p) => this.allProducts.set(p), error: () => {} });
    inject(CategoriesApi).getAll().subscribe({
      next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)),
      error: () => {},
    });
    inject(ReviewsApi).getRecent(8).subscribe({ next: (r) => this.reviews.set(r), error: () => {} });
    inject(BusinessRulesApi).get().subscribe({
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

  protected onDemoInput(e: Event): void {
    this.demoName.set((e.target as HTMLInputElement).value);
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

export function formatDen(n: number): string {
  return Math.round(n).toLocaleString('en-US').replace(/,/g, '.');
}
