import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Coin } from '@dekora/ui';
import { CoinGoalService } from '../../core/coin-goal.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/**
 * Coins meter for the bag and the added-to-bag sheet: gold = coins you have, striped burgundy =
 * what this bag adds (grows as products are added), the notch = the 300 you need to spend them,
 * and a line saying exactly how much is missing.
 */
@Component({
  selector: 'app-coin-progress',
  imports: [Coin, RouterLink, TranslatePipe],
  template: `
    @if (g.loggedIn()) {
      <div class="cp" [class.cp--done]="g.after() >= g.min()">
        <div class="cp-top">
          @for (k of [g.earn()]; track k) {
            <span class="cp-coin cg-hop"><dk-coin [size]="24" /></span>
          }
          <span class="cp-now">
            @for (k of [g.after()]; track k) {
              <b class="cg-tick">{{ fmt(g.after()) }}</b>
            }
            {{ 'ui.cg.afterDelivery' | translate }}
          </span>
          <span class="cp-goal">/ {{ g.min() }}</span>
        </div>
        <div class="cp-bar" aria-hidden="true">
          <span class="cp-have" [style.width.%]="havePct()"></span>
          <span class="cp-earn" [style.left.%]="havePct()" [style.width.%]="earnPct()"></span>
          <span class="cp-mark" [style.left.%]="markPct()"></span>
        </div>
        <p class="cp-line">
          @if (g.balance() >= g.min()) {
            {{ 'ui.cg.canUse' | translate: { n: fmt(g.balance()), d: fmt(g.balance() * g.coinValue()) } }}
          } @else if (g.missingCoins() > 0) {
            {{ 'ui.cg.missing' | translate: { coins: fmt(g.missingCoins()), den: fmt(g.missingDen()), min: g.min(), worth: fmt(g.min() * g.coinValue()) } }}
          } @else {
            <span class="cp-yay">✦</span> {{ 'ui.cg.reached' | translate: { min: g.min(), worth: fmt(g.after() * g.coinValue()) } }}
          }
        </p>
        @if (g.earn() > 0 && !compact()) {
          <p class="cp-sub">{{ 'ui.cg.thisOrder' | translate: { n: fmt(g.earn()) } }}</p>
        }
      </div>
    } @else if (g.earn() > 0) {
      <a class="cp cp--guest" [routerLink]="['/', translation.currentLocale(), 'signup']">
        <span class="cp-coin"><dk-coin [size]="26" /></span>
        <span class="cp-guest-t">
          <b>{{ 'ui.cg.guestTitle' | translate: { n: fmt(g.earn() + shop.coinRules().signup) } }}</b>
          <small>{{ 'ui.cg.guestSub' | translate: { welcome: shop.coinRules().signup, n: fmt(g.earn()) } }}</small>
        </span>
        <span class="cp-arrow" aria-hidden="true">›</span>
      </a>
    }
  `,
  styleUrl: './coin-progress.scss',
})
export class CoinProgress {
  protected readonly g = inject(CoinGoalService);
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly translation = inject(TranslationService);
  /** Hides the "this order adds N" line (used in the small bag sheet). */
  readonly compact = input(false);

  private readonly scale = computed(() => Math.max(this.g.min(), this.g.after()) || 1);
  protected readonly havePct = computed(() => Math.min(100, (this.g.balance() / this.scale()) * 100));
  protected readonly earnPct = computed(() => Math.min(100 - this.havePct(), (this.g.earn() / this.scale()) * 100));
  protected readonly markPct = computed(() => Math.min(100, (this.g.min() / this.scale()) * 100));

  protected fmt(n: number): string {
    return Math.round(n).toLocaleString('en-US').replace(/,/g, '.');
  }
}
