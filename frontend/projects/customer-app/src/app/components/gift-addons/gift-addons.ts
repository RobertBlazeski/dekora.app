import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AddonSuggestion, ProductDetail, resolveAssetUrl, resolveProductName, toneFit } from '@dekora/shared';
import { CatalogueStore } from '../../core/catalogue.store';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { ProductsApi } from '../../core/api/products.api';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { CartService } from '../../core/cart/cart.service';
import { CoinGoalService } from '../../core/coin-goal.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../core/money';
import { AddonChoice, AddonQuickView, asPhotoGroups, defaultChoice, missingColours } from './addon-quick-view';

/**
 * Small things to add to the bag, picked by the server (AddonRanker).
 * - Bag sheet (variant "sheet"): "Add a little surprise", add-ons for the product just added.
 * - Bag page (variant "page"): "Add something small", add-ons first, then other inexpensive
 *   gifts related to what's in the bag.
 * The round button wraps and adds at once (cheapest size, first colour). Tapping the photo opens
 * the quick view in place to see more and choose the size or colour.
 */
@Component({
  selector: 'app-gift-addons',
  imports: [TranslatePipe, EmText, AddonQuickView],
  templateUrl: './gift-addons.html',
  styleUrl: './gift-addons.scss',
  host: { '[class.ga--page]': "variant() === 'page'" },
})
export class GiftAddons {
  /** The products to match (the one just added). Without it the whole bag is used. */
  readonly for = input<string[] | null>(null);
  readonly variant = input<'sheet' | 'page'>('sheet');
  readonly take = input(3);
  /** What was paid for the gift just added: add-ons are sized to it. */
  readonly price = input<number | null>(null);
  /** True while the quick view is open (the bag sheet hides its other parts meanwhile). */
  readonly peeking = output<boolean>();

