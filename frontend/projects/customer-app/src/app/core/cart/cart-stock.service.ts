import { Injectable, computed, inject, signal } from '@angular/core';
import { ProductsApi } from '../api/products.api';
import { CartService } from './cart.service';

/**
 * Re-checks the bag against current stock (a gift can sell out after it was added). Bag and
 * Checkout flag sold-out lines and Checkout refuses to place the order until they're removed,
 * instead of the customer only finding out from the server at the very last step.
 */
@Injectable({ providedIn: 'root' })
export class CartStockService {
  private readonly products = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly soldOutIds = signal<Set<string>>(new Set());
  private readonly knownIds = signal<Set<string>>(new Set());
  readonly checked = signal(false);

  /** Cart line ids whose product is sold out or no longer in the shop. */
  readonly unavailableLines = computed(() => {
    if (!this.checked()) return new Set<string>();
    const out = this.soldOutIds();
    const known = this.knownIds();
    return new Set(this.cart.cartItems().filter((l) => out.has(l.productId) || !known.has(l.productId)).map((l) => l.id));
  });
  readonly hasUnavailable = computed(() => this.unavailableLines().size > 0);

  refresh(): void {
    this.products.getAll().subscribe({
      next: (list) => {
        this.soldOutIds.set(new Set(list.filter((p) => p.soldOut).map((p) => p.id)));
        this.knownIds.set(new Set(list.map((p) => p.id)));
        this.checked.set(true);
      },
      error: () => {},
    });
  }

  removeUnavailable(): void {
    for (const id of this.unavailableLines()) this.cart.removeItem(id);
  }
}
