import { Component, computed, inject } from '@angular/core';
import { Coin } from '@dekora/ui';
import { CoinGoalService } from '../../core/coin-goal.service';
import { TranslatePipe } from '../../i18n/translate.pipe';

/** An added product reached free delivery or enough coins: a quiet line at the top, never over the gift being wrapped. */
@Component({
  selector: 'app-celebration',
  imports: [Coin, TranslatePipe],
  template: `
    <div role="status" aria-live="polite">
      @if (g.celebration(); as c) {
        <button type="button" class="cel" (click)="g.dismiss()">
          <span class="ic" aria-hidden="true">
            @if (c.kind === 'coins') {<dk-coin [size]="38" />}
            @else {<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></svg>}
          </span>
          <span class="tx">
            @if (c.kind === 'coins') {<b>{{ 'ui.cg.celCoinsT' | translate: { n: min() } }}</b>{{ 'ui.cg.celCoinsS' | translate: { n: c.after, d: c.worth } }}}
            @else {<b>{{ 'ui.cg.celDeliveryT' | translate }}</b>{{ 'ui.cg.celDeliveryS' | translate: { n: over() } }}}
          </span>
        </button>
      }
    </div>
  `,
  styleUrl: './celebration.scss',
})
export class Celebration {
  protected readonly g = inject(CoinGoalService);
  protected readonly min = this.g.min;
  protected readonly over = computed(() => (this.g.freeOver() ?? 0).toLocaleString('en-US').replace(/,/g, '.'));
}
