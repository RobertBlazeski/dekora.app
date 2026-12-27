import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { sizeName, sizesOf } from '@dekora/shared';
import { CatalogueStore } from '../../core/catalogue.store';
import { SizeOption, SizeRow } from '../../ui/size-row';
import { forkJoin } from 'rxjs';
import { AddonSuggestion, Category, GiftSet, GiftSetAudience, GiftSetItem, GiftSetsNow, SwapGroup, resolveAssetUrl, resolveLocalizedText, resolveProductName } from '@dekora/shared';
import { BottomSheet } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { GiftSetsApi } from '../../core/api/gift-sets.api';
import { ProductsApi } from '../../core/api/products.api';
import { CartService } from '../../core/cart/cart.service';
import { FlyToCartService } from '../../core/cart/fly-to-cart.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../core/money';
import { asPhotoGroups, defaultChoice, missingColours } from '../gift-addons/addon-quick-view';

const AUDIENCES: GiftSetAudience[] = ['her', 'mom', 'kid'];

/**
 * "Комплети за Ден на вљубените": only the sets for the occasion coming up (her for Valentine's,
 * mum for Women's/Mother's Day, the kids for Children's Day), no tabs. Swipeable cards on a phone
 * (the next one peeks, ‹ › and "1 / 4" do the same by tap), all side by side on a computer. Each
 * card: the products as two tilted photos joined by "+", the name, the sum, one button that puts
 * the whole set in the bag without leaving the page (a ribbon wraps the photos). The photos fan
 * out when the section comes into view; small hearts rise behind it.
 * `page`: 'home' or 'shop' (inside the grid).
 */
@Component({
  selector: 'app-gift-sets',
  imports: [TranslatePipe, BottomSheet, SizeRow],
  templateUrl: './gift-sets.html',
  styleUrl: './gift-sets.scss',
})
export class GiftSets {
  readonly page = input<'home' | 'shop'>('home');
  /** The occasion the shop is showing: inside another occasion the sets aren't "for Valentine's". */
  readonly occasion = input<string | null>(null);

