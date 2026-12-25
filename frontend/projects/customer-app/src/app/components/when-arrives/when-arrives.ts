import { Component, computed, inject, signal } from '@angular/core';
import { isoDay, makesIt, orderBy } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../core/money';

/**
 * "Кога ќе стигне?" answered instead of explained: where to, and for which day. Counts with the
 * owner's delivery days and closed dates (shared/src/logic/dates.ts) and says plainly when a day is
 * too close to promise.
 */
@Component({
  selector: 'app-when-arrives',
  imports: [TranslatePipe, EmText],
  template: `
    <section class="wa" aria-labelledby="wa-t">
      <h2 class="wa-t" id="wa-t"><dk-em [text]="'ui.when.title' | translate" /></h2>
      <div class="wa-seg" role="radiogroup" [attr.aria-label]="'ui.co.where' | translate">
        <button type="button" role="radio" [class.on]="!tetovo()" [attr.aria-checked]="!tetovo()" (click)="tetovo.set(false)">{{ 'ui.when.city' | translate }}</button>
        <button type="button" role="radio" [class.on]="tetovo()" [attr.aria-checked]="tetovo()" (click)="tetovo.set(true)">{{ 'ui.co.tetovo' | translate }}</button>
      </div>
      @if (tetovo()) {
        <p class="wa-a">{{ 'ui.when.tetovo' | translate }}</p>
      } @else {
        <div class="wa-road" aria-hidden="true"><i></i><span class="wa-box"><svg viewBox="0 0 44 40"><rect x="4" y="14" width="36" height="24" rx="4" fill="#8E1330" /><rect x="1" y="9" width="42" height="9" rx="3" fill="#A51C3C" /><path d="M20 9h4v29h-4z" fill="#F4E3BC" /><path d="M22 9C16-1 6 1 9 6s13 3 13 3 10 2 13-3-7-7-13 3z" fill="#C9A36A" /></svg></span></div>
        <p class="wa-a"><small>{{ 'ui.when.today' | translate }}</small><b>{{ words().a }}–{{ words().b }}</b><span>{{ 'ui.when.fee' | translate: { fee: den(shop.deliveryFee()) } }}</span></p>
        <label class="wa-l" for="wa-d">{{ 'ui.when.need' | translate }}</label>
        <input id="wa-d" class="wa-in" type="date" [min]="min" [value]="day()" (input)="day.set(val($event))" />
        @if (verdict(); as v) {
          <p class="wa-v wa-v--{{ v.k }}" role="status">{{ 'ui.when.' + v.k | translate: { by: v.by } }}</p>
        }
      }
    </section>
  `,
  styles: `
    .wa { margin-top: 26px; padding: 20px 18px; border-radius: 24px; background: linear-gradient(170deg, #f8ede8, #f3e3de); }
    .wa-t { margin: 0; font: 400 25px/1.15 var(--font-display); }
    .wa-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 14px; padding: 4px; border-radius: 16px; background: #ead9d0; }
    .wa-seg button { min-height: 46px; border: 0; border-radius: 13px; background: none; color: #4e4042; font: 500 16px var(--font-body); cursor: pointer; transition: background .2s, color .2s; }
    .wa-seg .on { background: #fffdf9; color: #8e1330; font-weight: 600; box-shadow: 0 2px 6px rgba(43,30,33,.1); }
    .wa-road { position: relative; height: 40px; margin: 16px 6px 0; }
    .wa-road i { position: absolute; left: 0; right: 0; bottom: 5px; border-bottom: 3px dotted #cfa9a4; }
    .wa-box { position: absolute; inset: 0; animation: waGo 1.6s .2s cubic-bezier(.45,0,.2,1) both; }
    .wa-box svg { position: absolute; right: 0; bottom: 6px; width: 36px; }
    @keyframes waGo { from { transform: translateX(calc(-100% + 36px)); } }
    .wa-a { margin: 10px 0 0; display: grid; gap: 1px; font-size: 16px; line-height: 1.5; color: #2b1e21; }
    .wa-a small { font-size: 15px; color: #6e5f61; } .wa-a b { font: 500 26px/1.2 var(--font-display); color: #8e1330; } .wa-a span { font-size: 15px; color: #4e4042; }
    .wa-l { display: block; margin: 16px 0 6px; font-size: 16px; }
    .wa-in { width: 100%; box-sizing: border-box; min-height: 52px; padding: 0 14px; border: 1px solid #cdbdb2; border-radius: 14px; background: #fffdf9; font: 400 17px var(--font-body); color: #2b1e21; }
    .wa-in:focus { outline: none; border-color: #8e1330; box-shadow: 0 0 0 3px rgba(142,19,48,.12); }
    .wa-v { margin: 10px 0 0; padding: 12px 14px; border-radius: 14px; font-size: 16px; line-height: 1.45; animation: waV .35s cubic-bezier(.2,.8,.2,1); }
    @keyframes waV { from { opacity: 0; transform: translateY(6px); } }
    .wa-v--sure { background: #e4ebdc; color: #33491f; } .wa-v--likely { background: #fbf0d9; color: #634309; } .wa-v--ask { background: #fffdf9; color: #7a1029; }
    @media (prefers-reduced-motion: reduce) { .wa-box, .wa-v { animation: none; } }
  `,
})
export class WhenArrives {
  protected readonly shop = inject(ShopSettingsStore);
  private readonly translation = inject(TranslationService);
  protected readonly den = formatDen;
  protected readonly tetovo = signal(false);
  protected readonly day = signal('');
  protected readonly min = isoDay(new Date());
  protected readonly words = computed(() => {
    this.translation.currentLocale();
    return this.shop.arrivalWords();
  });
  protected readonly verdict = computed(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(this.day());
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]), now = new Date();
    if (this.day() < this.min) return null;
    const by = orderBy(d, now, this.shop.deliveryRules());
    return { k: makesIt(d, now, this.shop.deliveryRules()), by: by ? this.shop.dayMonth(by) : '' };
  });
  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
}
