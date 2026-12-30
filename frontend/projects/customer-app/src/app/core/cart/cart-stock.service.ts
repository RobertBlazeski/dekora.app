import { Injectable, computed, inject, signal } from '@angular/core';
import { ProductsApi } from '../api/products.api';
import { OwnBouquetService } from '../own-bouquet.service';
import { ShopSettingsStore } from '../shop-settings.store';
import { CartService } from './cart.service';

/**
 * Re-checks the bag against current stock (a gift can sell out after it was added). Bag and
 * Checkout flag sold-out lines and Checkout refuses to place the order until they're removed,
 * instead of the customer only finding out from the server at the very last step.
 * A bouquet made in the builder is checked by the server against today's colours and prices.
 */
@Injectable({ providedIn: 'root' })
export class CartStockService {
  private readonly products = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly own = inject(OwnBouquetService);
  private readonly shop = inject(ShopSettingsStore);
  private readonly soldOutIds = signal<Set<string>>(new Set());
  private readonly knownIds = signal<Set<string>>(new Set());
  /** Built bouquets that can't be made today, by their code, with the server's reason. */
  private readonly badDesigns = signal<Map<string, string>>(new Map());
  readonly checked = signal(false);

  /** Cart line ids whose product is sold out or no longer in the shop. */
  readonly unavailableLines = computed(() => {
    if (!this.checked()) return new Set<string>();
    const out = this.soldOutIds();
    const known = this.knownIds();
    const bad = this.badDesigns();
    return new Set(
      this.cart
        .cartItems()
        .filter((l) => (l.design ? bad.has(l.design) : out.has(l.productId) || !known.has(l.productId)))
        .map((l) => l.id),
    );
  });
  readonly hasUnavailable = computed(() => this.unavailableLines().size > 0);

  /** Why a built bouquet can't be made today ("Оваа боја моментално ја нема"), or null. */
  problem(design: string | null | undefined): string | null {
    return design ? (this.badDesigns().get(design) ?? null) : null;
  }

  refresh(): void {
    this.products.getAll().subscribe({
      next: (list) => {
        this.soldOutIds.set(new Set(list.filter((p) => p.soldOut).map((p) => p.id)));
        this.knownIds.set(new Set(list.map((p) => p.id)));
        this.checked.set(true);
      },
      error: () => {},
    });
    const codes = [...new Set(this.cart.cartItems().map((l) => l.design).filter((c): c is string => !!c))].slice(0, 20);
    if (!codes.length) return this.badDesigns.set(new Map());
    this.own.check(codes).then(
      (res) => {
        const bad = new Map<string, string>();
        for (const r of res) {
          if (r.price == null) bad.set(r.code, r.problem || 'Овој букет моментално не може да се направи.');
          // The server's price is the price: a colour or a size that got dearer shows here before the order, not after.
          // The words on the ribbon and the card cost what they cost for every gift (nothing while they are free).
          else
            for (const l of this.cart.cartItems()) {
              if (l.design !== r.code) continue;
              const fees = this.shop.personalFree() ? 0 : (l.lettering ? this.shop.personal().price : 0) + (l.cardMessage ? this.shop.cardPrice() : 0);
              if (l.unitPrice !== r.price + fees) this.cart.updateItem(l.id, { unitPrice: r.price + fees });
            }
        }
        this.badDesigns.set(bad);
      },
      () => {},
    );
  }

  removeUnavailable(): void {
    for (const id of this.unavailableLines()) this.cart.removeItem(id);
  }
}
