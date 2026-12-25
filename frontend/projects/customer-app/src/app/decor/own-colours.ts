import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { texts } from '../core/texts';
import { Icon } from '../ui/icon';
import * as E from './engine';
import { Swatch } from './swatch';

const ALL = E.COLS as [string, string][];
/** The ones asked for most; the rest open on a tap. */
const FIRST = ['Бела', 'Крем', 'Злато', 'Сребро', 'Црна', 'Бледо розова', 'Пудра', 'Розова', 'Фуксија', 'Црвена', 'Бордо', 'Праска', 'Жолта', 'Портокалова', 'Бебе сина', 'Небесна', 'Кралска сина', 'Морнарска', 'Тиркиз', 'Мента', 'Жалфија', 'Шумска', 'Лаванда', 'Виолетова'];

/** Any two, three or four balloon colours, for a party no ready palette has. */
@Component({
  selector: 'fr-own-colours',
  imports: [Icon, Swatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="now">@if (cols().length) {<fr-swatch [c]="cols()" />}<p>{{ cols().length < 2 ? t().pick : t().got }}</p></div>
    <div class="g">
      @for (c of shown(); track c[1]) {
        @let on = cols().includes(c[1]);
        <button type="button" [class.on]="on" [style.--c]="c[1]" [attr.aria-pressed]="on" [attr.aria-label]="c[0]" [disabled]="!on && cols().length >= 4" (click)="tap(c[1])">@if (on) {<fr-i n="check" [s]="20" [w]="3" [style.color]="dark(c[1]) ? '#fff' : '#2b1e21'" />}</button>
      }
    </div>
    @if (!all()) {<button type="button" class="lnk" (click)="all.set(true)">{{ t().more }}</button>}
  `,
  styles: `
    :host { display: block; }
    .now { display: flex; align-items: center; gap: 12px; min-height: 52px; margin-bottom: 10px; fr-swatch { flex: none; width: 50px; } p { margin: 0; font-size: 16px; line-height: 1.35; color: var(--ink2); } }
    .g { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 9px 6px; justify-items: center; }
    .g button { display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border: 1px solid rgba(43, 30, 33, .16); border-radius: 50%; background: radial-gradient(circle at 34% 28%, #ffffffb8, #fff0 34%), var(--c); cursor: pointer; &.on { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--wine); } &:disabled { opacity: .35; cursor: default; } }
  `,
})
export class OwnColours {
  readonly cols = input.required<string[]>();
  readonly picked = output<string[]>();
  protected readonly all = signal(false);
  protected readonly shown = computed(() => (this.all() ? ALL : ALL.filter((c) => FIRST.includes(c[0]) || this.cols().includes(c[1])).sort((a, b) => FIRST.indexOf(a[0]) - FIRST.indexOf(b[0]))));
  protected readonly t = texts({
    mk: { pick: 'Изберете две, три или четири бои.', got: 'Вашите бои. Првата ја има најмногу.', more: 'Прикажи ги сите бои' },
    en: { pick: 'Choose two, three or four colours.', got: 'Your colours. The first one is used most.', more: 'Show every colour' },
    sq: { pick: 'Zgjidhni dy, tri ose katër ngjyra.', got: 'Ngjyrat tuaja. E para përdoret më shumë.', more: 'Shfaq të gjitha ngjyrat' },
  });
  protected dark(c: string): boolean {
    return E.lum(c) < 0.5;
  }
  protected tap(c: string): void {
    const l = this.cols();
    this.picked.emit(l.includes(c) ? l.filter((x) => x !== c) : [...l, c].slice(0, 4));
  }
}
