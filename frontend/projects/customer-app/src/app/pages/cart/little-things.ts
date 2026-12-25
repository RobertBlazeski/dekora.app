import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AddonSuggestion, toneFit } from '@dekora/shared';
import { ProductsApi } from '../../core/api/products.api';
import { CartService } from '../../core/cart/cart.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { PicksService } from '../../core/picks.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { texts } from '../../core/texts';
import { NavService } from '../../shell/nav.service';
import { Icon } from '../../ui/icon';
import { carry } from '../../ui/photo-tap';

/** Small things that go with the bag, picked by the server (AddonRanker), one tap each. */
@Component({
  selector: 'fr-little-things',
  imports: [RouterLink, Icon],
  template: `
    @if (items().length) {
      <section class="s">
        <h2>{{ small() ? t().title : t().big }}</h2>
        <div class="rail">
          @for (a of items(); track a.id) {
            <article>
              <a [routerLink]="nav.link('product', a.slug || a.id)" (click)="carry($event)"><img [src]="picks.img(a.primaryImageUrl, 320)" alt="" loading="lazy" /><span class="n">{{ picks.name(a) }}</span><span class="p">{{ picks.den(a.lowestPrice) }}</span></a>
              <button type="button" [attr.aria-label]="t().add + ': ' + picks.name(a)" [disabled]="!!quick.busy()" (click)="add(a, $event)"><fr-i n="plus" [s]="20" [w]="2" /></button>
            </article>
          }
        </div>
      </section>
    }
  `,
  styles: `
    .s { margin-top: 28px; } h2 { margin: 0; font: 400 21px/1.2 var(--show); }
    .rail { margin-top: 14px; gap: 10px; }
    article { position: relative; width: 138px; }
    a { display: block; color: var(--ink); text-decoration: none; }
    img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border: 1px solid var(--line); border-radius: 16px; background: var(--color-sand); }
    .n { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin: 8px 2px 0; font-size: 15px; line-height: 1.3; } .p { display: block; margin: 3px 2px 0; font-size: 15px; font-weight: 600; }
    button { position: absolute; right: 6px; top: 86px; display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; background: var(--card); color: var(--wine); box-shadow: var(--shadow-lift); cursor: pointer; }
    @media (min-width: 900px) { .rail { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-inline: 0; padding-inline: 0; } article { width: auto; } article:nth-child(n + 5) { display: none; } button { top: auto; bottom: calc(100% - 100cqw + 6px); } article { container-type: inline-size; } }
  `,
})
export class LittleThings {
  protected readonly nav = inject(NavService);
  protected readonly picks = inject(PicksService);
  protected readonly quick = inject(QuickAddService);
  protected readonly carry = carry;
  private readonly api = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly shop = inject(ShopSettingsStore);
  private readonly catalogue = inject(CatalogueStore);
  /** Little in price too, so the heading is true. */
  protected readonly small = signal(false);
  protected readonly items = signal<AddonSuggestion[]>([]);
  private readonly key = computed(() => [...new Set(this.cart.cartItems().map((i) => i.productId))].sort().join(','));
  protected readonly t = texts({
    mk: { title: 'Нешто мало кон подарокот', big: 'Можеби ќе ви се допадне и ова', add: 'Додај' },
    en: { title: 'Something small to go with it', big: 'You might like these too', add: 'Add' },
    sq: { title: 'Diçka e vogël me dhuratën', big: 'Ndoshta ju pëlqejnë edhe këto', add: 'Shto' },
  });
  constructor() {
    this.catalogue.load();
    effect(() => {
      const ids = this.key().split(',').filter(Boolean);
      untracked(() => {
        if (!ids.length) return this.items.set([]);
        const over = this.shop.freeDeliveryOver();
        this.api.getAddons(ids, [], 8, 'bag', this.cart.subtotal(), over ? over - this.cart.subtotal() : null).subscribe({
          next: (list) => {
            this.api.reportSuggestions(list.map((a) => a.id));
            // Colours that don't suit what's in the bag (pink next to red) go, as long as others remain.
            const by = this.catalogue.byId(), bag = ids.map((id) => by.get(id)?.colorFamily);
            const suits = list.filter((a) => bag.every((c) => toneFit(c, by.get(a.id)?.colorFamily) > 0));
            const ok = suits.length >= Math.min(2, list.length) ? suits : list, tiny = ok.filter((a) => a.lowestPrice <= 700);
            this.small.set(tiny.length >= 2);
            this.items.set(tiny.length >= 2 ? tiny : ok);
          },
          error: () => this.items.set([]),
        });
      });
    });
  }
  protected add(a: AddonSuggestion, e: Event): void {
    this.api.reportSuggestions([], a.id);
    this.quick.add(a, (e.currentTarget as HTMLElement).parentElement?.querySelector('img') ?? null, 'addon');
  }
}
