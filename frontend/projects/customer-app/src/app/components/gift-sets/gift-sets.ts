import { isPlatformBrowser } from '@angular/common';
import { Component, ElementRef, PLATFORM_ID, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Category, GiftSet, GiftSetAudience, GiftSetsNow, resolveAssetUrl, resolveLocalizedText, resolveProductName } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { GiftSetsApi } from '../../core/api/gift-sets.api';
import { ProductsApi } from '../../core/api/products.api';
import { CartService } from '../../core/cart/cart.service';
import { FlyToCartService } from '../../core/cart/fly-to-cart.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../pages/home/home';
import { asPhotoGroups, defaultChoice, missingColours } from '../gift-addons/addon-quick-view';

const AUDIENCES: GiftSetAudience[] = ['her', 'mom', 'kid'];

/**
 * "Готови комплети": one set at a time, shown large on deep burgundy, tabs by person, the two
 * photos joined by the Dekora emblem, the name in italic serif, what's in it, the full price
 * (always the sum of its products), one wide button. Small pairs below switch between sets.
 * The occasion coming up names the section and picks the first tab.
 * `page`: 'home' (full section) or 'shop' (the same, a little tighter, inside the grid).
 */
@Component({
  selector: 'app-gift-sets',
  imports: [TranslatePipe],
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
  private readonly marketing = inject(MarketingTagsService);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly shop = inject(ShopSettingsStore);
  private readonly translation = inject(TranslationService);
  private readonly photo = viewChild<ElementRef<HTMLElement>>('photo');

  protected readonly data = signal<GiftSetsNow | null>(null);
  protected readonly who = signal<GiftSetAudience | null>(null);
  protected readonly atId = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly added = signal<string | null>(null);
  /** Bumps on every switch so the photos rise in again. */
  protected readonly gen = signal(0);

  protected readonly audiences = computed(() => {
    const sets = this.data()?.sets ?? [];
    return AUDIENCES.filter((a) => sets.some((s) => s.audience === a));
  });
  /** The occasion coming up picks the first tab: Valentine's → her, Women's/Mother's Day → mum, Children's Day → kid. */
  private readonly seasonWho = computed<GiftSetAudience | null>(() => {
    const s = (this.data()?.season ?? '').toLowerCase();
    if (!s) return null;
    if (/мајк|жена|mother|women|nën|gru/.test(s)) return 'mom';
    if (/деца|дете|child|kid|fëmij/.test(s)) return 'kid';
    return 'her';
  });
  protected readonly activeWho = computed(() => {
    const list = this.audiences();
    const w = this.who() ?? this.seasonWho();
    return w && list.includes(w) ? w : (list[0] ?? null);
  });
  protected readonly mine = computed(() => (this.data()?.sets ?? []).filter((s) => s.audience === this.activeWho()));
  protected readonly current = computed(() => this.mine().find((s) => s.id === this.atId()) ?? this.mine()[0] ?? null);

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
    const at = t.indexOf(occ);
    return at < 0 ? [t, '', ''] : [t.slice(0, at), occ, t.slice(at + occ.length)];
  });

  private readonly categories = signal<Category[]>([]);

  constructor() {
    this.api.now().subscribe((d) => this.data.set(d));
    inject(CategoriesApi).getAll().subscribe({ next: (c) => this.categories.set(c), error: () => {} });
  }

  protected pickWho(a: GiftSetAudience): void {
    if (a === this.activeWho()) return;
    this.who.set(a);
    this.atId.set(null);
    this.added.set(null);
    this.gen.update((g) => g + 1);
  }
  protected pickSet(s: GiftSet): void {
    if (s.id === this.current()?.id) return;
    this.atId.set(s.id);
    this.added.set(null);
    this.gen.update((g) => g + 1);
  }

  /** One tap: every product as its own bag line. Something with a colour to choose opens the
   * first product with the others already in its set, so nothing is chosen for the customer. */
  protected addSet(s: GiftSet): void {
    if (this.busy()) return;
    this.busy.set(true);
    forkJoin(s.items.map((i) => this.productsApi.getById(i.productId))).subscribe({
      next: (details) => {
        this.busy.set(false);
        const choices = details.map((d, k) => ({ d, c: defaultChoice(d, s.items[k].size) }));
        if (choices.some(({ d, c }) => d.customSizeEnabled || missingColours(d, c).length)) {
          this.openSet(s);
          return;
        }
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
        const el = this.photo()?.nativeElement;
        if (el && this.isBrowser) this.fly.fly(el, this.img(s.items[0]?.imageUrl));
        this.added.set(s.id);
      },
      error: () => {
        this.busy.set(false);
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
  protected setDesc(s: GiftSet): string {
    return resolveLocalizedText(this.locale(), s.description, s.descriptionEn, s.descriptionSq);
  }
  protected occName(name: string): string {
    const c = this.categories().find((x) => x.name === name);
    return c ? resolveProductName(this.locale(), c) : name;
  }
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected free(s: GiftSet): boolean {
    const over = this.shop.freeDeliveryOver();
    return !!over && s.total >= over;
  }
}
