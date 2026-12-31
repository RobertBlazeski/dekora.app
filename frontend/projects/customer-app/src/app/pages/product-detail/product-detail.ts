import { of } from 'rxjs';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { DOCUMENT, Location, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { RecentlyViewedService } from '../../core/recently-viewed.service';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { boxScale,
  AddonSuggestion,
  Category,
  GiftVersion,
  SwapGroup,
  ProductColorGroup,
  ProductDetail as ProductDetailModel,
  ProductExtra,
  ProductListItem,
  Review,
  SelectedColorChoice,
  resolveAssetUrl,
  resolveLocalizedText,
  resolveProductName,
  colourName,
  assetSrcset,
  customPrice,
  customFee,
} from '@dekora/shared';
import { BalloonPreview, BottomSheet, BoxLookPic, FreeDelivery, Coin, EmText, ProductCard, RibbonPreview, RoseCount, SaveHeart, TiedRibbon } from '@dekora/ui';
import { Why, makesIt, orderBy, whyTogether } from '@dekora/shared';
import { WhyLine } from '../../components/why/why';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { MONTHS_LONG } from '../../shell/who.service';
import { PeopleService } from '../../core/people.service';
import { fill, texts } from '../../core/texts';
import { cardIdeas, ribbonIdeas } from '../../core/words';
import { environment } from '../../../environments/environment';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { GiftAddons } from '../../components/gift-addons/gift-addons';
import { AddonChoice, AddonQuickView, asPhotoGroups, choiceSummary, defaultChoice, missingColours } from '../../components/gift-addons/addon-quick-view';
import { CoinProgress } from '../../components/coin-progress/coin-progress';
import { CallLine } from '../../components/call-line/call-line';
import { SITE_URL, SeoService } from '../../core/seo.service';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { ReviewsApi } from '../../core/api/reviews.api';
import { AuthService } from '../../core/auth/auth.service';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { CartService } from '../../core/cart/cart.service';
import { FlyToCartService } from '../../core/cart/fly-to-cart.service';
import { Handoff, TappedCard } from '../../core/tapped-card.service';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import {
  LetteringType,
  buildPersonalNote,
  inferLetteringType,
} from '../../core/personalisation';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDay } from '../../core/dates';
import { formatDen } from '../../core/money';
import { isMissing, loadFailure } from '../../core/load-failure';
import { GoogleReview } from '../../components/google-review/google-review';
import { PickedPhoto, ReviewPhotoPicker, ReviewPhotoStrip } from '../../components/review-photos/review-photos';
import { TryAgain } from '../../components/try-again/try-again';

type SizeMode = 'none' | 'fixed' | 'custom';
type ReviewStep = 'form' | 'sending' | 'done';

const TINTS = ['#D9C3B8', '#E6D6CC', '#CFB5AA', '#EADDD3', '#D3BCB1', '#E2CFC6', '#CDB3A8', '#E9DCD3'];
const REVIEW_TAGS = ['ui.pd.tagWrapping', 'ui.pd.tagOnTime', 'ui.pd.tagLoved', 'ui.pd.tagLettering'];
const STAR_WORDS = ['ui.pd.pickStar', 'ui.pd.star1', 'ui.pd.star2', 'ui.pd.star3', 'ui.pd.star4', 'ui.pd.star5'];