  private readonly api = inject(ProductsApi);
  private readonly catalogue = inject(CatalogueStore);
  private readonly cart = inject(CartService);
  private readonly shop = inject(ShopSettingsStore);
  private readonly router = inject(Router);
  private readonly marketing = inject(MarketingTagsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly translation = inject(TranslationService);
  protected readonly g = inject(CoinGoalService);

  protected readonly items = signal<AddonSuggestion[]>([]);
  /** productId → the bag line added from here (tap again to take it out). */
  protected readonly added = signal<Record<string, string>>({});
  protected readonly justAdded = signal<string | null>(null);

  private readonly details = signal<Record<string, ProductDetail>>({});

  /** "од 230 ден" while it has more than one size and isn't picked yet. */
  protected manySizes(id: string): boolean {
    const d = this.details()[id];
    return !!d && (d.customSizeEnabled || (d.sizesEnabled && d.sizes.length > 1));
  }
  protected readonly peekId = signal<string | null>(null);
  protected readonly peek = computed(() => {
    const id = this.peekId();
    return id ? (this.details()[id] ?? null) : null;
  });
  /** The quick view opens on the size that fits the gift. */
  protected readonly peekStart = computed(() => {
    const d = this.peek();
    const a = this.items().find((x) => x.id === d?.id);
    return d ? defaultChoice(d, a?.suggestedSize) : null;
  });

  /** What to match against: the given products, or the bag minus what was added here. */
  private readonly matchIds = computed(() => {
    const given = this.for();
    if (given) return given;
    const mine = new Set(Object.keys(this.added()));
    return [...new Set(this.cart.cartItems().map((i) => i.productId))].filter((id) => !mine.has(id));
  });
  private readonly matchKey = computed(() => [...this.matchIds()].sort().join(','));

  constructor() {
    this.catalogue.load();
    effect(() => {
      const key = this.matchKey();
      untracked(() => this.load(key ? key.split(',') : []));
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      if (this.justAdded()) {
        clearTimeout(timer);
        timer = setTimeout(() => this.justAdded.set(null), 900);
      }
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  private load(ids: string[]): void {
    if (!ids.length) {
      this.items.set([]);
      return;
    }
    const mine = new Set(Object.keys(this.added()));
    const exclude = this.cart.cartItems().map((i) => i.productId).filter((id) => !ids.includes(id) && !mine.has(id));
    const over = this.shop.freeDeliveryOver();
    const left = over ? over - this.cart.subtotal() : null;
    this.api.getAddons(ids, exclude, this.take(), this.variant() === 'page' ? 'bag' : undefined, this.variant() === 'sheet' ? this.price() : this.cart.subtotal(), left).subscribe({
      next: (list) => {
        this.api.reportSuggestions(list.map((a) => a.id));
        // Keep the ones added from here in the row (ticked) even if the server would now skip them.
        const keep = this.items().filter((a) => mine.has(a.id) && !list.some((x) => x.id === a.id));
        // Colours that don't suit what's in the bag (pink next to red) go, as long as others remain.
        const by = this.catalogue.byId();
        const bag = ids.map((id) => by.get(id)?.colorFamily);
        const suits = list.filter((a) => bag.every((c) => toneFit(c, by.get(a.id)?.colorFamily) > 0));
        this.items.set([...keep, ...(suits.length >= Math.min(2, list.length) ? suits : list)]);
        // Fetch details now so "+" and the quick view are instant.
        for (const a of list.slice(0, 4)) this.fetch(a.id);
      },
      error: () => this.items.set([]),
    });
  }

  private fetch(id: string, then?: () => void): void {
    if (this.details()[id]) {
      then?.();
      return;
    }
    this.api.getById(id).subscribe({
      next: (d) => {
        this.details.update((m) => ({ ...m, [id]: d }));
        then?.();
      },
      error: () => {},
    });
  }

  protected name(a: { name: string; nameEn: string | null; nameSq: string | null }): string {
    return resolveProductName(this.translation.currentLocale(), a);
  }
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null, 320);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  private link(a: { slug?: string | null; id: string }): (string | number)[] {
    return ['/', this.translation.currentLocale(), 'product', a.slug || a.id];
  }

  protected isAdded(id: string): boolean {
    return id in this.added();
  }

  /** Round button: wrap and add right away, or take it back out. */
  protected tapAdd(a: AddonSuggestion): void {
    if (this.isAdded(a.id)) {
      this.remove(a.id);
      return;
    }
    this.fetch(a.id, () => {
      const d = this.details()[a.id];
      if (!d) return;
      const c = defaultChoice(d, a.suggestedSize);
      // More than one colour: the customer chooses it in the quick view.
      if (missingColours(d, c).length) this.open(a);
      else this.addDetail(d, c);
    });
  }

  protected open(a: AddonSuggestion): void {
    this.fetch(a.id, () => {
      const d = this.details()[a.id];
      if (!d) return;
      this.peekId.set(a.id);
      this.peeking.emit(true);
      this.toTop();
      this.marketing.viewItem({ id: d.id, name: d.name, price: a.lowestPrice }, 'addon');
    });
  }
  protected close(): void {
    this.peekId.set(null);
    this.peeking.emit(false);
    this.toTop();
  }

  protected confirmPeek(c: AddonChoice): void {
    const d = this.peek();
    if (!d) return;
    if (this.isAdded(d.id)) {
      this.remove(d.id);
      return;
    }
    this.addDetail(d, c);
    setTimeout(() => this.close(), 700);
  }

  protected fullPage(): void {
    const d = this.peek();
    if (!d) return;
    this.close();
    this.router.navigate(this.link(d));
  }

  /** In the bag sheet: back to the top of the sheet. On the bag page: bring this block into view. */
  private toTop(): void {
    const el = this.host.nativeElement;
    const sheet = el.closest?.('.dk-sheet') as HTMLElement | null;
    queueMicrotask(() => {
      if (sheet) sheet.scrollTo({ top: 0, behavior: 'smooth' });
      else if (el.getBoundingClientRect().top < 70) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  private remove(id: string): void {
    const line = this.added()[id];
    if (line) this.cart.removeItem(line);
    this.added.update((m) => {
      const next = { ...m };
      delete next[id];
      return next;
    });
  }

  private addDetail(d: ProductDetail, c: AddonChoice): void {
    if (d.customSizeEnabled || d.soldOut) {
      this.router.navigate(this.link(d));
      return;
    }
    this.api.reportSuggestions([], d.id);
    this.cart.addItem({
      productId: d.id,
      productName: this.name(d),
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
    const line = this.cart.cartItems().at(-1);
    if (line) this.added.update((m) => ({ ...m, [d.id]: line.id }));
    this.justAdded.set(d.id);
    this.marketing.addToCart({ id: d.id, name: d.name, price: c.price }, 'addon');
    this.marketing.track('addon_added', { item_id: d.id, value: c.price, page: this.variant() === 'page' ? 'bag' : 'after_add' });
  }
}
