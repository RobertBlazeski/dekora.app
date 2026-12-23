import { Component, computed, inject, signal } from '@angular/core';
import { CoinProgress } from '../../components/coin-progress/coin-progress';
import { CoinGoalService } from '../../core/coin-goal.service';
import { GiftAddons } from '../../components/gift-addons/gift-addons';
import { RouterLink } from '@angular/router';
import { colourName, resolveAssetUrl } from '@dekora/shared';
import { EmText, FreeDelivery, QtyStepper } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
import { AuthService } from '../../core/auth/auth.service';
import { CartItem } from '../../core/cart/cart.model';
import { CartService } from '../../core/cart/cart.service';
import { CartStockService } from '../../core/cart/cart-stock.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../home/home';

/** Bag (prototype Cart.dc.html). */
@Component({
  selector: 'app-cart',
  imports: [TranslatePipe, RouterLink, EmText, QtyStepper, FreeDelivery, CoinProgress, GiftAddons],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class Cart {
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly coinRate = signal(0.1);
  protected readonly coins = computed(() => Math.round(this.cart.subtotal() * this.coinRate()));
  /** Line ids being removed — they fade before leaving. */
  protected readonly leaving = signal<Set<string>>(new Set());

  protected readonly stock = inject(CartStockService);
  protected readonly g = inject(CoinGoalService);
  constructor() {
    this.stock.refresh();
    inject(BusinessRulesApi).get().subscribe({ next: (r) => this.coinRate.set(r.pointsEarnRate), error: () => {} });
  }

  protected link(...p: (string | number)[]): (string | number)[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected img(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url, 320);
  }
  protected den(n: number): string {
    return formatDen(n);
  }

  /** "Medium · Burgundy ribbon · Pearl paper · Chocolates". */
  protected options(item: CartItem): string {
    const named = new Set(item.extraCustomTexts.map((t) => t.split(':')[0].trim()));
    return [
      item.selectedSize,
      ...item.selectedColors.map((c) => `${colourName(this.translation.currentLocale(), { name: c.groupName })}: ${colourName(this.translation.currentLocale(), { name: c.colorName })}`),
      ...item.selectedExtras.filter((x) => !named.has(x)),
      ...item.extraCustomTexts,
      item.cardMessage ? this.translation.translate('ui.pd.cardShort') : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  protected remove(item: CartItem): void {
    this.leaving.update((s) => new Set(s).add(item.id));
    setTimeout(() => {
      this.cart.removeItem(item.id);
      this.leaving.update((s) => {
        const n = new Set(s);
        n.delete(item.id);
        return n;
      });
    }, 260);
  }

  protected setQty(item: CartItem, q: number): void {
    if (q < 1) this.remove(item);
    else this.cart.updateQuantity(item.id, q);
  }
}