  private readonly api = inject(GiftSetsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly fly = inject(FlyToCartService);
  private readonly quick = inject(QuickAddService);
  private readonly marketing = inject(MarketingTagsService);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly shop = inject(ShopSettingsStore);
  private readonly translation = inject(TranslationService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly rail = viewChild<ElementRef<HTMLElement>>('rail');

  protected readonly data = signal<GiftSetsNow | null>(null);
  /** The set being added, and the sets already in the bag from here. */
  protected readonly busy = signal<string | null>(null);
  protected readonly added = signal<Set<string>>(new Set());
  /** The card in the middle of the phone rail (for "1 / 4"). */
  protected readonly at = signal(0);
  /** The section has come into view: the photos fan out. */
  protected readonly inView = signal(false);

  /** The occasion coming up picks whose sets show: Valentine's → her, Women's/Mother's Day → mum, Children's Day → kid. */
  private readonly seasonWho = computed<GiftSetAudience>(() => {
    const s = (this.data()?.season ?? '').toLowerCase();
    if (/мајк|жена|mother|women|nën|gru/.test(s)) return 'mom';
    if (/деца|дете|child|kid|fëmij/.test(s)) return 'kid';
    return 'her';
  });
  private readonly baseSets = computed(() => {
    const all = this.data()?.sets ?? [];
    const mine = all.filter((s) => s.audience === this.seasonWho());
    return mine.length ? mine : all.filter((s) => s.audience === (AUDIENCES.find((a) => all.some((x) => x.audience === a)) ?? 'her'));
  });
  /** What the customer swapped in a set ("Смени мече"), kept on the card until it goes in the bag. */
  protected readonly edits = signal<Record<string, GiftSetItem[]>>({});
  protected readonly sets = computed(() =>
    this.baseSets().map((s) => {
      const e = this.edits()[s.id];
      return e ? { ...s, items: e, total: e.reduce((n, i) => n + i.price, 0) } : s;
    }),
  );
  private readonly catalogue = inject(CatalogueStore);
  /** The first thing in the set that comes in sizes, with all of them. */
  protected sizeRow(s: GiftSet): { at: number; options: SizeOption[] } | null {
    for (const [at, i] of s.items.entries()) {
      const l = sizesOf(this.catalogue.byId().get(i.productId));
      if (!l.length) continue;
      const loc = this.locale(), now = l.some((z) => z.name === i.size) ? i.size : l.find((z) => z.price === i.price)?.name;
      return { at, options: l.map((z) => ({ key: z.name, label: (loc === 'en' ? z.nameEn : loc === 'sq' ? z.nameSq : null) || sizeName(loc, z.name), price: z.price, on: z.name === now })) };
    }
    return null;
  }
  protected takeSize(s: GiftSet, at: number, o: SizeOption): void {
    this.edits.update((m) => ({ ...m, [s.id]: s.items.map((i, k) => (k === at ? { ...i, size: o.key, price: o.price } : i)) }));
    this.added.update((m) => new Set([...m].filter((x) => x !== s.id)));
    this.marketing.track('select_size', { page: 'set', set_id: s.id, value: o.price });
  }
  protected edited(s: GiftSet): boolean {
    return !!this.edits()[s.id];
  }
  protected resetSet(s: GiftSet): void {
    this.edits.update((m) => {
      const n = { ...m };
      delete n[s.id];
      return n;
    });
    this.added.update((m) => new Set([...m].filter((x) => x !== s.id)));
  }

  // ---------- "Смени нешто": which one, then what instead ----------
  protected readonly swapSet = signal<GiftSet | null>(null);
  protected readonly swapAt = signal<number | null>(null);
  protected readonly swapGroups = signal<SwapGroup[] | null>(null);
  protected openChange(s: GiftSet): void {
    this.swapSet.set(s);
    this.swapAt.set(null);
    this.swapGroups.set(null);
  }
  protected closeChange(): void {
    this.swapSet.set(null);
    this.swapAt.set(null);
  }
  protected pickItem(k: number): void {
    const s = this.swapSet();
    if (!s) return;
    this.swapAt.set(k);
    this.swapGroups.set(null);
    const item = s.items[k];
    const main = s.items.find((_, j) => j !== k) ?? item;
    const inSet = s.items.filter((x) => x !== main).map((x) => x.productId);
    this.productsApi.getSwap(main.productId, item.productId, inSet).subscribe({
      next: (g) => {
        // What it is now first (a 40 см teddy: the other 40 см ones), then the rest as they came.
        const has = (x: SwapGroup) => x.options.some((o) => o.some((a) => a.id === item.productId));
        if (this.swapAt() === k) this.swapGroups.set([...g.filter(has), ...g.filter((x) => !has(x))]);
      },
      error: () => this.swapGroups.set([]),
    });
  }
  protected takeOption(o: AddonSuggestion[]): void {
    const s = this.swapSet();
    const k = this.swapAt();
    if (!s || k === null) return;
    const repl: GiftSetItem[] = o.map((a) => ({
      productId: a.id,
      name: a.name,
      nameEn: a.nameEn,
      nameSq: a.nameSq,
      slug: a.slug,
      imageUrl: a.primaryImageUrl,
      size: a.suggestedSize ?? null,
      price: a.lowestPrice,
      needsChoice: a.hasOptions,
      soldOut: false,
    }));
    const items = [...s.items.slice(0, k), ...repl, ...s.items.slice(k + 1)];
    this.edits.update((m) => ({ ...m, [s.id]: items }));
    this.added.update((m) => new Set([...m].filter((x) => x !== s.id)));
    this.marketing.track('addon_swapped', { item_id: o[0]?.id ?? '', page: 'set' });
    this.closeChange();
  }
  /** "Смени мече", "Смени букет"… from what the product is. */
  protected kindOf(i: { name: string }): 'bear' | 'bouquet' | 'box' | 'sweets' | 'gift' {
    const n = i.name.toLowerCase();
    if (/букет/.test(n)) return 'bouquet';
    if (/кутија|кутии|купола|срце со/.test(n)) return 'box';
    if (/мече|мечка|плишан/.test(n)) return 'bear';
    if (/рози|ружи|роза/.test(n)) return 'bouquet';
    if (/ferrero|raffaello|kinder|bueno|чоколад|слатк/.test(n)) return 'sweets';
    return 'gift';
  }
  protected optionName(o: AddonSuggestion[]): string {
    return o.map((x) => this.itemName(x)).join(' + ');
  }
  protected optionPrice(o: AddonSuggestion[]): number {
    return o.reduce((n, x) => n + x.lowestPrice, 0);
  }
  protected optionDelta(o: AddonSuggestion[]): string {
    const s = this.swapSet();
    const k = this.swapAt();
    if (!s || k === null) return '';
    const d = this.optionPrice(o) - s.items[k].price;
    if (Math.abs(d) < 1) return this.translation.translate('ui.pd.swSame');
    return (d > 0 ? '+' : '−') + this.den(Math.abs(d)) + ' ' + this.translation.translate('ui.cur');
  }
  protected swLabel(key: string): string {
    const m = /^cm(\d+)$/.exec(key);
    if (!m) return this.translation.translate('ui.pd.sw.' + key);
    const cm = +m[1];
    return cm >= 100 ? `${String(cm / 100).replace('.', ',')} ${this.translation.translate('ui.pd.unitM')}` : `${cm} ${this.translation.translate('ui.pd.unitCm')}`;
  }

  protected readonly title = computed(() => {
    const d = this.data();
    const other = !!this.occasion() && this.occasion() !== d?.season;
    if (d?.season && !other) return this.translation.translate('ui.sets.titleFor', { occ: this.occName(d.season) });
    return this.translation.translate('ui.sets.title');
  });
  /** The title split around the occasion, so the occasion can be set in italic. */
  protected readonly titleParts = computed<[string, string, string]>(() => {
    const d = this.data();
    if (!d?.season || (!!this.occasion() && this.occasion() !== d.season)) return [this.title(), '', ''];
    const occ = this.occName(d.season);
    const t = this.title();
    const i = t.indexOf(occ);
    return i < 0 ? [t, '', ''] : [t.slice(0, i), occ, t.slice(i + occ.length)];
  });
  protected readonly showCountdown = computed(() => {
    const d = this.data();
    return !!d?.season && (d.daysLeft ?? 99) <= 60 && (!this.occasion() || this.occasion() === d.season);
  });

  private readonly categories = signal<Category[]>([]);
  /** Floating hearts behind the section: where and when each one rises. */
  protected readonly hearts = [
    { x: 6, d: 0, s: 14 },
    { x: 22, d: 2.6, s: 10 },
    { x: 41, d: 5.1, s: 16 },
    { x: 63, d: 1.4, s: 11 },
    { x: 79, d: 3.9, s: 15 },
    { x: 92, d: 6.3, s: 9 },
  ];

  constructor() {
    this.catalogue.load();
    this.api.now().subscribe((d) => this.data.set(d));
    inject(CategoriesApi).getAll().subscribe({ next: (c) => this.categories.set(c), error: () => {} });
    if (this.isBrowser) {
      const io = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting) {
            this.inView.set(true);
            io.disconnect();
          }
        },
        { threshold: 0.2 },
      );
      afterNextRender(() => io.observe(this.host.nativeElement));
      inject(DestroyRef).onDestroy(() => io.disconnect());
    }
  }

  // ---------- the phone rail ----------
  protected onRail(): void {
    const el = this.rail()?.nativeElement;
    const card = el?.querySelector('.gs-card') as HTMLElement | null;
    if (!el || !card) return;
    this.at.set(Math.round(el.scrollLeft / (card.offsetWidth + this.gap(el))));
    this.atEnd.set(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }
  /** The last card is in view (on a computer four show at once). */
  protected readonly atEnd = signal(false);
  private gap(el: HTMLElement): number {
    return parseFloat(getComputedStyle(el).columnGap) || 12;
  }
  protected go(dir: -1 | 1): void {
    const el = this.rail()?.nativeElement;
    const card = el?.querySelector('.gs-card') as HTMLElement | null;
    if (!el || !card) return;
    const i = Math.max(0, Math.min(this.sets().length - 1, this.at() + dir));
    el.scrollTo({ left: i * (card.offsetWidth + this.gap(el)), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  /** One tap: every product as its own bag line, colours as in the photo. Never leaves the page. */
  protected addSet(s: GiftSet, photo: HTMLElement): void {
    if (this.busy()) return;
    this.busy.set(s.id);
    forkJoin(s.items.map((i) => this.productsApi.getById(i.productId))).subscribe({
      next: (details) => {
        this.busy.set(null);
        const choices = details.map((d, k) => ({ d, c: defaultChoice(d, s.items[k].size) }));
        if (choices.some(({ d, c }) => d.customSizeEnabled || missingColours(d, c).length)) {
          this.openSet(s);
          return;
        }
        const before = new Set(this.cart.cartItems().map((i) => i.id));
        for (const { d, c } of choices) {
          this.cart.addItem({
            productId: d.id,
            productName: resolveProductName(this.locale(), d),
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
          this.marketing.addToCart({ id: d.id, name: d.name, price: c.price }, 'set');
        }
        this.marketing.track('set_added', { set_id: s.id, value: s.total, items: s.items.length, page: this.page() });
        if (this.isBrowser) this.fly.wrap(photo.querySelector('.gs-pic') as HTMLElement | null, s.items.map((i) => this.img(i.imageUrl)), () =>
          this.quick.showSet(this.setName(s), s.items.map((i) => this.img(i.imageUrl)), this.cart.cartItems().filter((i) => !before.has(i.id)).map((i) => i.id)),
        );
        this.added.update((m) => new Set([...m, s.id]));
      },
      error: () => {
        this.busy.set(null);
        this.openSet(s);
      },
    });
  }

  /** "Смени нешто": the first product, with the rest already in its set, ready to swap. */
  protected openSet(s: GiftSet): void {
    const [first, ...rest] = s.items;
    if (!first) return;
    this.router.navigate(['/', this.locale(), 'product', first.slug || first.productId], {
      queryParams: { with: rest.map((r) => r.productId).join(','), ...(first.size ? { size: first.size } : {}) },
    });
  }
  protected goBag(): void {
    this.router.navigate(['/', this.locale(), 'cart']);
  }

  protected locale(): string {
    return this.translation.currentLocale();
  }
  protected setName(s: GiftSet): string {
    return resolveProductName(this.locale(), s);
  }
  protected itemName(i: { name: string; nameEn: string | null; nameSq: string | null }): string {
    return resolveProductName(this.locale(), i);
  }
  /** "Букет срце + Мече 40 см" under the name. */
  protected whatsIn(s: GiftSet): string {
    return s.items.map((i) => this.itemName(i)).join(' + ');
  }
  protected setDesc(s: GiftSet): string {
    return resolveLocalizedText(this.locale(), s.description, s.descriptionEn, s.descriptionSq);
  }
  protected occName(name: string): string {
    const c = this.categories().find((x) => x.name === name);
    return c ? resolveProductName(this.locale(), c) : name;
  }
  /** About 160px wide on a phone (3x screens): the 640px copies, never the original. */
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null, 640);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected free(s: GiftSet): boolean {
    const over = this.shop.freeDeliveryOver();
    return !!over && s.total >= over;
  }
}
