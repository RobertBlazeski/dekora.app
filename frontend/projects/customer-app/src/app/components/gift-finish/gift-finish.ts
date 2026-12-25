import { Component, computed, effect, inject, signal } from '@angular/core';
import { EmText, TiedRibbon } from '@dekora/ui';
import { Match, ProductListItem, Thing, bestNext, isFlowers, namesTeddy, resolveAssetUrl, resolveProductName, setFit, upgrades } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { ProductsApi } from '../../core/api/products.api';
import { CartService } from '../../core/cart/cart.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../core/money';
import { WhyLine } from '../why/why';

/**
 * In the bag, one best next step instead of a wall of extras: the thing that goes with this gift
 * (and why), or a bigger teddy when flowers and a teddy are already there, or simply "it's complete"
 * and a ribbon that ties itself. Nothing is added without a tap; every price is the full price.
 */
@Component({
  selector: 'app-gift-finish',
  imports: [TranslatePipe, EmText, TiedRibbon, WhyLine],
  template: `
    @if (state(); as s) {
      <section class="gf" [class.gf--done]="s.kind === 'done'">
        @switch (s.kind) {
          @case ('next') {
            <div class="gf-pics" aria-hidden="true">
              @if (img(s.main.primaryImageUrl); as u) {<img class="pa" [src]="u" alt="" />}
              <span class="plus">+</span>
              @for (m of [s.match.item]; track m.id) {@if (img(m.primaryImageUrl); as u) {<img class="pb" [src]="u" alt="" />}}
            </div>
            <div class="gf-t">
              <h2 class="gf-h"><dk-em [text]="'ui.bag.best' | translate" /></h2>
              <p class="gf-n">{{ name(s.match.item) }}</p>
              <app-why [why]="s.match.why" />
              <p class="gf-sum">{{ 'ui.bag.bestTotal' | translate: { p: den(cart.subtotal() + s.match.item.lowestPrice) } }}</p>
              <div class="gf-act">
                <button type="button" class="dk-btn gf-add" [disabled]="!!quick.busy()" (click)="add(s.match.item)">+ {{ 'ui.bag.bestAdd' | translate: { p: den(s.match.item.lowestPrice) } }}</button>
                @if (matches().length > 1) {
                  <button type="button" class="gf-other" (click)="at.set(at() + 1)">{{ 'ui.bag.bestOther' | translate }}</button>
                }
              </div>
            </div>
          }
          @case ('up') {
            <div class="gf-pics gf-pics--up" aria-hidden="true">
              @if (img(s.up.from.primaryImageUrl ?? null); as u) {<img class="pa" [src]="u" alt="" />}
              <span class="plus">→</span>
              @if (img(s.up.to.primaryImageUrl); as u) {<img class="pb" [src]="u" alt="" />}
            </div>
            <div class="gf-t">
              <h2 class="gf-h">{{ 'ui.bag.upTitle' | translate }}</h2>
              <p class="gf-n">{{ name(s.up.to) }}</p>
              <app-why [why]="s.up.closesDelivery ? ['delivery', 'same'] : ['same']" />
              <div class="gf-act">
                <button type="button" class="dk-btn dk-btn--outline gf-add" [disabled]="busy()" (click)="upgrade(s.up.from, s.up.to)">{{ 'ui.bag.upDo' | translate: { p: den(s.up.extra) } }}</button>
              </div>
            </div>
          }
          @default {
            <div class="gf-t gf-t--done"><b>{{ 'ui.bag.complete' | translate }}</b><span>{{ 'ui.bag.completeSub' | translate }}</span></div>
          }
        }
        @if (complete()) {<dk-tied-ribbon class="gf-ribbon" [tied]="tied()" />}
      </section>
    }
  `,
  styleUrl: './gift-finish.scss',
})
export class GiftFinish {
  protected readonly cart = inject(CartService);
  protected readonly quick = inject(QuickAddService);
  private readonly api = inject(ProductsApi);
  private readonly catalogue = inject(CatalogueStore);
  private readonly shop = inject(ShopSettingsStore);
  private readonly marketing = inject(MarketingTagsService);
  private readonly translation = inject(TranslationService);
  protected readonly den = formatDen;
  protected readonly at = signal(0);
  protected readonly busy = signal(false);
  protected readonly tied = signal(false);

  private readonly things = computed(() => this.catalogue.things(this.cart.cartItems()));
  protected readonly matches = computed<Match<ProductListItem>[]>(() =>
    bestNext(this.things(), this.catalogue.products(), { subtotal: this.cart.subtotal(), freeOver: this.shop.freeDeliveryOver(), occasions: this.catalogue.occasions() }, 3),
  );
  /** Flowers and a teddy, in colours that suit each other. */
  protected readonly complete = computed(() => {
    const t = this.things();
    return t.some(namesTeddy) && t.some(isFlowers) && setFit(t.map((x) => x.colorFamily)) > 0;
  });
  protected readonly state = computed(() => {
    const t = this.things();
    if (!t.length) return null;
    const m = this.matches();
    if (m.length) return { kind: 'next' as const, match: m[this.at() % m.length], main: [...t].sort((a, b) => b.lowestPrice - a.lowestPrice)[0] as ProductListItem };
    const up = upgrades(t, this.catalogue.products(), { subtotal: this.cart.subtotal(), freeOver: this.shop.freeDeliveryOver() })[0];
    if (up) return { kind: 'up' as const, up };
    return this.complete() ? { kind: 'done' as const } : null;
  });

  constructor() {
    this.catalogue.load();
    effect(() => {
      const c = this.complete();
      setTimeout(() => this.tied.set(c), c ? 250 : 0);
    });
  }
  protected name(p: { name: string; nameEn?: string | null; nameSq?: string | null }): string {
    return resolveProductName(this.translation.currentLocale(), { name: p.name, nameEn: p.nameEn ?? null, nameSq: p.nameSq ?? null });
  }
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null, 320);
  }
  protected add(p: ProductListItem): void {
    this.at.set(0);
    this.quick.add(p, document.querySelector('.gf .pb'), 'bag_best');
  }
  /** The same teddy, bigger: the line in the bag changes, nothing is added twice. */
  protected upgrade(from: Thing, to: ProductListItem): void {
    const line = this.cart.cartItems().find((i) => i.productId === from.id);
    if (!line) return;
    this.busy.set(true);
    this.api.getById(to.id).subscribe({
      next: (d) => {
        this.busy.set(false);
        this.cart.updateItem(line.id, { productId: d.id, productName: this.name(d), imageUrl: d.images[0]?.url ?? null, unitPrice: d.discountedPrice ?? d.basePrice, selectedSize: null, selectedColors: [], asPhoto: [] });
        this.marketing.track('addon_swapped', { item_id: d.id, page: 'bag_upgrade' });
      },
      error: () => this.busy.set(false),
    });
  }
}
