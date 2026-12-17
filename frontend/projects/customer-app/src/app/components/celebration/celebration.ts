import { Component, computed, inject } from '@angular/core';
import { Coin } from '@dekora/ui';
import { CoinGoalService } from '../../core/coin-goal.service';
import { TranslatePipe } from '../../i18n/translate.pipe';

const BURST = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  const r = 110 + (i % 3) * 30;
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r), d: (i % 5) * 40, s: 18 + (i % 3) * 6 };
});

/** Pops up when an added product reaches the 300 coins or free delivery (CoinGoalService). */
@Component({
  selector: 'app-celebration',
  imports: [Coin, TranslatePipe],
  template: `
    @if (g.celebration(); as c) {
      <div class="cel" role="status" aria-live="polite" (click)="g.dismiss()">
        <div class="cel-card">
          <div class="cel-burst" aria-hidden="true">
            @if (c.kind === 'coins') {
              @for (b of burst; track $index) {
                <span class="cel-b" [style.--x.px]="b.x" [style.--y.px]="b.y" [style.animation-delay.ms]="b.d"><dk-coin [size]="b.s" /></span>
              }
              <span class="cel-main"><dk-coin [size]="64" motion="spin" /></span>
            } @else {
              @for (b of burst; track $index) {
                <span class="cel-b cel-heart" [style.--x.px]="b.x" [style.--y.px]="b.y" [style.animation-delay.ms]="b.d"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" style="vertical-align:-0.12em"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.2 0 3.7 1.2 5.4 3.2 1.7-2 3.2-3.2 5.4-3.2 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg></span>
              }
              <span class="cel-main cel-truck">
                <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#8E1330" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></svg>
              </span>
            }
          </div>
          @if (c.kind === 'coins') {
            <p class="cel-t">{{ 'ui.cg.celCoinsT' | translate: { n: min() } }}</p>
            <p class="cel-s">{{ 'ui.cg.celCoinsS' | translate: { n: c.after, d: c.worth } }}</p>
          } @else {
            <p class="cel-t">{{ 'ui.cg.celDeliveryT' | translate }}</p>
            <p class="cel-s">{{ 'ui.cg.celDeliveryS' | translate: { n: over() } }}</p>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './celebration.scss',
})
export class Celebration {
  protected readonly g = inject(CoinGoalService);
  protected readonly burst = BURST;
  protected readonly min = this.g.min;
  protected readonly over = computed(() => (this.g.freeOver() ?? 0).toLocaleString('en-US').replace(/,/g, ' '));
}
