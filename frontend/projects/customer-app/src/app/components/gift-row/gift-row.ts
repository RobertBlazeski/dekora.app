import { Component, computed, inject, input } from '@angular/core';
import { ProductListItem, bestNext, recommend, resolveAssetUrl, resolveProductName } from '@dekora/shared';
import { EmText, ProductCard } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { RecentlyViewedService } from '../../core/recently-viewed.service';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../core/money';

/**
 * A short shelf that keeps a page from being a dead end (empty bag, empty wishlist, 404): what this
 * visitor opened lately on this device, then the shop's own order. With `goesWith` it shows what
 * belongs next to those gifts instead.
 */
@Component({
  selector: 'app-gift-row',
  imports: [EmText, ProductCard, TranslatePipe],
  template: `
    @if (list().length) {
      <section class="gr">
        <h2 class="gr-t"><dk-em [text]="text() || (heading() | translate)" /></h2>
        <div class="gr-row no-scrollbar">
          @for (p of list(); track p.id) {
            <dk-product-card class="gr-c" variant="rail" [name]="name(p)" [link]="['/', loc(), 'product', p.slug || p.id]" [price]="den(p.lowestPrice) + ' ' + ('ui.cur' | translate)" [imageUrl]="img(p)"
              [saved]="wishlist.has(p.id)" [saveLabel]="'ui.common.save' | translate" [savedLabel]="'ui.common.saved' | translate" (savedChange)="wishlist.toggle(p.id)"
              [addLabel]="'ui.moment.add' | translate" [adding]="quick.busy() === p.id" (add)="quick.add(p, $event, 'row')" />
          }
        </div>
      </section>
    }
  `,
  styles: `
    .gr { margin-top: 34px; text-align: left; }
    .gr-t { margin: 0 0 14px; font: 400 24px/1.15 var(--font-display); }
    .gr-row { display: flex; gap: 12px; overflow-x: auto; margin: 0 calc(-1 * var(--gr-out, var(--side))); padding: 16px var(--gr-out, var(--side)) 6px; margin-top: -8px; scroll-snap-type: x proximity; scroll-padding-left: var(--gr-out, var(--side)); }
    .gr-c { flex: none; scroll-snap-align: start; animation: grIn .5s cubic-bezier(.2,.8,.2,1) both; }
    .gr-c:nth-child(2) { animation-delay: .06s; } .gr-c:nth-child(3) { animation-delay: .12s; } .gr-c:nth-child(n+4) { animation-delay: .18s; }
    @keyframes grIn { from { opacity: 0; transform: translateY(18px); } }
    @media (min-width: 900px) { .gr-t { font-size: 30px; } }
    @media (prefers-reduced-motion: reduce) { .gr-c { animation: none; } }
  `,
})
export class GiftRow {
  /** Texts key; when nothing was viewed yet and there is no goesWith, `elseHeading`. */
  readonly title = input('ui.row.picks');
  readonly seenTitle = input('ui.bag.emptyBack');
  readonly goesWith = input<readonly string[] | null>(null);
  readonly take = input(8);
  /** A ready list with its own heading (already translated), instead of the shelf's own choice. */
  readonly items = input<readonly ProductListItem[] | null>(null);
  readonly text = input('');
  protected readonly quick = inject(QuickAddService);
  protected readonly wishlist = inject(WishlistService);
  private readonly catalogue = inject(CatalogueStore);
  private readonly viewed = inject(RecentlyViewedService);
  private readonly translation = inject(TranslationService);
  protected readonly loc = this.translation.currentLocale;
  protected readonly den = formatDen;

  private readonly seen = computed(() => {
    const by = this.catalogue.byId();
    return this.viewed.ids().map((id) => by.get(id)).filter((p): p is ProductListItem => !!p && !p.soldOut && !!p.primaryImageUrl);
  });
  protected readonly heading = computed(() => (!this.goesWith() && this.seen().length >= 3 ? this.seenTitle() : this.title()));
  protected readonly list = computed<ProductListItem[]>(() => {
    const given = this.items();
    if (given) return given.slice(0, this.take());
    const all = this.catalogue.products();
    if (!all.length) return [];
    const ids = this.goesWith();
    if (ids) {
      const by = this.catalogue.byId();
      const base = ids.map((id) => by.get(id)).filter((p): p is ProductListItem => !!p);
      const out = new Map<string, ProductListItem>();
      for (const b of base.slice(0, 4))
        for (const m of bestNext([b], all, { subtotal: b.lowestPrice, freeOver: null, occasions: this.catalogue.occasions() }, 3)) if (!ids.includes(m.item.id)) out.set(m.item.id, m.item);
      return [...out.values()].slice(0, this.take());
    }
    const s = this.seen();
    const rest = recommend(all, { pins: all.filter((p) => p.isFeatured).map((p) => p.id), occasions: this.catalogue.occasions() }).filter((p) => !s.includes(p) && !p.soldOut);
    return [...(s.length >= 3 ? s : []), ...rest].slice(0, this.take());
  });

  constructor() {
    this.catalogue.load();
  }
  protected name(p: ProductListItem): string {
    return resolveProductName(this.loc(), p);
  }
  protected img(p: ProductListItem): string | null {
    return resolveAssetUrl(environment.apiUrl, p.primaryImageUrl);
  }
}
