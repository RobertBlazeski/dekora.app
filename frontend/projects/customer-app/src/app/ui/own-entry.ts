import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmText } from '@dekora/ui';
import { OwnBouquetService } from '../core/own-bouquet.service';
import { texts } from '../core/texts';
import { TranslationService } from '../i18n/translation.service';

/**
 * The way into „Составете свој букет“: three bouquets drawn by the builder itself, so people see
 * what they will make before they tap. Shows only while the owner has the builder switched on.
 * The bouquets page (top) and the homepage use it; the menu has its own small tile.
 */
@Component({
  selector: 'fr-own-entry',
  imports: [RouterLink, EmText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (own.available()) {
      <a class="oe" [class.oe--wide]="wide()" [routerLink]="['/', locale(), 'bouquets']" [queryParams]="{ own: 1 }" [queryParamsHandling]="here() ? 'merge' : ''" [state]="{ sv: 1 }">
        <span class="oe-art" aria-hidden="true">
          <img class="l" src="bouquets/own/promo-pink.webp" alt="" width="384" height="400" loading="lazy" decoding="async" />
          <img class="r" src="bouquets/own/promo-redwhite.webp" alt="" width="381" height="400" loading="lazy" decoding="async" />
          <img class="c" src="bouquets/own/promo-heart.webp" alt="" width="356" height="400" decoding="async" />
        </span>
        <span class="oe-tx">
          <span class="oe-new">{{ t().new }}</span>
          <b class="oe-h"><dk-em [text]="t().title" /></b>
          <span class="oe-sub">{{ t().sub }}</span>
          <span class="oe-go">{{ t().go }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
        </span>
      </a>
    }
  `,
  styles: `
    :host { display: block; }
    .oe {
      position: relative; display: grid; grid-template-columns: 132px minmax(0, 1fr); align-items: center; gap: 6px;
      padding: 14px 16px 16px 8px; border-radius: 24px; overflow: hidden; text-decoration: none; color: var(--color-ink);
      background: radial-gradient(120% 140% at 0% 50%, #fbe3e3 0%, #f8ece8 55%, #fbf5f1 100%);
      box-shadow: inset 0 0 0 1px rgba(142, 19, 48, .09), 0 10px 28px -18px rgba(142, 19, 48, .45);
      transition: transform .25s cubic-bezier(.2, .8, .2, 1), box-shadow .25s;
      -webkit-tap-highlight-color: transparent;
    }
    .oe:active { transform: scale(.985); }
    .oe-art { position: relative; height: 136px; }
    .oe-art img { position: absolute; height: auto; filter: drop-shadow(0 8px 10px rgba(60, 20, 30, .18)); transition: transform .45s cubic-bezier(.2, .8, .2, 1); }
    .oe-art .l { width: 74px; left: 2px; top: 30px; transform: rotate(-11deg); }
    .oe-art .r { width: 74px; right: 0; top: 34px; transform: rotate(10deg); }
    .oe-art .c { width: 92px; left: 50%; top: 8px; margin-left: -46px; }
    .oe-tx { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
    .oe-new {
      font-size: 11.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--color-burgundy);
      background: #fffdf9; border-radius: 10px; padding: 3px 8px; box-shadow: inset 0 0 0 1px rgba(142, 19, 48, .18);
    }
    .oe-h { display: block; margin-top: 7px; font: 400 clamp(21px, 5.8vw, 25px)/1.12 var(--font-display); }
    .oe-sub { margin-top: 5px; font-size: 14px; line-height: 1.35; color: var(--color-muted); text-wrap: pretty; }
    .oe-go {
      margin-top: 11px; display: inline-flex; align-items: center; gap: 7px; min-height: 42px; padding: 0 16px 0 18px;
      border-radius: 21px; background: var(--color-burgundy); color: #fffdf9; font-size: 15px; font-weight: 600;
    }
    .oe-go svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; transition: transform .25s; }
    @media (hover: hover) {
      .oe:hover { box-shadow: inset 0 0 0 1px rgba(142, 19, 48, .14), 0 16px 34px -18px rgba(142, 19, 48, .55); }
      .oe:hover .l { transform: rotate(-15deg) translate(-4px, 2px); }
      .oe:hover .r { transform: rotate(14deg) translate(4px, 2px); }
      .oe:hover .c { transform: translateY(-4px) scale(1.03); }
      .oe:hover .oe-go svg { transform: translateX(3px); }
    }
    .oe:focus-visible { outline: 2.5px solid var(--color-burgundy); outline-offset: 3px; }
    @media (min-width: 640px) {
      .oe { grid-template-columns: 210px minmax(0, 1fr); padding: 18px 26px 18px 14px; gap: 14px; }
      .oe-art { height: 190px; }
      .oe-art .l, .oe-art .r { width: 104px; }
      .oe-art .l { top: 42px; } .oe-art .r { top: 46px; }
      .oe-art .c { width: 130px; margin-left: -65px; top: 10px; }
      .oe-h { font-size: 31px; }
      .oe-sub { font-size: 15px; max-width: 30em; }
    }
    .oe--wide { max-width: 760px; margin: 0 auto; }
    @media (prefers-reduced-motion: reduce) { .oe, .oe-art img, .oe-go svg { transition: none; } .oe:hover .l, .oe:hover .r, .oe:hover .c { transform: none; } }
  `,
})
export class OwnEntry {
  /** On the bouquets page itself: keeps its filters in the address. */
  readonly here = input(false);
  /** Centred, at most 760px (the homepage). */
  readonly wide = input(false);

  protected readonly own = inject(OwnBouquetService);
  protected readonly locale = inject(TranslationService).currentLocale;
  protected readonly t = texts({
    mk: { new: 'Ново', title: 'Составете *свој* букет', sub: 'Од 7 до 101 роза, круг или срце. Го гледате пред да го нарачате.', go: 'Почнете' },
    en: { new: 'New', title: 'Make *your own* bouquet', sub: 'From 7 to 101 roses, round or a heart. See it before you order.', go: 'Start' },
    sq: { new: 'E re', title: 'Krijoni buqetën *tuaj*', sub: 'Nga 7 deri në 101 trëndafila, rreth apo zemër. E shihni para se ta porosisni.', go: 'Filloni' },
  });

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) void this.own.load();
  }
}
