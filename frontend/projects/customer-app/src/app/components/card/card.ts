import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { ProductListItem } from '@dekora/shared';
import { ProductCard } from '@dekora/ui';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { PicksService } from '../../core/picks.service';
import { texts } from '../../core/texts';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { NavService } from '../../shell/nav.service';

/** The shop's own product card, already wired: photo, name, price, saving and one tap into the bag. */
@Component({
  selector: 'fr-card',
  imports: [ProductCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (p(); as p) {
      <dk-product-card [variant]="variant()" [name]="picks.name(p)" [link]="nav.link('product', p.slug || p.id)" [price]="(p.hasPriceRange ? t().from + ' ' : '') + picks.den(p.lowestPrice)" [oldPrice]="p.isDiscounted && p.basePrice > p.lowestPrice ? picks.den(p.basePrice) : null"
        [imageUrl]="picks.img(p.primaryImageUrl)" [soldOut]="p.soldOut" [soldOutLabel]="t().sold" [saved]="saved.has(p.id)" [saveLabel]="t().save" [savedLabel]="t().saved" (savedChange)="saved.toggle(p.id)"
        [addLabel]="add() ? t().add : null" [adding]="quick.busy() === p.id" (add)="put(p)" />
    }
  `,
  styles: `:host { display: block; min-width: 0; }`,
})
export class Card {
  readonly p = input.required<ProductListItem>();
  readonly add = input(true);
  readonly variant = input<'grid' | 'rail'>('grid');
  readonly big = input(false);
  readonly eager = input(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly nav = inject(NavService);
  protected readonly picks = inject(PicksService);
  protected readonly saved = inject(WishlistService);
  protected readonly quick = inject(QuickAddService);
  protected readonly t = texts({
    mk: { sold: 'Распродадено', from: 'од', add: 'Додај во кошничка', save: 'Зачувај', saved: 'Зачувано' },
    en: { sold: 'Sold out', from: 'from', add: 'Add to bag', save: 'Save', saved: 'Saved' },
    sq: { sold: 'E shitur', from: 'nga', add: 'Shto në shportë', save: 'Ruaj', saved: 'E ruajtur' },
  });
  protected put(p: ProductListItem): void {
    this.quick.add(p, this.host.nativeElement.querySelector<HTMLElement>('img'), 'card');
  }
}