/** Product page (prototype Main.dc.html). */
@Component({
  selector: 'app-product-detail',
  imports: [TranslatePipe, RouterLink, NgTemplateOutlet, Coin, EmText, ProductCard, SaveHeart, BottomSheet, RibbonPreview, BalloonPreview, FreeDelivery, CoinProgress, CallLine, GiftAddons, AddonQuickView, BoxLookPic, RoseCount, TiedRibbon, WhyLine, TryAgain, GoogleReview, ReviewPhotoPicker, ReviewPhotoStrip],
  templateUrl: './product-detail.html',
  styleUrls: ['./product-detail.scss', './product-detail-sales.scss'],
})
export class ProductDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly viewed = inject(RecentlyViewedService);
  private readonly productsApi = inject(ProductsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  protected readonly wishlist = inject(WishlistService);
  protected readonly translation = inject(TranslationService);
  protected readonly cartSvc = this.cart;

  private readonly addBtn = viewChild<ElementRef<HTMLElement>>('addBtn');
  private readonly reviewsEl = viewChild<ElementRef<HTMLElement>>('reviewsSection');

  protected readonly tints = TINTS;
  protected readonly shop = inject(ShopSettingsStore);
  private readonly marketing = inject(MarketingTagsService);
  protected readonly reviewCoins = this.shop.reviewCoins;
  protected readonly reviewPhotoCoins = this.shop.reviewPhotoCoins;
  /** Personalisation price and limits from the owner's Storefront settings. */
  protected readonly personal = this.shop.personal;

  protected readonly product = signal<ProductDetailModel | null>(null);
  /** The product couldn't load (no connection, the shop restarting): a 'try again', never 'not found'. */
  protected readonly failed = signal(false);
  private readonly failure = loadFailure();
  private loadingId = '';
  protected readonly categories = signal<Category[]>([]);
  protected readonly reviews = signal<Review[]>([]);
  protected readonly alsoOrdered = signal<ProductListItem[]>([]);
  protected readonly trending = signal<ProductListItem[]>([]);
  protected readonly coinRate = signal(0.05);

  // ---------- selection ----------
  protected readonly photoIndex = signal(0);
  protected readonly sizeMode = signal<SizeMode>('none');
  protected readonly selectedSizeName = signal<string | null>(null);
  protected readonly customSizeQuantity = signal(10);
  protected readonly selectedColorByGroup = signal<Record<string, string>>({});
  /** Groups the customer still has to pick a colour in (shown after they tap "Add" too early). */
  protected readonly colourMissing = signal<Set<string>>(new Set());
  protected readonly selectedExtraNames = signal<Set<string>>(new Set());
  protected readonly selectedExtraTexts = signal<Record<string, string>>({});
  protected readonly lettering = signal('');
  protected readonly cardOpen = signal(false);
  protected readonly cardMessage = signal('');
  protected readonly note = signal('');

  // ---------- add-to-bag choreography ----------
  protected readonly flying = signal(false);
  protected readonly people = inject(PeopleService);
  protected readonly fill = fill;
  /** This very gift was already ordered for the person of this visit: a friendly word, not a stop. */
  protected readonly gave = computed(() => {
    const p = this.product(), d = p && this.isBrowser ? this.people.gaveAt(p.id) : null;
    return d ? `${d.getDate()} ${MONTHS_LONG[this.locale()][d.getMonth()]} ${d.getFullYear()}` : null;
  });
  /** What people usually write, with the name of whoever this visit is for. */
  protected readonly ideas = computed(() => ribbonIdeas(this.locale(), this.people.name(), this.people.rel(), this.letterMax()).slice(0, 6));
  protected readonly cardLines = computed(() => cardIdeas(this.locale(), this.people.rel()).slice(0, 3));
  /** The bouquet made with the customer's own photos: how they get to us must not be a footnote. */
  protected readonly ownPhotos = computed(() => !!this.product()?.customTextEnabled && /фотограф|photo/i.test(`${this.product()?.name} ${this.product()?.nameEn ?? ''}`));
  protected readonly x = texts({
    mk: { gave: 'Веќе подарено за {name}: нарачано на {d}.', other: 'Погледнете нешто ново', photos: 'Фотографиите ни ги праќате на Instagram штом ќе нарачате. Ќе ве потсетиме на потврдата.' },
    en: { gave: 'Already given to {name}: ordered on {d}.', other: 'See something new', photos: 'You send us the photos on Instagram once you have ordered. We will remind you on the confirmation.' },
    sq: { gave: 'Tashmë e dhuruar për {name+}: porositur më {d}.', other: 'Shihni diçka të re', photos: 'Fotot na i dërgoni në Instagram sapo të porosisni. Do t’jua kujtojmë te konfirmimi.' },
  });
  /** Long names stay whole on the ribbon of a small phone. */
  protected readonly ribbonSize = computed(() => {
    const n = this.lettering().trim().length;
    return n > 26 ? 12 : n > 21 ? 14 : n > 16 ? 16 : null;
  });
  private ownName = '';
  protected write(w: string): void {
    this.lettering.set(w.slice(0, this.letterMax()));
  }
  private readonly fly = inject(FlyToCartService);
  private readonly tapped = inject(TappedCard);
  /** The tapped card's photo, name and price: shown at once while the gift itself is loading. */
  protected readonly early = signal<Handoff | null>(null);
  protected readonly bagSheet = signal(false);
  /** The bag lines there before the last "add": the sheet shows the new ones as photos, the rest as a list. */
  private readonly bagBefore = signal<Set<string>>(new Set());
  protected readonly justAdded = computed(() => this.cart.cartItems().filter((i) => !this.bagBefore().has(i.id)));
  protected readonly alreadyIn = computed(() => this.cart.cartItems().filter((i) => this.bagBefore().has(i.id)));
  protected joinNames(list: { productName: string }[]): string {
    return list.map((i) => i.productName).join(' + ');
  }
  protected sumOf(list: { unitPrice: number; quantity: number }[]): number {
    return list.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  }
  protected readonly lastAdded = signal<{ name: string; summary: string; lettering: string; price: number; image: string | null; extras: { name: string; price: number }[] } | null>(null);

  // ---------- little surprises on the page (add-ons picked before adding) ----------
  protected readonly pageAddons = signal<AddonSuggestion[]>([]);
  private readonly addonDetails = signal<Record<string, ProductDetailModel>>({});
  /** Ticked add-ons: they go into the bag together with this product. */
  protected readonly addonPicks = signal<Record<string, AddonChoice>>({});
  protected readonly addonViewId = signal<string | null>(null);
  protected readonly addonView = computed(() => {
    const id = this.addonViewId();
    return id ? (this.addonDetails()[id] ?? null) : null;
  });
  protected readonly addonViewPressed = signal(false);
  /** The quick view opens on what was picked, else on the size that fits this gift. */
  protected readonly addonViewStart = computed(() => {
    const d = this.addonView();
    if (!d) return null;
    return this.addonPicks()[d.id] ?? defaultChoice(d, this.pageAddons().find((a) => a.id === d.id)?.suggestedSize);
  });
  // ---------- "Направете го посебен": the gift alone, with a small gift, a big gesture ----------
  protected readonly versions = signal<GiftVersion[]>([]);
  /** Which version the picks are now: 'none', a version, or 'custom' (picked by hand). */
  protected readonly versionState = computed<'none' | 'small' | 'big' | 'custom'>(() => {
    const ids = Object.keys(this.addonPicks()).sort().join(',');
    if (!ids) return 'none';
    const v = this.versions().find((x) => x.items.map((i) => i.id).sort().join(',') === ids);
    return v ? v.key : 'custom';
  });
  protected readonly versionCards = computed(() => {
    const p = this.product();
    const vs = this.versions();
    if (!p || !vs.length) return [];
    const base = this.unitPrice();
    const own = this.img(p.images[0]?.url ?? null);
    return [
      { key: 'none' as const, title: 'ui.pd.vJust', sub: this.name(), price: base, photos: [own], items: [] as AddonSuggestion[] },
      ...vs.map((v) => ({
        key: v.key,
        title: v.key === 'big' ? 'ui.pd.vBig' : 'ui.pd.vWith.' + this.kindOf(v.items[0]),
        sub: v.items.map((i) => '+ ' + this.addonName(i)).join(', '),
        price: base + v.items.reduce((n, i) => n + (this.addonPicks()[i.id]?.price ?? i.lowestPrice), 0),
        photos: [own, ...v.items.map((i) => this.img(i.primaryImageUrl))],
        items: v.items,
      })),
    ];
  });
  protected chooseVersion(key: 'none' | 'small' | 'big'): void {
    const p = this.product();
    if (!p) return;
    this.addonPicks.set({});
    this.marketing.track('version_selected', { item_id: p.id, version: key, page: 'product' });
    if (key === 'none') return;
    const v = this.versions().find((x) => x.key === key);
    if (!v) return;
    // One tap puts every product of the version in; colours left as in the photo. A product
    // whose details are still loading joins as soon as they arrive.
    for (const a of v.items) {
      const d = this.addonDetails()[a.id];
      if (d) this.addonPicks.update((m) => ({ ...m, [a.id]: defaultChoice(d, a.suggestedSize) }));
      else
        this.productsApi.getById(a.id).subscribe({
          next: (x) => {
            this.addonDetails.update((m) => ({ ...m, [x.id]: x }));
            this.addonPicks.update((m) => ({ ...m, [a.id]: defaultChoice(x, a.suggestedSize) }));
          },
          error: () => {},
        });
    }
  }

  /** What's in the set now, with photos: "Вклучено во комплетот". */
  protected readonly pickedItems = computed(() => {
    const picks = this.addonPicks();
    const seen = new Map<string, AddonSuggestion>();
    for (const a of [...this.versions().flatMap((v) => v.items), ...this.swapExtra(), ...this.pageAddons()]) if (a.id in picks && !seen.has(a.id)) seen.set(a.id, a);
    return [...seen.values()];
  });
  /** "Додај уште нешто": everything else, not what the stage already shows. */
  protected readonly moreAddons = computed(() => {
    const onStage = new Set(this.versions().flatMap((v) => v.items.map((i) => i.id)));
    const l = this.pageAddons().filter((a) => !onStage.has(a.id));
    return l.length >= 2 ? l : this.pageAddons();
  });
  /** What kind of thing an add-on is, for "Со мече" / "Со слатко" / "Со букет". */
  protected kindOf(a: { name: string } | undefined): 'bear' | 'sweets' | 'bouquet' | 'gift' {
    const n = (a?.name ?? '').toLowerCase();
    if (/мече|мечка|плишан/.test(n)) return 'bear';
    if (/ferrero|raffaello|kinder|bueno|фереро|рафаело|киндер|чоколад|бонбон|слатк/.test(n)) return 'sweets';
    if (/букет|рози|ружи|роза/.test(n)) return 'bouquet';
    return 'gift';
  }
  /** The suggested first add-on, shown faintly in the stage while nothing is added. */
  protected readonly ghost = computed(() => this.versions().find((v) => v.key === 'small')?.items[0] ?? null);
  protected readonly stageTotal = computed(() => this.unitPrice() + this.picksTotal());

  // ---------- "Смени": a sheet with similar things, bigger ones, a teddy with sweets ----------
  protected readonly swapFor = signal<AddonSuggestion | null>(null);
  protected readonly swapGroups = signal<SwapGroup[] | null>(null);
  protected swapPick(a: AddonSuggestion): void {
    const p = this.product();
    if (!p) return;
    this.swapFor.set(a);
    this.swapGroups.set(null);
    const inSet = Object.keys(this.addonPicks());
    this.productsApi.getSwap(p.id, a.id, inSet).subscribe({
      next: (g) => {
        if (this.swapFor()?.id !== a.id) return;
        this.swapGroups.set(g);
        for (const x of g.flatMap((y) => y.options.flat()))
          if (!this.addonDetails()[x.id])
            this.productsApi.getById(x.id).subscribe({ next: (d) => this.addonDetails.update((m) => ({ ...m, [d.id]: d })), error: () => {} });
      },
      error: () => this.swapGroups.set([]),
    });
  }
  protected optionName(o: AddonSuggestion[]): string {
    return o.map((x) => this.addonName(x)).join(' + ');
  }
  protected optionPrice(o: AddonSuggestion[]): number {
    return o.reduce((n, x) => n + x.lowestPrice, 0);
  }
  /** "+120 ден", "−50 ден" or "иста цена", against what's being changed. */
  /** "1,6 м", "40 см" for teddy rows; the named rows (similar, bigger…) from the dictionary. */
  protected swLabel(key: string): string {
    const m = /^cm(\d+)$/.exec(key);
    if (!m) return this.t('ui.pd.sw.' + key);
    const cm = +m[1];
    return cm >= 100 ? `${String(cm / 100).replace('.', ',')} ${this.t('ui.pd.unitM')}` : `${cm} ${this.t('ui.pd.unitCm')}`;
  }
  protected optionDelta(o: AddonSuggestion[]): string {
    const was = this.swapFor();
    if (!was) return '';
    const d = this.optionPrice(o) - this.pickPrice(was);
    if (Math.abs(d) < 1) return this.t('ui.pd.swSame');
    return (d > 0 ? '+' : '−') + this.den(Math.abs(d)) + ' ' + this.translation.translate('ui.cur');
  }
  protected takeSwap(o: AddonSuggestion[]): void {
    const was = this.swapFor();
    const p = this.product();
    if (!was || !p) return;
    this.unpick(was.id);
    let ask: AddonSuggestion | null = null;
    for (const a of o) {
      const d = this.addonDetails()[a.id];
      if (!d || d.customSizeEnabled) continue;
      const c = defaultChoice(d, a.suggestedSize);
      if (missingColours(d, c).length) ask ??= a;
      else this.addonPicks.update((m) => ({ ...m, [a.id]: c }));
    }
    // Keep the swapped things findable for the stage list even when they weren't suggested before.
    this.swapExtra.update((l) => [...l.filter((x) => !o.some((y) => y.id === x.id)), ...o]);
    this.marketing.track('addon_swapped', { item_id: p.id, from: was.id, to: o.map((x) => x.id).join(','), page: 'product' });
    this.swapFor.set(null);
    if (ask) setTimeout(() => this.openAddonView(ask!), 320);
  }
  private readonly swapExtra = signal<AddonSuggestion[]>([]);
  protected removePick(a: AddonSuggestion): void {
    this.unpick(a.id);
  }

  // ---------- families: the same teddy in other colours, and the other sizes ----------
  protected readonly family = signal<ProductListItem[]>([]);
  private readonly myFamilyKey = computed(() => this.family().find((f) => f.id === this.product()?.id)?.familyKey ?? null);
  /** "Колку големо?": one chip per size (30 см, 40 см, 1 м…), each opening a teddy in that size. */
  protected readonly familySizes = computed(() => {
    const keys = new Map<string, { key: string; label: string; price: number; target: ProductListItem }>();
    const mine = this.product();
    const myColour = this.family().find((f) => f.id === mine?.id)?.colorFamily;
    for (const f of this.family()) {
      if (!f.familyKey || f.soldOut) continue;
      const label = (this.locale() === 'en' ? f.familyLabelEn : this.locale() === 'sq' ? f.familyLabelSq : f.familyLabel) ?? f.familyLabel ?? '';
      const short = label.match(/(\d[\d.,]*\s*(см|м|cm|m))$/)?.[1] ?? label;
      const have = keys.get(f.familyKey);
      // Within a size, go to the same colour as this one when there is one.
      if (!have) keys.set(f.familyKey, { key: f.familyKey, label: short, price: f.lowestPrice, target: f });
      else {
        have.price = Math.min(have.price, f.lowestPrice);
        if (f.colorFamily && f.colorFamily === myColour) have.target = f;
      }
    }
    return [...keys.values()].sort((a, b) => a.price - b.price);
  });
  /** The colours of this teddy's size. */
  protected readonly familyColours = computed(() => this.family().filter((f) => f.familyKey && f.familyKey === this.myFamilyKey()));
  protected familyLink(f: ProductListItem): (string | number)[] {
    return this.link('product', f.slug || f.id);
  }

  // ---------- sizes: price per rose ----------
  /** "Со 25 рози секоја роза излегува најевтино: 63 ден", when every size states its roses (9+). */
  /** Only roses in it: no teddy, no sweets, nothing else that a price per rose would hide.
   * Boxes and sets with Ferrero, a bear etc. keep "Големина" and get no per-rose line. */
  protected readonly rosesOnly = computed(() => {
    const t = this.product()?.traits;
    if (!t) return false;
    return (t.hasRoses ?? t.autoHasRoses) && !(t.hasBear ?? t.autoHasBear) && !(t.hasSweets ?? t.autoHasSweets);
  });
  protected readonly perRose = computed(() => {
    const p = this.product();
    if (!p?.sizesEnabled || p.sizes.length < 2 || !this.rosesOnly()) return null;
    if (!p.sizes.every((s) => (s.roseCount ?? 0) >= 9)) return null;
    const each = p.sizes.map((s) => ({ n: s.roseCount!, per: Math.round((s.discountedPrice ?? s.price) / s.roseCount!) }));
    const best = each.reduce((a, b) => (b.per < a.per ? b : a));
    return best;
  });
  protected readonly sizeLabel = computed(() => {
    const p = this.product();
    if (this.rosesOnly() && p?.sizes.length && p.sizes.every((s) => (s.roseCount ?? 0) > 0)) return 'ui.pd.howManyRoses';
    return 'ui.pd.size';
  });

  /** The owner's drawing of this size of the box, bigger when more is inside. */
  private readonly boxes = computed(() => {
    const l = this.product()?.boxLook;
    return new Map((l?.sizes ?? []).map((s) => [s.name, { ...s, scale: boxScale(l!, s.r, s.s, l!.sizes) }]));
  });
  /** The box and the roses in the colours chosen below, so the drawing is the gift being ordered. */
  private chosenHex(what: RegExp): string | null {
    const g = this.product()?.colorGroups.find((x) => what.test(x.name.toLowerCase())), c = g && this.selectedColorByGroup()[g.name];
    return (c && g.colors.find((x) => x.name === c)?.hexValue) || null;
  }
  protected readonly boxHex = computed(() => this.chosenHex(/кути|box|kuti/));
  protected readonly roseHex = computed(() => this.chosenHex(/роз|цве|rose/));
  protected boxOf(name: string) {
    return this.boxes().get(name) ?? null;
  }
  protected readonly maxRoses = computed(() => Math.max(1, ...(this.product()?.sizes ?? []).map((s) => s.roseCount ?? 0)));
  protected readonly tone = computed(() => this.catalogue.byId().get(this.product()?.id ?? '')?.colorFamily ?? this.product()?.traits?.colorFamily ?? this.product()?.traits?.autoColorFamily ?? 'red');
  /** The next bigger size, said as what it adds: "+10 рози за 670 ден". */
  protected readonly nextSize = computed(() => {
    const p = this.product();
    if (this.sizeMode() !== 'fixed' || !p || p.sizes.length < 2) return null;
    const price = (s: { discountedPrice: number | null; price: number }) => s.discountedPrice ?? s.price;
    const sorted = [...p.sizes].sort((a, b) => price(a) - price(b));
    const i = sorted.findIndex((s) => s.name === this.selectedSizeName());
    const now = sorted[i];
    const next = sorted[i + 1];
    if (!now || !next) return null;
    const roses = this.sizeLabel() === 'ui.pd.howManyRoses' ? (next.roseCount ?? 0) - (now.roseCount ?? 0) : 0;
    return { name: next.name, label: this.sizeName(next), extra: price(next) - price(now), roses };
  });

  // ---------- why it goes together ----------
  protected readonly catalogue = inject(CatalogueStore);
  protected readonly quick = inject(QuickAddService);
  protected readonly stageWhy = computed<Why[]>(() => {
    const all = this.catalogue.byId();
    const main = all.get(this.product()?.id ?? '');
    const other = all.get(this.pickedItems()[0]?.id ?? '');
    return main && other ? whyTogether(main, other) : [];
  });
  /** Is it there before the occasion coming up (when this gift is for it)? */
  protected readonly inTime = computed(() => {
    const s = this.seasonNext();
    if (!s || !this.product()?.categories.includes(s.category)) return null;
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + s.daysLeft);
    const by = orderBy(day, now, this.shop.deliveryRules());
    const c = this.categories().find((x) => x.name === s.category);
    return { state: makesIt(day, now, this.shop.deliveryRules()), by: by ? this.shop.dayMonth(by) : '', name: c ? resolveProductName(this.locale(), c) : s.category };
  });
  private readonly seasonNext = signal<{ category: string; daysLeft: number } | null>(null);

  // ---------- three facts by the button ----------
  protected readonly arrival = computed(() => this.shop.arrivalWords());
  /** Free delivery reached / close / the coins line, for what's being added now. */
  protected readonly nudge = computed(() => this.shop.deliveryNudge(this.unitPrice() + this.picksTotal()));

  /** With reviews: the best one, right under the price. */
  protected readonly bestReview = computed(() => {
    const r = this.reviews().filter((x) => x.rating >= 4 && x.text.trim().length >= 12);
    if (!r.length) return null;
    return [...r].sort((a, b) => b.rating - a.rating || Math.min(b.text.length, 160) - Math.min(a.text.length, 160))[0];
  });

  /** "Во тренд": nothing below half this gift's price, at most one teddy, not this one. */
  protected readonly trendingShown = computed(() => {
    const p = this.product();
    const half = this.unitPrice() / 2;
    let bears = 0;
    return this.trending().filter((t) => {
      if (t.id === p?.id || t.lowestPrice < half) return false;
      if (t.categories.includes('Мечиња')) {
        bears++;
        if (bears > 1) return false;
      }
      return true;
    });
  });

  protected readonly picksTotal = computed(() => Object.values(this.addonPicks()).reduce((n, c) => n + c.price, 0));
  protected readonly picksCount = computed(() => Object.keys(this.addonPicks()).length);
  /** "Плишано мече (Големо · Розова) — 680 ден" for each pick: shown in, and copied into, the Instagram message. */
  protected readonly picksLines = computed(() =>
    Object.entries(this.addonPicks()).flatMap(([id, c]) => {
      const d = this.addonDetails()[id];
      if (!d) return [];
      const sum = choiceSummary(d, c, this.locale());
      return [`${resolveProductName(this.locale(), d)}${sum ? ' (' + sum + ')' : ''} — ${formatDen(c.price)} ${this.translation.translate('ui.cur')}`];
    }),
  );
  /** The "Complete the gift" quick view is open inside the bag sheet. */
  protected readonly addonPeek = signal(false);

  // ---------- DM ----------
  protected readonly dmOpen = signal(false);
  protected readonly dmMessage = signal('');
  protected readonly dmCopied = signal(false);

  // ---------- reviews ----------
  protected readonly reviewOpen = signal(false);
  protected readonly reviewStep = signal<ReviewStep>('form');
  // No stars chosen until they tap one: the same coins for any number of stars.
  protected readonly stars = signal(0);
  protected readonly reviewPhotos = signal<PickedPhoto[]>([]);
  /** The answer to their review: coins it brings (0 = none), and when. */
  protected readonly sent = signal<Review | null>(null);
  protected readonly starAnim = signal(0);
  protected readonly reviewText = signal('');
  protected readonly reviewTags = signal<string[]>([]);
  protected readonly reviewName = signal('');
  protected readonly reviewError = signal(false);
  protected readonly mine = signal<{ stars: number; text: string; tags: string[]; photos: string[] } | null>(null);
  protected readonly starList = [1, 2, 3, 4, 5];
  protected readonly tagKeys = REVIEW_TAGS;
  protected readonly sparks = Array.from({ length: 10 }, (_, i) => ({ a: i * 36 + 'deg', d: 0.8 + (i % 3) * 0.03 + 's', gold: i % 2 === 0 }));
  protected readonly fallingCoins = [
    { x: '-60px', d: '1.20s' },
    { x: '40px', d: '1.36s' },
    { x: '-20px', d: '1.52s' },
    { x: '70px', d: '1.68s' },
    { x: '-45px', d: '1.84s' },
  ];

  // ---------- derived ----------
  protected readonly locale = this.translation.currentLocale;
  protected readonly name = computed(() => {
    const p = this.product();
    return p ? resolveProductName(this.locale(), p) : '';
  });
  /** Name with the last word in italic (prototype: "Red rose *bouquet*"). */
  protected readonly nameEm = computed(() => {
    const words = this.name().trim().split(/\s+/);
    if (words.length < 2) return this.name();
    const last = words.pop();
    return `${words.join(' ')} *${last}*`;
  });
  protected readonly description = computed(() => {
    const p = this.product();
    return p ? resolveLocalizedText(this.locale(), p.description, p.descriptionEn, p.descriptionSq) : '';
  });
  /** The product's type (Кутии, Букети…) if it has one, else its first category. */
  private readonly mainCategory = computed(() => {
    const p = this.product();
    if (!p) return null;
    const cats = this.categories();
    return p.categories.map((n) => cats.find((c) => c.name === n)).find((c) => c?.isProductType) ?? cats.find((c) => c.name === p.categories[0]) ?? null;
  });
  protected readonly categoryLabel = computed(() => {
    const first = this.mainCategory();
    return first ? resolveProductName(this.locale(), first) : this.product()?.categories[0] ?? '';
  });
  /** The breadcrumb's address, the same as that page's canonical: types are ?type=, with their own pages for teddies and bouquets. */
  private readonly categoryPath = computed(() => {
    const c = this.mainCategory();
    if (!c) return null;
    if (!c.isProductType) return `shop?category=${encodeURIComponent(c.name)}`;
    if (c.name === 'Мечиња') return 'teddies';
    if (c.name === 'Букети') return 'bouquets';
    return `shop?type=${encodeURIComponent(c.name)}`;
  });
  protected readonly images = computed(() => this.product()?.images ?? []);

  // ---------- the photo: swipe, arrows, "2 од 6 мечиња" ----------
  private readonly location = inject(Location);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  /** The other teddies of this size, in a fixed order (by colour), this one included. */
  protected readonly bearRow = computed(() => {
    const p = this.product();
    const row = this.familyColours().filter((f) => !f.soldOut || f.id === p?.id);
    if (!p || row.length < 2 || !row.some((f) => f.id === p.id)) return [] as ProductListItem[];
    const order = ['red', 'pink', 'purple', 'cream', 'beige', 'brown', 'gold', 'blue'];
    const rank = (f: ProductListItem) => (order.indexOf(f.colorFamily ?? '') + 1 || 99);
    return [...row].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  });
  /** This product's own photos; for a teddy, the other teddies of its size around them. */
  protected readonly slides = computed(() => {
    const p = this.product();
    if (!p) return [] as { key: string; pid: string; url: string | null; photo: number }[];
    const own = this.images().map((im, i) => ({ key: 'o' + im.id, pid: p.id, url: im.url as string | null, photo: i }));
    const row = this.bearRow();
    if (!row.length) return own;
    return row.flatMap((f) => (f.id === p.id ? own : [{ key: 'f' + f.id, pid: f.id, url: f.primaryImageUrl, photo: 0 }]));
  });
  protected readonly slideAt = signal(0);
  /** The slide showing now, as the product and photo say. */
  private readonly currentSlide = computed(() => {
    const p = this.product();
    return Math.max(0, this.slides().findIndex((x) => x.pid === p?.id && x.photo === this.photoIndex()));
  });
  /** "2 од 6 мечиња", or "2 од 4 слики" for a product with several photos of its own. */
  protected readonly photoLabel = computed(() => {
    const row = this.bearRow();
    const s = this.slides()[this.slideAt()];
    if (row.length && s) return this.t('ui.pd.nOfBears', { a: row.findIndex((f) => f.id === s.pid) + 1, b: row.length });
    if (this.images().length > 1) return this.t('ui.pd.nOfPhotos', { a: this.photoIndex() + 1, b: this.images().length });
    return '';
  });
  private readonly preloaded: Record<string, ProductDetailModel> = {};
  private trackTimer: ReturnType<typeof setTimeout> | undefined;
  protected near(i: number): boolean {
    return Math.abs(i - this.slideAt()) <= 1;
  }
  protected slideImg(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url, 1080);
  }
  protected onTrack(): void {
    clearTimeout(this.trackTimer);
    this.trackTimer = setTimeout(() => this.settle(), 110);
  }
  /** The swipe has come to rest: that photo, or that teddy. */
  private settle(): void {
    const el = this.track()?.nativeElement;
    const p = this.product();
    if (!el || !p) return;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    this.slideAt.set(i);
    const s = this.slides()[i];
    if (!s) return;
    if (s.pid === p.id) this.photoIndex.set(s.photo);
    else this.switchTo(s.pid);
    this.preloadAround(i);
  }
  protected slideBy(dir: -1 | 1): void {
    const el = this.track()?.nativeElement;
    if (!el) return;
    const i = Math.max(0, Math.min(this.slides().length - 1, this.slideAt() + dir));
    el.scrollTo({ left: i * el.clientWidth, behavior: this.reducedMotion() ? 'auto' : 'smooth' });
  }
  private reducedMotion(): boolean {
    return !!this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  /** Only the two neighbours are fetched ahead. */
  private preloadAround(i: number): void {
    for (const j of [i - 1, i + 1]) {
      const s = this.slides()[j];
      if (s && s.pid !== this.product()?.id && !this.preloaded[s.pid])
        this.productsApi.getById(s.pid).subscribe({ next: (d) => (this.preloaded[s.pid] = d), error: () => {} });
    }
  }
  private switchTo(pid: string): void {
    const go = (d: ProductDetailModel) => {
      if (this.slides()[this.slideAt()]?.pid !== pid) return;
      this.load(d.id, d);
      // The address follows, without a new step in the history: Back leaves the product.
      this.location.replaceState(this.router.serializeUrl(this.router.createUrlTree(this.link('product', d.slug || d.id))));
      this.marketing.track('bear_swiped', { item_id: d.id, page: 'product' });
    };
    const cached = this.preloaded[pid];
    if (cached) go(cached);
    else this.productsApi.getById(pid).subscribe({ next: (d) => ((this.preloaded[pid] = d), go(d)), error: () => {} });
  }

  // ---------- full-screen photo: two fingers zoom, a big "Затвори" ----------
  protected readonly zoomUrl = signal<string | null>(null);
  protected readonly zoom = signal({ s: 1, x: 0, y: 0 });
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { d: number; s: number } | null = null;
  protected openZoom(url: string | null): void {
    const u = resolveAssetUrl(environment.apiUrl, url, 1600);
    if (!u) return;
    this.zoom.set({ s: 1, x: 0, y: 0 });
    this.zoomUrl.set(u);
  }
  protected closeZoom(): void {
    this.zoomUrl.set(null);
    this.pointers.clear();
    this.pinch = null;
  }
  protected zDown(e: PointerEvent): void {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: this.zoom().s };
    }
  }
  protected zMove(e: PointerEvent): void {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()];
      const s = Math.max(1, Math.min(4, (this.pinch.s * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, this.pinch.d)));
      this.zoom.update((z) => (s === 1 ? { s: 1, x: 0, y: 0 } : { ...z, s }));
    } else if (this.pointers.size === 1 && this.zoom().s > 1) {
      this.zoom.update((z) => ({ ...z, x: z.x + (e.clientX - prev.x), y: z.y + (e.clientY - prev.y) }));
    }
  }
  protected zUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
  }
  protected readonly photoUrl = computed(() => resolveAssetUrl(environment.apiUrl, this.images()[this.photoIndex()]?.url ?? null, 1080));
  /** The main photo in every size, so a phone takes the 640/1080 copy and a big screen the 1600 one. */
  protected readonly photoSrcset = computed(() => assetSrcset(environment.apiUrl, this.images()[this.photoIndex()]?.url ?? null, [640, 1080, 1600]));

  protected readonly letteringType = computed<LetteringType>(() => {
    const p = this.product();
    if (!p) return 'none';
    // The owner's choice in the product wizard wins; older products fall back to their type.
    return p.letteringType ?? inferLetteringType(p, this.categories());
  });
  /** Whether this product offers the handwritten card (owner's switch in the wizard). */
  protected readonly cardEnabled = computed(() => this.product()?.cardEnabled !== false);
  /** Only a card to personalise (no lettering): the card is shown open, ready to write in. */
  /** The card counts when it's open, or always on a card-only product (a message makes it real). */
  /** No lettering on this product: the card is the personal touch, shown open. */
  protected readonly cardOnly = computed(() => this.letteringType() === 'none' && this.cardEnabled());
  // With lettering, the card opens when tapped. Either way it only counts once something is written.
  protected readonly cardActive = computed(() => this.cardEnabled() && (this.cardOnly() || this.cardOpen()));
  protected readonly cardPrice = computed(() => this.shop.cardPrice());
  protected readonly letterMax = computed(() => (this.letteringType() === 'balloon' ? this.personal().balloonMaxLetters : this.personal().ribbonMaxLetters));
  protected readonly lettersLeft = computed(() => this.letterMax() - this.lettering().length);
  protected readonly personalFree = this.shop.personalFree;
  protected readonly personalFee = computed(() => {
    if (this.personalFree()) return 0;
    let fee = 0;
    if (this.letteringType() !== 'none' && this.lettering().trim()) fee += this.personal().price;
    if (this.cardEnabled() && this.cardActive() && this.cardMessage().trim()) fee += this.cardPrice();
    return fee;
  });

  protected readonly averageRating = computed(() => {
    const list = this.reviews();
    if (!list.length) return 0;
    return Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10;
  });

  protected readonly regularUnitPrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    if (this.sizeMode() === 'fixed') return p.sizes.find((s) => s.name === this.selectedSizeName())?.price ?? p.basePrice;
    return p.basePrice;
  });
  /** Base/size price after its own sale, before extras. */
  protected readonly basePrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    if (this.sizeMode() === 'custom') return customPrice(this.customSizeQuantity(), p.customSizeUnitPrice, p.customSizeSteps, p.customSizeBaseFee);
    const size = p.sizes.find((s) => s.name === this.selectedSizeName());
    if (this.sizeMode() === 'fixed' && size) return size.discountedPrice ?? size.price;
    return p.discountedPrice ?? p.basePrice;
  });
  protected readonly isDiscounted = computed(() => this.sizeMode() !== 'custom' && this.basePrice() < this.regularUnitPrice());
  protected readonly discountPercent = computed(() =>
    this.isDiscounted() ? Math.round((1 - this.basePrice() / this.regularUnitPrice()) * 100) : 0,
  );
  protected readonly unitPrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    let price = this.basePrice();
    for (const n of this.selectedExtraNames()) price += p.extras.find((x) => x.name === n)?.price ?? 0;
    return price + this.personalFee();
  });
  protected readonly coinsEarned = computed(() => Math.round(this.unitPrice() * this.coinRate()));

  protected readonly selectedColorSoldOut = computed(() => {
    const p = this.product();
    if (!p) return false;
    const sel = this.selectedColorByGroup();
    return p.colorGroups.some((g) => g.colors.find((c) => c.name === sel[g.name])?.soldOut);
  });
  protected readonly customMin = computed(() => Math.max(1, this.product()?.customSizeMin ?? 1));
  protected readonly customMax = computed(() => Math.max(this.customMin(), this.product()?.customSizeMax ?? 999));
  /** The fee for the amount chosen now (wrapping/material, may grow with the amount). */
  protected readonly customFeeNow = computed(() => {
    const p = this.product();
    return p ? customFee(this.customSizeQuantity(), p.customSizeSteps, p.customSizeBaseFee) : 0;
  });
  protected readonly unitLabel = computed(() => {
    const p = this.product();
    if (!p) return '';
    const l = this.locale();
    return (l === 'en' ? p.customSizeUnitLabelEn : l === 'sq' ? p.customSizeUnitLabelSq : null) || p.customSizeUnitLabel || this.t('ui.pd.pieces');
  });
  /** Colour groups without a choice yet (a sold-out-only group can't be chosen, so it's skipped). */
  protected readonly unpickedGroups = computed(() => {
    const p = this.product();
    if (!p) return [] as ProductColorGroup[];
    const sel = this.selectedColorByGroup();
    return p.colorGroups.filter((g) => !sel[g.name] && g.colors.some((c) => !c.soldOut));
  });

  protected readonly canAdd = computed(() => {
    const p = this.product();
    if (!p || p.soldOut || this.selectedColorSoldOut()) return false;
    if (this.sizeMode() === 'fixed' && !this.selectedSizeName()) return false;
    if (this.sizeMode() === 'custom' && this.customSizeQuantity() < this.customMin()) return false;
    return true;
  });

  protected readonly summary = computed(() => {
    const p = this.product();
    if (!p) return '';
    const bits: string[] = [];
    const size = p.sizes.find((s) => s.name === this.selectedSizeName());
    if (this.sizeMode() === 'fixed' && size) bits.push(this.sizeName(size));
    if (this.sizeMode() === 'custom') bits.push(`${this.customSizeQuantity()} × ${this.unitLabel()}`.trim());
    for (const [g, c] of Object.entries(this.selectedColorByGroup())) {
      const grp = p.colorGroups.find((x) => x.name === g);
      bits.push(`${this.cn(grp ?? { name: g })}: ${this.cn(grp?.colors.find((x) => x.name === c) ?? { name: c })}`);
    }
    for (const x of this.selectedExtraNames()) bits.push(this.extraName(p.extras.find((e) => e.name === x)!));
    if (this.cardActive() && this.cardMessage().trim()) bits.push(this.t('ui.pd.cardShort'));
    return bits.join(' · ');
  });

  protected readonly deepLink = computed(() => {
    const p = this.product();
    if (!p) return '';
    const params = new URLSearchParams();
    if (this.sizeMode() === 'fixed' && this.selectedSizeName()) params.set('size', this.selectedSizeName()!);
    if (this.sizeMode() === 'custom') params.set('qty', String(this.customSizeQuantity()));
    for (const [g, c] of Object.entries(this.selectedColorByGroup())) params.set(`c.${g}`, c);
    if (this.lettering().trim()) params.set('text', this.lettering().trim());
    if (this.cardOpen()) params.set('card', '1');
    const qs = params.toString();
    return `https://dekora.mk/${this.locale()}/product/${p.id}${qs ? '?' + qs : ''}`;
  });

  constructor() {
    this.catalogue.load();
    this.productsApi.season().subscribe((s) => this.seasonNext.set(s[0] ?? null));
    // The photo track follows the photo chosen elsewhere (thumbs, a colour) and a teddy switch.
    effect(() => {
      const i = this.currentSlide();
      this.slides();
      untracked(() => {
        setTimeout(() => {
          const el = this.track()?.nativeElement;
          if (!el) return;
          this.slideAt.set(i);
          if (this.isBrowser && Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) !== i) el.scrollTo({ left: i * el.clientWidth, behavior: 'auto' });
          this.preloadAround(i);
        });
      });
    });
    // The versions ("Голем гест"…) are worked out for the size chosen, not the smallest one: a
    // bigger bouquet may already reach free delivery with the 1 m teddy.
    let versionsKey = '';
    effect(() => {
      const p = this.product();
      const price = p ? Math.round(this.basePrice()) : 0;
      const key = p ? `${p.id}:${price}` : '';
      if (!p || key === versionsKey) return;
      versionsKey = key;
      untracked(() =>
        this.productsApi.getVersions(p.id, price || null).subscribe({
          next: (v) => {
            if (versionsKey !== key) return;
            this.versions.set(v);
            for (const a of v.flatMap((x) => x.items))
              if (!this.addonDetails()[a.id])
                this.productsApi.getById(a.id).subscribe({ next: (d) => this.addonDetails.update((m) => ({ ...m, [d.id]: d })), error: () => {} });
          },
          error: () => {},
        }),
      );
    });
    // The fixed action bar sits at the bottom on phones: lift the cookie notice above it.
    if (this.isBrowser) {
      this.doc.documentElement.classList.add('has-bar');
      inject(DestroyRef).onDestroy(() => this.doc.documentElement.classList.remove('has-bar'));
    }
    inject(BusinessRulesApi).get().subscribe({ next: (r) => this.coinRate.set(r.pointsEarnRate), error: () => {} });
    inject(CategoriesApi).getAll().subscribe({ next: (c) => this.categories.set(c), error: () => {} });
    this.productsApi.getTrending(12).subscribe({ next: (p) => this.trending.set(p), error: () => {} });
    // Same route, new :id (rails link to other products) — reload rather than reuse stale state.
    this.seoEffect();
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) this.load(id);
    });
  }

  /** Title, description, photo and schema.org Product data (price, stock, rating) for Google. */
  private seoEffect(): void {
    const seo = inject(SeoService);
    effect(() => {
      const p = this.product();
      if (!p) return;
      const name = this.name();
      const slug = p.slug || p.id;
      const prices = p.sizesEnabled && p.sizes.length ? p.sizes.map((s) => s.discountedPrice ?? s.price) : [p.discountedPrice ?? p.basePrice];
      const low = Math.min(...prices);
      const high = Math.max(...prices);
      // Google and link previews: a 1080px copy is plenty and loads fast.
      const images = p.images.map((i) => resolveAssetUrl(environment.apiUrl, i.url, 1080)).filter((u): u is string => !!u);
      const reviews = this.reviews();
      const cat = this.categoryLabel();
      const catPath = this.categoryPath();
      const url = `${SITE_URL}/${this.locale()}/product/${slug}`;
      const desc = this.description() || this.translation.translate('ui.seo.productDesc', { name });
      seo.set({
        title: cat ? `${name} · ${cat}` : name,
        description: desc,
        path: `product/${slug}`,
        // the wide link picture made from the product's own photo; Google's product data keeps the photos
        image: p.images[0] ? `/api/og/product/${encodeURIComponent(slug)}.jpg?lang=${this.locale()}&v=${encodeURIComponent((p.images[0].url.split('/').pop() ?? '').replace(/\.\w+$/, ''))}` : null,
        imageAlt: name,
        type: 'product',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name,
            description: desc,
            image: images,
            sku: p.id,
            // No `category`: Google's product data didn't accept the shop's own category names there.
            brand: { '@type': 'Brand', name: 'Dekora' },
            offers: {
              '@type': prices.length > 1 ? 'AggregateOffer' : 'Offer',
              priceCurrency: 'MKD',
              ...(prices.length > 1 ? { lowPrice: low, highPrice: high, offerCount: prices.length } : { price: low }),
              availability: p.soldOut ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
              url,
              seller: { '@type': 'Organization', name: 'Dekora' },
              // As /refund-policy says: made by hand to order, so no returns; free cancellation before we start,
              // and a replacement or credit when something arrives wrong or damaged.
              hasMerchantReturnPolicy: {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: 'MK',
                returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
                merchantReturnLink: `${SITE_URL}/${this.locale()}/refund-policy`,
              },
              shippingDetails: {
                '@type': 'OfferShippingDetails',
                shippingRate: { '@type': 'MonetaryAmount', value: this.shop.deliveryFee(), currency: 'MKD' },
                shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'MK' },
                deliveryTime: {
                  '@type': 'ShippingDeliveryTime',
                  handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
                  transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 4, unitCode: 'DAY' },
                },
              },
            },
            ...(reviews.length
              ? {
                  aggregateRating: { '@type': 'AggregateRating', ratingValue: this.averageRating(), reviewCount: reviews.length },
                  review: reviews.slice(0, 5).map((r) => ({
                    '@type': 'Review',
                    author: { '@type': 'Person', name: r.reviewerName },
                    datePublished: r.createdAt.slice(0, 10),
                    reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
                    reviewBody: r.text || undefined,
                  })),
                }
              : {}),
          },
          seo.breadcrumbLd([
            { name: 'Dekora', path: '' },
            ...(catPath && cat ? [{ name: cat, path: catPath }] : []),
            { name, path: `product/${slug}` },
          ]),
        ],
      });
    });
  }

  /**
   * `soft`: switching to the next teddy by swiping the photo. The page stays where it is, the
   * gift already added stays, nothing flashes: only this teddy's name, price and options change.
   */
  private load(id: string, soft?: ProductDetailModel): void {
    this.loadingId = id;
    this.failed.set(false);
    if (!soft) {
      this.early.set(this.tapped.take(id));
      this.product.set(null);
    }
    this.photoIndex.set(0);
    this.sizeMode.set('none');
    this.selectedSizeName.set(null);
    this.customSizeQuantity.set(10);
    this.selectedColorByGroup.set({});
    this.selectedExtraNames.set(new Set());
    this.selectedExtraTexts.set({});
    this.lettering.set('');
    this.cardOpen.set(false);
    this.cardMessage.set('');
    this.note.set('');
    this.mine.set(null);
    this.sent.set(null);
    this.stars.set(0);
    this.reviewPhotos.set([]);
    this.bagSheet.set(false);
    this.addonPeek.set(false);
    if (!soft) {
      this.pageAddons.set([]);
      this.versions.set([]);
      this.swapExtra.set([]);
      this.addonPicks.set({});
    }
    this.addonViewId.set(null);

    this.reviews.set([]);
    (soft ? of(soft) : this.productsApi.getById(id)).subscribe({
      next: (p) => {
        this.product.set(p);
        // The name saved for this visit is in the field already, while the lettering is free.
        this.ownName = this.isBrowser && this.letteringType() !== 'none' && this.personalFree() ? this.people.name().slice(0, this.letterMax()) : '';
        this.lettering.set(this.ownName);
        if (this.isBrowser) this.marketing.viewItem({ id: p.id, name: p.name, price: p.discountedPrice ?? p.basePrice });
        this.viewed.add(p.id);
        // By the real id: the address may be the readable slug.
        this.reviewsApi.getForProduct(p.id).subscribe({ next: (r) => this.reviews.set(r), error: () => {} });
        this.productsApi.getAddons([p.id], [], 9, 'page').subscribe({
            next: (list) => {
              this.pageAddons.set(list);
              this.productsApi.reportSuggestions(list.map((a) => a.id));
              for (const a of list)
                this.productsApi.getById(a.id).subscribe({ next: (d) => this.addonDetails.update((m) => ({ ...m, [d.id]: d })), error: () => {} });
            },
            error: () => {},
          });
        this.productsApi.getFamily(p.id).subscribe({ next: (f) => this.family.set(f), error: () => this.family.set([]) });
        this.productsApi.getAlsoOrdered(p.id, 4).subscribe({ next: (a) => this.alsoOrdered.set(a), error: () => {} });
        if (p.sizesEnabled && p.sizes.length) {
          // Sizes first; "another amount" (custom) can sit next to them.
          this.sizeMode.set('fixed');
          // Three or more sizes open on the middle one (most chosen, best value); two on the
          // smaller. A ?size= link still wins (applyDeepLink below).
          const sorted = [...p.sizes].sort((a, b) => (a.discountedPrice ?? a.price) - (b.discountedPrice ?? b.price));
          this.selectedSizeName.set(sorted[sorted.length >= 3 ? Math.floor((sorted.length - 1) / 2) : 0].name);
        } else if (p.customSizeEnabled) {
          this.sizeMode.set('custom');
        }
        this.customSizeQuantity.set(Math.max(p.customSizeMin ?? 1, Math.min(this.customMax(), 10)));
        // No colour is chosen for the customer (an unnoticed first colour meant wrong orders):
        // only a group with a single colour in stock is filled in.
        const sel: Record<string, string> = {};
        for (const g of p.colorGroups) {
          const inStock = g.colors.filter((x) => !x.soldOut);
          if (inStock.length === 1) sel[g.name] = inStock[0].name;
        }
        this.selectedColorByGroup.set(sel);
        this.colourMissing.set(new Set());
        if (!soft) this.applyDeepLink(p);
        if (this.isBrowser && !soft) this.doc.defaultView?.scrollTo({ top: 0 });
        // ?review opens the review sheet: with the star they tapped in Account (?review=4),
        // otherwise (the email, "Leave a review") with no stars chosen.
        const ask = this.route.snapshot.queryParamMap.get('review');
        if (this.isBrowser && ask !== null) {
          const preset = Number(ask);
          this.stars.set(preset >= 1 && preset <= 5 ? preset : 0);
          setTimeout(() => this.openReview(), 400);
        }
      },
      // Only a real 404 is 'not found'. Anything else (no connection, 429, 5xx, a timeout) is a
      // 503 for Google, which comes back later, and a 'try again' for the visitor.
      error: (e) => {
        if (isMissing(e)) {
          this.router.navigate(['/', this.locale(), 'not-found'], { skipLocationChange: true });
          return;
        }
        this.failure.unavailable();
        this.failed.set(true);
      },
    });
  }

  protected retry(): void {
    if (this.loadingId) this.load(this.loadingId);
  }

  private addFromSet(ids: string[]): void {
    let asked = false;
    for (const id of ids) {
      this.productsApi.getById(id).subscribe({
        next: (d) => {
          this.addonDetails.update((m) => ({ ...m, [d.id]: d }));
          const a: AddonSuggestion = {
            id: d.id, name: d.name, nameEn: d.nameEn, nameSq: d.nameSq, slug: d.slug ?? null, basePrice: d.basePrice,
            lowestPrice: d.sizes.length ? Math.min(...d.sizes.map((z) => z.discountedPrice ?? z.price)) : (d.discountedPrice ?? d.basePrice),
            isDiscounted: false, primaryImageUrl: d.images[0]?.url ?? null, isAddon: !!d.isAddon,
            hasOptions: d.sizes.length > 1 || d.colorGroups.length > 0, orderedTogether: 0,
          } as AddonSuggestion;
          this.swapExtra.update((l) => [...l.filter((x) => x.id !== a.id), a]);
          const c = defaultChoice(d);
          if (missingColours(d, c).length || d.customSizeEnabled) {
            if (!asked) {
              asked = true;
              setTimeout(() => this.openAddonView(a), 600);
            }
          } else this.addonPicks.update((m) => ({ ...m, [d.id]: c }));
        },
        error: () => {},
      });
    }
  }

  /** `?size=…&c.Group=…&text=…&card=1&qty=…` pre-selects options (DM deep links). */
  private applyDeepLink(p: ProductDetailModel): void {
    const q = this.route.snapshot.queryParamMap;
    const size = q.get('size');
    if (size && p.sizes.some((s) => s.name === size)) this.selectSize(size, false);
    const qty = Number(q.get('qty'));
    if (qty > 0 && p.customSizeEnabled) this.customSizeQuantity.set(qty);
    const sel = { ...this.selectedColorByGroup() };
    for (const g of p.colorGroups) {
      const c = q.get(`c.${g.name}`);
      if (c && g.colors.some((x) => x.name === c && !x.soldOut)) sel[g.name] = c;
    }
    this.selectedColorByGroup.set(sel);
    const text = q.get('text');
    if (text) this.lettering.set(text.slice(0, this.letterMax()));
    // A ready-made set ("Смени нешто"): the other products come in already, ready to swap.
    const withIds = (q.get('with') ?? '').split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x) && x !== p.id).slice(0, 4);
    if (withIds.length) this.addFromSet(withIds);
    if (q.get('card') === '1') this.cardOpen.set(true);
  }

  // ---------- helpers ----------
  protected t(key: string, params?: Record<string, string | number>): string {
    return this.translation.translate(key, params);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null);
  }
  protected link(...parts: (string | number)[]): (string | number)[] {
    return ['/', this.locale(), ...parts];
  }
  protected listName(p: ProductListItem): string {
    return resolveProductName(this.locale(), p);
  }
  protected extraName(x: ProductExtra): string {
    return x ? resolveProductName(this.locale(), x) : '';
  }
  protected starString(n: number): string {
    const r = Math.round(n);
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }
  protected when(r: Review): string {
    return formatDay(new Date(r.createdAt), this.locale(), { month: 'short', year: true });
  }
  protected groupSelection(g: ProductColorGroup): string {
    return this.selectedColorByGroup()[g.name] ?? '';
  }
  /** Colour or group name in the visitor's language (stored in Macedonian, which orders keep). */
  protected cn(x: { name: string; nameEn?: string | null; nameSq?: string | null }): string {
    return colourName(this.locale(), x);
  }
  protected groupSelectionName(g: ProductColorGroup): string {
    const c = g.colors.find((x) => x.name === this.groupSelection(g));
    return c ? this.cn(c) : '';
  }

  // ---------- selection actions ----------
  protected pickPhoto(i: number): void {
    this.photoIndex.set(i);
  }
  protected selectSize(name: string, byHand = true): void {
    this.selectedSizeName.set(name);
    this.sizeMode.set('fixed');
    const p = this.product();
    if (byHand && p) this.marketing.track('select_size', { item_id: p.id, size: name, page: 'product' });
  }
  /** "Another amount": the customer types how many (e.g. 101 roses) instead of a ready size. */
  protected chooseCustom(): void {
    this.sizeMode.set('custom');
    this.selectedSizeName.set(null);
  }
  protected sizeName(s: { name: string; nameEn?: string | null; nameSq?: string | null }): string {
    const l = this.locale();
    return (l === 'en' ? s.nameEn : l === 'sq' ? s.nameSq : null) || s.name;
  }
  protected sizeDesc(s: { description: string | null; descriptionEn?: string | null; descriptionSq?: string | null }): string | null {
    const l = this.locale();
    return (l === 'en' ? s.descriptionEn : l === 'sq' ? s.descriptionSq : null) || s.description;
  }
  protected changeQty(delta: number): void {
    this.customSizeQuantity.update((n) => Math.max(this.customMin(), Math.min(this.customMax(), n + delta)));
  }
  protected onQtyInput(e: Event): void {
    const n = Math.floor(Number((e.target as HTMLInputElement).value));
    this.customSizeQuantity.set(Number.isFinite(n) && n > 0 ? Math.max(this.customMin(), Math.min(this.customMax(), n)) : this.customMin());
    (e.target as HTMLInputElement).value = String(this.customSizeQuantity());
  }
  /** Back to "as in the photo" (no colour stored). */
  protected clearColor(g: ProductColorGroup): void {
    this.selectedColorByGroup.update((cur) => {
      const next = { ...cur };
      delete next[g.name];
      return next;
    });
  }
  protected selectColor(g: ProductColorGroup, colorName: string, soldOut: boolean): void {
    if (soldOut) return;
    // Tapping the chosen colour again returns to "as in the photo".
    if (this.groupSelection(g) === colorName && g.colors.filter((x) => !x.soldOut).length > 1) {
      this.clearColor(g);
      return;
    }
    this.selectedColorByGroup.update((cur) => ({ ...cur, [g.name]: colorName }));
    if (this.colourMissing().has(g.name)) this.colourMissing.update((m) => new Set([...m].filter((x) => x !== g.name)));
    const i = this.images().findIndex((im) => im.colorTag === colorName);
    if (i >= 0) this.photoIndex.set(i);
  }
  protected toggleExtra(name: string): void {
    const next = new Set(this.selectedExtraNames());
    if (next.has(name)) next.delete(name);
    else next.add(name);
    this.selectedExtraNames.set(next);
  }
  protected setExtraText(name: string, e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    this.selectedExtraTexts.update((cur) => ({ ...cur, [name]: v }));
  }
  protected onLettering(e: Event): void {
    this.lettering.set((e.target as HTMLInputElement).value.slice(0, this.letterMax()));
  }
  protected onCard(e: Event): void {
    this.cardMessage.set((e.target as HTMLTextAreaElement).value);
  }
  protected onNote(e: Event): void {
    this.note.set((e.target as HTMLTextAreaElement).value);
  }
  protected toggleSaved(saved: boolean): void {
    const p = this.product();
    if (p && saved !== this.wishlist.has(p.id)) this.wishlist.toggle(p.id);
  }

  // ---------- add to bag: the gift wraps itself ----------
  protected add(): void {
    const p = this.product();
    if (!p || !this.canAdd() || this.flying()) return;
    // Every colour must be the customer's own choice: show which ones are missing instead.
    // Colours are optional: a group left alone is made as in the photo (no block here).
    const missing: ProductColorGroup[] = [];
    if (missing.length) {
      this.colourMissing.set(new Set(missing.map((g) => g.name)));
      if (this.isBrowser) {
        const el = this.doc.getElementById(`cg-${missing[0].id}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // In the bag first; then the photos are wrapped on top of the page and the drawer opens when
    // the box leaves (at once with "reduce motion"). A tap anywhere ends the wrapping.
    const photos = [this.photoUrl(), ...this.pickedItems().map((a) => this.img(a.primaryImageUrl))];
    const from = this.doc.querySelector('.pd .photo') as HTMLElement | null;
    this.commitToBag(p);
    this.flying.set(true);
    this.fly.wrap(from, photos, () => {
      this.flying.set(false);
      this.bagSheet.set(true);
    });
  }

  private commitToBag(p: ProductDetailModel): void {
    this.bagBefore.set(new Set(this.cart.cartItems().map((i) => i.id)));
    const selectedColors: SelectedColorChoice[] = Object.entries(this.selectedColorByGroup()).map(([groupName, colorName]) => ({ groupName, colorName }));
    const imageUrl = this.images()[this.photoIndex()]?.url ?? p.images[0]?.url ?? null;
    const lettering = this.letteringType() !== 'none' ? this.lettering().trim() : '';
    const card = this.cardEnabled() && this.cardActive() ? this.cardMessage().trim() : '';
    this.cart.addItem({
      productId: p.id,
      productName: this.name(),
      imageUrl,
      unitPrice: this.unitPrice(),
      quantity: 1,
      selectedSize: this.sizeMode() === 'custom' ? `Custom (${this.customSizeQuantity()} x ${p.customSizeUnitLabel ?? ''})` : this.selectedSizeName(),
      selectedColors,
      asPhoto: asPhotoGroups(p, this.selectedColorByGroup()),
      // Until the API has lettering/card fields (redesign Phase 2), they travel in CustomText so
      // the owner sees them on the order exactly as typed.
      customText: buildPersonalNote(this.letteringType(), lettering, card, this.note()),
      selectedExtras: [...this.selectedExtraNames()],
      extraCustomTexts: [...this.selectedExtraNames()]
        .map((n) => {
          const x = p.extras.find((e) => e.name === n);
          const text = x?.customTextEnabled ? this.selectedExtraTexts()[n]?.trim() : '';
          return text ? `${n}: ${text}` : null;
        })
        .filter((s): s is string => s !== null),
      customSizeQuantity: this.sizeMode() === 'custom' ? this.customSizeQuantity() : null,
      lettering: lettering || null,
      letteringType: lettering ? this.letteringType() : null,
      cardMessage: card || null,
      personalNote: this.note().trim() || null,
    });
    this.marketing.addToCart({ id: p.id, name: p.name, price: this.unitPrice() });

    // Ticked little surprises go in with it, each as its own line.
    const extras: { name: string; price: number }[] = [];
    for (const [id, c] of Object.entries(this.addonPicks())) {
      const d = this.addonDetails()[id];
      if (!d) continue;
      const n = resolveProductName(this.locale(), d);
      this.cart.addItem({
        productId: d.id,
        productName: n,
        imageUrl: d.images[0]?.url ?? null,
        unitPrice: c.price,
        quantity: 1,
        selectedSize: c.size,
        selectedColors: Object.entries(c.colors).map(([groupName, colorName]) => ({ groupName, colorName })),
        asPhoto: asPhotoGroups(d, c.colors),
        customText: null,
        selectedExtras: [],
        extraCustomTexts: [],
        customSizeQuantity: null,
        lettering: null,
        letteringType: null,
        cardMessage: null,
      });
      extras.push({ name: n, price: c.price });
      this.marketing.addToCart({ id: d.id, name: d.name, price: c.price }, 'addon');
      this.marketing.track('addon_added', { item_id: d.id, value: c.price, page: 'product' });
    }
    this.addonPicks.set({});
    this.lastAdded.set({ name: this.name(), summary: this.summary(), lettering, price: this.unitPrice(), image: this.img(imageUrl), extras });
  }

  protected addonName(a: { name: string; nameEn: string | null; nameSq: string | null }): string {
    return resolveProductName(this.locale(), a);
  }
  protected isPicked(id: string): boolean {
    return id in this.addonPicks();
  }
  protected pickSummary(id: string): string {
    const d = this.addonDetails()[id];
    const c = this.addonPicks()[id];
    return d && c ? choiceSummary(d, c, this.locale()) : '';
  }
  /** "од 230 ден" while it has more than one size and isn't picked yet. */
  protected manySizes(id: string): boolean {
    const d = this.addonDetails()[id];
    return !!d && (d.customSizeEnabled || (d.sizesEnabled && d.sizes.length > 1));
  }
  protected pickPrice(a: AddonSuggestion): number {
    return this.addonPicks()[a.id]?.price ?? a.lowestPrice;
  }
  protected togglePick(a: AddonSuggestion): void {
    if (this.isPicked(a.id)) {
      this.unpick(a.id);
      return;
    }
    const d = this.addonDetails()[a.id];
    if (!d) return;
    if (d.customSizeEnabled) {
      this.router.navigate(this.link('product', d.slug || d.id));
      return;
    }
    const c = defaultChoice(d, a.suggestedSize);
    // More than one colour: the customer chooses it in the quick view.
    if (missingColours(d, c).length) {
      this.openAddonView(a);
      return;
    }
    this.addonPicks.update((m) => ({ ...m, [a.id]: c }));
    this.productsApi.reportSuggestions([], a.id);
  }
  private unpick(id: string): void {
    this.addonPicks.update((m) => {
      const n = { ...m };
      delete n[id];
      return n;
    });
  }
  protected openAddonView(a: AddonSuggestion): void {
    if (!this.addonDetails()[a.id]) return;
    this.addonViewPressed.set(false);
    this.addonViewId.set(a.id);
    const d = this.addonDetails()[a.id];
    this.marketing.viewItem({ id: d.id, name: d.name, price: a.lowestPrice }, 'addon');
  }
  protected confirmAddonView(c: AddonChoice): void {
    const id = this.addonViewId();
    if (!id) return;
    if (this.isPicked(id)) {
      this.unpick(id);
      return;
    }
    this.addonPicks.update((m) => ({ ...m, [id]: c }));
    this.productsApi.reportSuggestions([], id);
    this.addonViewPressed.set(true);
    setTimeout(() => this.addonViewId.set(null), 700);
  }
  protected addonFullPage(): void {
    const d = this.addonView();
    this.addonViewId.set(null);
    if (d) this.router.navigate(this.link('product', d.slug || d.id));
  }

  protected goCheckout(): void {
    this.bagSheet.set(false);
    this.router.navigate(this.link('checkout'));
  }
  protected goBag(): void {
    this.bagSheet.set(false);
    this.router.navigate(this.link('cart'));
  }

  // ---------- DM ----------
  protected openDm(): void {
    const p = this.product();
    if (p) {
      this.shop.logDmLead(p.id);
      this.marketing.instagramContact({ id: p.id, name: p.name, price: this.unitPrice() });
    }
    this.dmCopied.set(false);
    this.dmOpen.set(true);
  }
  protected onDmMessage(e: Event): void {
    this.dmMessage.set((e.target as HTMLTextAreaElement).value);
  }
  protected async copyDm(): Promise<void> {
    const lines = [
      this.shop.dmGreeting() || this.t('ui.pd.dmHello'),
      `${this.name()}${this.summary() ? ' — ' + this.summary() : ''}`,
      this.lettering().trim() ? `${this.t(this.letteringType() === 'balloon' ? 'ui.pd.balloonLabel' : 'ui.pd.ribbonLabel')}: “${this.lettering().trim()}”` : '',
      this.cardActive() && this.cardMessage().trim() ? `${this.t('ui.pd.cardShort')}: “${this.cardMessage().trim()}”` : '',
      ...this.picksLines().map((l) => '+ ' + l),
      this.dmMessage().trim(),
      this.deepLink(),
    ].filter(Boolean);
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard can be blocked; Instagram still opens and the summary stays on screen.
    }
    this.dmCopied.set(true);
    setTimeout(() => {
      this.doc.defaultView?.open(INSTAGRAM_DM_URL, '_blank', 'noopener');
      this.dmOpen.set(false);
      this.dmCopied.set(false);
    }, 900);
  }

  // ---------- reviews ----------
  protected openReview(): void {
    this.reviewStep.set('form');
    this.reviewError.set(false);
    this.reviewName.set(this.auth.currentUser()?.fullName ?? '');
    this.reviewOpen.set(true);
  }
  protected closeReview(): void {
    this.reviewOpen.set(false);
  }
  protected pickStar(n: number): void {
    this.stars.set(n);
    this.starAnim.update((k) => k + 1);
  }
  protected starClass(n: number): string {
    return n <= this.stars() && this.starAnim() ? (this.starAnim() % 2 ? 'rv-starA' : 'rv-starB') : '';
  }
  protected starWord(): string {
    return STAR_WORDS[this.stars()];
  }
  protected toggleTag(k: string): void {
    this.reviewTags.update((tags) => (tags.includes(k) ? tags.filter((x) => x !== k) : [...tags, k]));
  }
  protected onReviewText(e: Event): void {
    this.reviewText.set((e.target as HTMLTextAreaElement).value.slice(0, 600));
  }
  protected onReviewName(e: Event): void {
    this.reviewName.set((e.target as HTMLInputElement).value);
  }
  protected submitReview(): void {
    const p = this.product();
    if (!p || this.reviewStep() !== 'form' || !this.stars()) return;
    const tags = this.reviewTags().map((k) => this.t(k));
    const text = [this.reviewText().trim(), tags.length ? tags.join(' · ') : ''].filter(Boolean).join('\n');
    const first = (this.reviewName().trim() || this.auth.currentUser()?.fullName || '').split(/\s+/)[0] || null;
    this.reviewStep.set('sending');
    this.reviewError.set(false);
    const request = { productId: p.id, rating: this.stars(), text, reviewerName: first };
    const photos = this.reviewPhotos();
    const call = photos.length ? this.reviewsApi.createWithPhotos(request, photos.map((x) => x.blob)) : this.reviewsApi.create(request);
    call.subscribe({
      next: (r) => {
        // Hold "Sending…" a beat so the thank-you lands as a moment, not a flicker.
        setTimeout(() => {
          this.sent.set(r);
          this.mine.set({ stars: this.stars(), text: this.reviewText().trim(), tags, photos: photos.map((x) => x.url) });
          this.reviewPhotos.set([]);
          this.reviewStep.set('done');
        }, 500);
      },
      error: () => {
        this.reviewStep.set('form');
        this.reviewError.set(true);
      },
    });
  }
  protected seeMine(): void {
    this.reviewOpen.set(false);
    setTimeout(() => this.reviewsEl()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 360);
  }
  protected scrollToReviews(): void {
    this.reviewsEl()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
