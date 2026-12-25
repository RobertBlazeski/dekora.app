import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from './auth/auth.service';
import { CartService } from './cart/cart.service';
import { FlyToCartService } from './cart/fly-to-cart.service';
import { ShopSettingsStore } from './shop-settings.store';

export type Celebration = { kind: 'coins'; after: number; worth: number } | { kind: 'delivery' };

/**
 * The "order a little more" maths, shared by the bag, the added-to-bag sheet and checkout:
 * coins this bag earns, where that leaves the customer against the spend minimum (300), and how
 * far it is to free delivery. Also fires a celebration the moment an added product crosses either.
 */
@Injectable({ providedIn: 'root' })
export class CoinGoalService {
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly shop = inject(ShopSettingsStore);
  private readonly fly = inject(FlyToCartService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly loggedIn = this.auth.isLoggedIn;
  /** Coins per ден spent (0.1 = 1 coin per 10 ден). */
  readonly rate = computed(() => (this.shop.settings()?.coinsPer100Den ?? 10) / 100);
  readonly min = computed(() => this.shop.coinRules().min);
  readonly coinValue = computed(() => this.shop.coinRules().value);
  readonly balance = computed(() => this.auth.currentUser()?.points ?? 0);
  readonly subtotal = this.cart.subtotal;
  /** Coins this bag earns (arrive after delivery). */
  readonly earn = computed(() => this.coinsFor(this.subtotal()));
  /** Balance once this order is delivered. */
  readonly after = computed(() => this.balance() + (this.loggedIn() ? this.earn() : 0));
  readonly missingCoins = computed(() => Math.max(0, this.min() - this.after()));
  /** How many more ден in the bag reach the spend minimum. */
  readonly missingDen = computed(() => {
    const r = this.rate();
    return r > 0 ? Math.ceil(this.missingCoins() / r) : 0;
  });
  readonly freeOver = this.shop.freeDeliveryOver;
  readonly missingForDelivery = computed(() => {
    const over = this.freeOver();
    return over === null ? null : Math.max(0, over - this.subtotal());
  });

  readonly celebration = signal<Celebration | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  coinsFor(den: number): number {
    return Math.round(den * this.rate());
  }

  /** What adding `price` to the bag would unlock (for the "Add something small" badges). */
  unlocks(price: number): 'delivery' | 'coins' | null {
    const over = this.freeOver();
    if (over !== null && this.subtotal() < over && this.subtotal() + price >= over) return 'delivery';
    if (this.loggedIn() && this.after() < this.min() && this.after() + this.coinsFor(price) >= this.min()) return 'coins';
    return null;
  }

  constructor() {
    if (!this.isBrowser) return;
    let prevSubtotal: number | null = null;
    let prevAfter = 0;
    effect(() => {
      const subtotal = this.subtotal();
      const after = this.after();
      const min = this.min();
      const over = this.freeOver();
      // First reading (bag restored from storage) never celebrates; only a growing bag does.
      if (prevSubtotal !== null && subtotal > prevSubtotal) {
        if (this.loggedIn() && prevAfter < min && after >= min) {
          this.fire({ kind: 'coins', after, worth: Math.round(after * this.coinValue()) });
        } else if (over !== null && prevSubtotal < over && subtotal >= over) {
          this.fire({ kind: 'delivery' });
        }
      }
      prevSubtotal = subtotal;
      prevAfter = after;
    });
  }

  /** One thing at a time: while the gift is being wrapped this waits, then it's said quietly at the top. */
  private fire(c: Celebration): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.fly.wrapping()) return this.fire(c);
      this.celebration.set(c);
      this.timer = setTimeout(() => this.celebration.set(null), 5000);
    }, 500);
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.celebration.set(null);
  }
}
