import { MarketingTagsService } from '../../core/marketing-tags.service';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Coin, EmText } from '@dekora/ui';
import { AuthService } from '../../core/auth/auth.service';
import { LastOrderService } from '../../core/cart/last-order.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../home/home';

/** Order confirmed (prototype Success.dc.html): the gift box wraps itself, coins fall in. */
@Component({
  selector: 'app-order-confirmed',
  imports: [RouterLink, TranslatePipe, Coin, EmText],
  templateUrl: './order-confirmed.html',
  styleUrl: './order-confirmed.scss',
})
export class OrderConfirmed {
  private readonly last = inject(LastOrderService);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  protected readonly placed = this.last.placed;
  protected readonly order = computed(() => this.placed()?.order ?? null);
  // Purchase event for Google Analytics / Meta ads (only sent when the owner has them set up).
  private readonly purchaseSent = (() => {
    const o = this.placed()?.order;
    if (o) inject(MarketingTagsService).purchase(o.total, o.orderNumber, o.items.map((i) => ({ id: i.productId, name: i.productNameSnapshot, price: i.unitPrice, quantity: i.quantity })));
    return true;
  })();
  protected readonly coins = [
    { x: '-30px', d: '2.00s' },
    { x: '50px', d: '2.15s' },
    { x: '10px', d: '2.30s' },
    { x: '80px', d: '2.45s' },
    { x: '-10px', d: '2.60s' },
  ];

  /** Copy variant per delivery method (docs/05 › 6). */
  protected readonly bodyKey = computed(() => {
    const o = this.order();
    if (!o) return '';
    if (o.isTetovo) return 'ui.ok.bodyTetovo';
    if (o.deliveryMethod === 'ElsOfficePickup') return 'ui.ok.bodyOffice';
    if (o.deliveryMethod === 'ElsPreferredDate') return 'ui.ok.bodyDate';
    return 'ui.ok.bodyAsap';
  });
  protected readonly dateText = computed(() => {
    const d = this.order()?.preferredDate;
    if (!d) return '';
    const l = this.translation.currentLocale();
    return new Date(d + 'T12:00:00').toLocaleDateString(l === 'mk' ? 'mk-MK' : l === 'sq' ? 'sq-AL' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  });

  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected trackQuery(): Record<string, string> {
    const o = this.order();
    return o ? { number: o.orderNumber } : {};
  }
}
