import { Injectable, inject } from '@angular/core';
import { resolveProductName } from '@dekora/shared';
import { Observable, map } from 'rxjs';
import { ProductsApi } from '../api/products.api';
import { TranslationService } from '../../i18n/translation.service';
import { CartService } from './cart.service';

/**
 * One-tap add without opening the product: cheapest size, first colour in stock, no extras or
 * lettering. Used by "Make it a set" on the product page and "Add something small" in the bag.
 */
@Injectable({ providedIn: 'root' })
export class QuickAddService {
  private readonly api = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly translation = inject(TranslationService);

  /** Emits the new line's price once added. */
  add(productId: string): Observable<number> {
    return this.api.getById(productId).pipe(
      map((d) => {
        const size = d.sizesEnabled && d.sizes.length ? [...d.sizes].sort((a, b) => (a.discountedPrice ?? a.price) - (b.discountedPrice ?? b.price))[0] : null;
        const price = size
          ? size.discountedPrice ?? size.price
          : d.customSizeEnabled
            ? (d.customSizeUnitPrice ?? 0) + (d.customSizeBaseFee ?? 0)
            : d.discountedPrice ?? d.basePrice;
        this.cart.addItem({
          productId: d.id,
          productName: resolveProductName(this.translation.currentLocale(), d),
          imageUrl: d.images[0]?.url ?? null,
          unitPrice: price,
          quantity: 1,
          selectedSize: size ? size.name : d.customSizeEnabled ? `Custom (1 x ${d.customSizeUnitLabel ?? ''})` : null,
          selectedColors: d.colorGroups
            .map((g) => ({ groupName: g.name, colorName: g.colors.find((c) => !c.soldOut)?.name ?? '' }))
            .filter((c) => c.colorName),
          customText: null,
          selectedExtras: [],
          extraCustomTexts: [],
          customSizeQuantity: d.customSizeEnabled && !size ? 1 : null,
          lettering: null,
          letteringType: null,
          cardMessage: null,
        });
        return price;
      }),
    );
  }
}
