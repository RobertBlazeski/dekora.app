import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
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
  protected readonly sets = computed(() => {
    const all = this.data()?.sets ?? [];
    const mine = all.filter((s) => s.audience === this.seasonWho());
    return mine.length ? mine : all.filter((s) => s.audience === (AUDIENCES.find((a) => all.some((x) => x.audience === a)) ?? 'her'));
  });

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
    this.at.set(Math.round(el.scrollLeft / (card.offsetWidth + 12)));
  }
  protected go(dir: -1 | 1): void {
    const el = this.rail()?.nativeElement;
    const card = el?.querySelector('.gs-card') as HTMLElement | null;
    if (!el || !card) return;
    const i = Math.max(0, Math.min(this.sets().length - 1, this.at() + dir));
    el.scrollTo({ left: i * (card.offsetWidth + 12), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
        if (this.isBrowser) this.fly.fly(photo, this.img(s.items[0]?.imageUrl));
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
