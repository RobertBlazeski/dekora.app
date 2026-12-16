import { Component, RESPONSE_INIT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmText } from '@dekora/ui';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Not found (prototype NotFound.dc.html): a ribbon draws itself, then comes undone. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TranslatePipe, EmText],
  template: `
    <div class="nf">
      <svg class="hm-draw ribbon" viewBox="0 0 320 120" fill="none" aria-hidden="true">
        <path d="M4 96 C50 20 96 110 146 62 C166 42 176 24 190 44 C204 64 180 76 168 60 C156 44 196 20 226 48 C252 72 286 70 316 30" stroke="#8E1330" stroke-width="2.2" stroke-linecap="round" />
      </svg>
      <p class="code cu-a">404</p>
      <h1 class="title cu-a"><dk-em [text]="'ui.nf.title' | translate" /></h1>
      <p class="sub cu-a">{{ 'ui.nf.sub' | translate }}</p>
      <div class="acts cu-a">
        <a class="dk-btn dk-btn--block dk-btn--lg" [routerLink]="['/', translation.currentLocale()]">{{ 'ui.nf.home' | translate }}</a>
        <a class="dk-btn dk-btn--outline dk-btn--block dk-btn--lg" [routerLink]="['/', translation.currentLocale(), 'shop']">{{ 'ui.nf.browse' | translate }}</a>
      </div>
    </div>
  `,
  styles: `
    .nf { max-width: 460px; margin: 0 auto; padding: 48px 22px 40px; text-align: center; }
    .ribbon { width: 100%; max-width: 320px; height: auto; }
    .code { margin: 8px 0 0; font-size: 12px; letter-spacing: .16em; color: #6E5F61; animation-delay: .6s; }
    .title { margin: 8px 0 0; font-family: var(--font-display); font-weight: 400; font-size: 38px; line-height: 1.08; animation-delay: .7s; }
    .sub { margin: 12px auto 0; font-size: 15px; line-height: 1.55; color: #6E5F61; max-width: 340px; animation-delay: .8s; }
    .acts { display: flex; flex-direction: column; gap: 8px; margin-top: 26px; animation-delay: .9s; }
  `,
})
export class NotFound {
  protected readonly translation = inject(TranslationService);

  constructor() {
    // A real 404 for search engines (otherwise Google treats it as an empty page that exists).
    const init = inject(RESPONSE_INIT, { optional: true });
    if (init) init.status = 404;
  }
}
