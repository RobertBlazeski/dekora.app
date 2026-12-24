import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CoinProgress } from '../../components/coin-progress/coin-progress';
import { CallLine } from '../../components/call-line/call-line';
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
  imports: [TranslatePipe, RouterLink, EmText, QtyStepper, FreeDelivery, CoinProgress, CallLine, GiftAddons],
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
  /** Whether the summary's checkout button is on screen (then the phone bar steps aside). */
  protected readonly goVisible = signal(false);
  private readonly goBtn = viewChild<ElementRef<HTMLElement>>('go');

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    if (isBrowser && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(([e]) => this.goVisible.set(e.isIntersecting));
      effect(() => {
        io.disconnect();
        const el = this.goBtn()?.nativeElement;
        if (el) io.observe(el);
      });
      const root = document.documentElement;
      root.classList.add('has-bar');
      inject(DestroyRef).onDestroy(() => {
        clearTimeout(this.undoTimer);
        io.disconnect();
        root.classList.remove('has-bar');
      });
    }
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
      ...(item.asPhoto ?? []).map((g) => `${colourName(this.translation.currentLocale(), { name: g })}: ${this.translation.translate('ui.pd.asPhoto')}`),
      ...item.selectedExtras.filter((x) => !named.has(x)),
      ...item.extraCustomTexts,
      item.cardMessage ? this.translation.translate('ui.pd.cardShort') : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  /** The line just removed: "Отстрането · Врати" for 6 seconds. */
  protected readonly undo = signal<{ item: CartItem; index: number } | null>(null);
  private undoTimer: ReturnType<typeof setTimeout> | undefined;

  protected restore(): void {
    const u = this.undo();
    if (!u) return;
    this.cart.restoreItem(u.item, u.index);
    this.closeUndo();
  }

  protected closeUndo(): void {
    clearTimeout(this.undoTimer);
    this.undo.set(null);
  }

  protected remove(item: CartItem): void {
    const index = this.cart.cartItems().findIndex((i) => i.id === item.id);
    this.leaving.update((s) => new Set(s).add(item.id));
    clearTimeout(this.undoTimer);
    this.undo.set({ item, index });
    this.undoTimer = setTimeout(() => this.undo.set(null), 6000);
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
