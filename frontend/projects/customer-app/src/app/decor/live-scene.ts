import { ChangeDetectionStrategy, Component, computed, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fill, texts } from '../core/texts';
import { TranslationService } from '../i18n/translation.service';
import { NavService } from '../shell/nav.service';
import { Icon } from '../ui/icon';
import { DecorScene } from './scene';
import { DecorStore } from './store';
import { Swatch } from './swatch';
import { DECOR } from './words';

/**
 * The visitor's decoration, small: other colours, another idea, and a touch opens the designer with
 * exactly this one (all of them show the same design from the store).
 * Height: set --h on it. Everything is drawn in the browser only, so it can wait in an @defer.
 */
@Component({
  selector: 'fr-live-scene',
  imports: [DecorScene, Swatch, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="st" [routerLink]="nav.link('decor-designer')" [attr.aria-label]="t().open"><fr-decor-scene [design]="s.design()" [locked]="false" [swipes]="false" [top]="22" [low]="18" /></a>
    <div class="row" role="group" [attr.aria-label]="t().colours">
      @for (p of five(); track p.k) {<button type="button" [class.on]="s.work().pal === p.k" [attr.aria-pressed]="s.work().pal === p.k" [attr.aria-label]="fill(w().recolour, { n: p.n[li()] })" (click)="s.recolour(p)"><fr-swatch [c]="p.c" /></button>}
    </div>
    <button type="button" class="b b--soft b--wide" (click)="roll()"><fr-i n="swap" [s]="21" />{{ t().dice }}</button>
  `,
  styles: `
    :host { display: grid; gap: 12px; }
    .st { position: relative; display: block; height: var(--h, clamp(400px, 108vw, 560px)); border: 1px solid var(--line); border-radius: 20px; overflow: hidden; background: #ede4d9; isolation: isolate; }
    fr-decor-scene { position: absolute; inset: 0; pointer-events: none; }
    .row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
    .row button { display: grid; place-items: center; min-height: 58px; padding: 6px; border: 1px solid var(--color-line-strong); border-radius: 14px; background: var(--card); cursor: pointer; transition: border-color .2s; fr-swatch { width: 44px; } &.on { border-color: var(--wine); box-shadow: inset 0 0 0 1px var(--wine); } }
  `,
})
export class LiveScene {
  protected readonly s = inject(DecorStore);
  protected readonly nav = inject(NavService);
  protected readonly fill = fill;
  protected readonly w = texts(DECOR);
  private readonly tr = inject(TranslationService);
  protected readonly li = computed(() => ({ mk: 0, en: 1, sq: 2 })[this.tr.currentLocale()] as 0 | 1 | 2);
  protected readonly scene = viewChild.required(DecorScene);
  protected readonly five = computed(() => {
    const l = this.s.palettes(), a = l.slice(0, 5), k = this.s.work().pal, now = l.find((p) => p.k === k);
    return now && !a.includes(now) ? [...a.slice(0, 4), now] : a;
  });
  protected roll(): void {
    this.scene().turn(1);
    this.s.dice();
  }
  protected readonly t = texts({
    mk: { open: 'Отворете ја декорацијата и сменете ја', colours: 'Бои на декорацијата', dice: 'Друг предлог' },
    en: { open: 'Open the decoration and change it', colours: 'Colours of the decoration', dice: 'Another idea' },
    sq: { open: 'Hapni dekorimin dhe ndryshojeni', colours: 'Ngjyrat e dekorimit', dice: 'Ide tjetër' },
  });
}
