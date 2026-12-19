import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AddonSuggestion, ProductDetail, resolveAssetUrl, resolveLocalizedText, resolveProductName } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { ProductsApi } from '../../core/api/products.api';
import { CartService } from '../../core/cart/cart.service';
import { CoinGoalService } from '../../core/coin-goal.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../pages/home/home';

/**
 * "Complete the gift": small things that go with what's in the bag (teddy, chocolates, a card).
 * The server picks them (AddonRanker). Tapping a card opens a quick view in place (bigger
 * photos, description, size and colour) so nobody has to leave the bag to decide; the round
 * button adds straight away when there is nothing to choose.
 *
 * `for` = the products to match (the one just added). Without it the whole bag is used and
 * anything added from here stays in the row (ticked) instead of disappearing.
 */
@Component({
  selector: 'app-gift-addons',
  imports: [TranslatePipe, EmText],
  templateUrl: './gift-addons.html',
  styleUrl: './gift-addons.scss',
  host: { '[class.ga--page]': "variant() === 'page'" },
})
export class GiftAddons {
  readonly for = input<string[] | null>(null);
  readonly variant = input<'sheet' | 'page'>('sheet');
  readonly take = input(3);
  /** True while the quick view is open (the bag sheet hides its other parts meanwhile). */
  readonly peeking = output<boolean>();

  private readonly api = inject(ProductsApi);
  private readonly cart = inject(CartService);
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
  protected readonly peekId = signal<string | null>(null);
  protected readonly peek = computed(() => {
    const id = this.peekId();
    return id ? (this.details()[id] ?? null) : null;
  });
  protected readonly photo = signal(0);
  protected readonly moreText = signal(false);
  protected readonly size = signal<string | null>(null);
  protected readonly colors = signal<Record<string, string>>({});

  /** What to match against: the given products, or the bag minus what was added here. */
  private readonly matchIds = computed(() => {
    const given = this.for();
    if (given) return given;
    const mine = new Set(Object.keys(this.added()));
    return [...new Set(this.cart.cartItems().map((i) => i.productId))].filter((id) => !mine.has(id));
  });
  private readonly matchKey = computed(() => [...this.matchIds()].sort().join(','));

  constructor() {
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
    this.api.getAddons(ids, exclude, this.take()).subscribe({
      next: (list) => {
        // Keep the ones added from here in the row (ticked) even if the server would now skip them.
        const keep = this.items().filter((a) => mine.has(a.id) && !list.some((x) => x.id === a.id));
        this.items.set([...list, ...keep].slice(0, Math.max(this.take(), list.length + keep.length)));
        // Fetch details now so the quick view opens instantly.
        for (const a of list) this.fetch(a.id);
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

  // ---------- text ----------
  protected name(a: { name: string; nameEn: string | null; nameSq: string | null }): string {
    return resolveProductName(this.translation.currentLocale(), a);
  }
  protected desc(d: ProductDetail): string {
    return resolveLocalizedText(this.translation.currentLocale(), d.description, d.descriptionEn, d.descriptionSq);
  }
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected link(a: { slug?: string | null; id: string }): (string | number)[] {
    return ['/', this.translation.currentLocale(), 'product', a.slug || a.id];
  }

  // ---------- cards ----------
  protected isAdded(id: string): boolean {
    return id in this.added();
  }

  /** Round button: add (or open the quick view when there's something to choose), or take out. */
  protected tapAdd(a: AddonSuggestion): void {
    if (this.isAdded(a.id)) {
      this.remove(a.id);
      return;
    }
    if (a.hasOptions) {
      this.open(a);
      return;
    }
    this.fetch(a.id, () => {
      const d = this.details()[a.id];
      if (d) this.addDetail(d, this.defaultSize(d), this.defaultColors(d));
    });
  }

  protected open(a: AddonSuggestion): void {
    this.fetch(a.id, () => {
      const d = this.details()[a.id];
      if (!d) return;
      this.size.set(this.defaultSize(d));
      this.colors.set(this.defaultColors(d));
      this.photo.set(0);
      this.moreText.set(false);
      this.peekId.set(a.id);
      this.peeking.emit(true);
      this.toTop();
      this.marketing.viewItem({ id: d.id, name: d.name, price: this.priceOf(d, this.size()) }, 'addon');
    });
  }
  protected close(): void {
    this.peekId.set(null);
    this.peeking.emit(false);
    this.toTop();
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

  // ---------- quick view ----------
  private defaultSize(d: ProductDetail): string | null {
    if (!d.sizesEnabled || !d.sizes.length) return null;
    return [...d.sizes].sort((x, y) => (x.discountedPrice ?? x.price) - (y.discountedPrice ?? y.price))[0].name;
  }
  private defaultColors(d: ProductDetail): Record<string, string> {
    const out: Record<string, string> = {};
    for (const grp of d.colorGroups) {
      const c = grp.colors.find((x) => !x.soldOut);
      if (c) out[grp.name] = c.name;
    }
    return out;
  }
  protected priceOf(d: ProductDetail, size: string | null): number {
    const s = size ? d.sizes.find((x) => x.name === size) : null;
    if (s) return s.discountedPrice ?? s.price;
    return d.discountedPrice ?? d.basePrice;
  }
  protected regularOf(d: ProductDetail, size: string | null): number {
    const s = size ? d.sizes.find((x) => x.name === size) : null;
    return s ? s.price : d.basePrice;
  }
  protected pickColor(group: string, color: string): void {
    this.colors.update((m) => ({ ...m, [group]: color }));
  }
  protected onPhotos(e: Event): void {
    const el = e.target as HTMLElement;
    this.photo.set(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  }

  protected addPeek(): void {
    const d = this.peek();
    if (!d || d.customSizeEnabled) return;
    if (this.isAdded(d.id)) {
      this.remove(d.id);
      return;
    }
    this.addDetail(d, this.size(), this.colors());
    setTimeout(() => this.close(), 650);
  }

  protected fullPage(): void {
    const d = this.peek();
    if (!d) return;
    this.close();
    this.router.navigate(this.link(d));
  }

  private addDetail(d: ProductDetail, size: string | null, colors: Record<string, string>): void {
    if (d.customSizeEnabled || d.soldOut) {
      this.router.navigate(this.link(d));
      return;
    }
    const price = this.priceOf(d, size);
    this.cart.addItem({
      productId: d.id,
      productName: this.name(d),
      imageUrl: d.images[0]?.url ?? null,
      unitPrice: price,
      quantity: 1,
      selectedSize: size,
      selectedColors: Object.entries(colors).map(([groupName, colorName]) => ({ groupName, colorName })),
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
    this.marketing.addToCart({ id: d.id, name: d.name, price }, 'addon');
  }
}
