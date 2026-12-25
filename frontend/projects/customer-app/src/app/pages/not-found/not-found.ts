import { Component, RESPONSE_INIT, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EmText, TiedRibbon, burst } from '@dekora/ui';
import { GiftRow } from '../../components/gift-row/gift-row';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Not found (prototype NotFound.dc.html): a ribbon draws itself, then comes undone. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TranslatePipe, EmText, TiedRibbon, GiftRow],
  template: `
    <div class="nf">
      <!-- The ribbon that came undone: tap it and it ties itself again -->
      <button type="button" class="rib" (click)="tie($event)" [attr.aria-label]="'ui.nf.tie' | translate" [attr.aria-pressed]="tied()">
        @if (tied()) {
          <dk-tied-ribbon class="rib-t" [tied]="on()" />
        } @else {
          <svg class="hm-draw ribbon" viewBox="0 0 320 120" fill="none" aria-hidden="true">
            <path d="M4 96 C50 20 96 110 146 62 C166 42 176 24 190 44 C204 64 180 76 168 60 C156 44 196 20 226 48 C252 72 286 70 316 30" stroke="#8E1330" stroke-width="2.2" stroke-linecap="round" />
          </svg>
        }
      </button>
      <p class="code cu-a">404</p>
      <h1 class="title cu-a"><dk-em [text]="'ui.nf.title' | translate" /></h1>
      <p class="sub cu-a">{{ 'ui.nf.sub' | translate }}</p>
      <form class="find cu-a" role="search" (submit)="$event.preventDefault(); find(q.value)">
        <input #q type="search" enterkeyhint="search" [attr.aria-label]="'ui.nf.find' | translate" [placeholder]="'ui.nf.find' | translate" />
        <button type="submit" class="dk-btn" [attr.aria-label]="'ui.nf.browse' | translate"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.500" /><path d="M16 16l4.500 4.500" /></svg></button>
      </form>
      <div class="acts cu-a">
        <a class="dk-btn dk-btn--block dk-btn--lg" [routerLink]="['/', translation.currentLocale()]">{{ 'ui.nf.home' | translate }}</a>
        <a class="dk-btn dk-btn--outline dk-btn--block dk-btn--lg" [routerLink]="['/', translation.currentLocale(), 'shop']">{{ 'ui.nf.browse' | translate }}</a>
      </div>
      <app-gift-row />
    </div>
  `,
  styles: `
    .nf { max-width: 460px; margin: 0 auto; padding: 48px 22px 40px; text-align: center; }
    .ribbon { width: 100%; max-width: 320px; height: auto; }
    .rib { display: grid; place-items: center; width: 100%; min-height: 126px; padding: 0; border: 0; background: none; cursor: pointer; }
    .rib-t { width: 100%; max-width: 340px; transform: scale(1.35); }
    .find { display: flex; gap: 8px; margin-top: 24px; animation-delay: .85s; }
    .find input { flex: 1; min-width: 0; min-height: 54px; padding: 0 16px; border: 1px solid #cdbdb2; border-radius: 16px; background: #fffdf9; font: 400 17px var(--font-body); color: #2b1e21; }
    .find input:focus { outline: none; border-color: #8e1330; box-shadow: 0 0 0 3px rgba(142,19,48,.12); }
    .find .dk-btn { width: 56px; min-height: 54px; padding: 0; justify-content: center; }
    .code { margin: 8px 0 0; font-size: 14px; letter-spacing: .16em; color: #6E5F61; animation-delay: .6s; }
    .title { margin: 8px 0 0; font-family: var(--font-display); font-weight: 400; font-size: 38px; line-height: 1.08; animation-delay: .7s; }
    .sub { margin: 12px auto 0; font-size: 15px; line-height: 1.55; color: #6E5F61; max-width: 340px; animation-delay: .8s; }
    .acts { display: flex; flex-direction: column; gap: 8px; margin-top: 26px; animation-delay: .9s; }
  `,
})
export class NotFound {
  protected readonly translation = inject(TranslationService);
  private readonly router = inject(Router);
  protected readonly tied = signal(false);
  protected readonly on = signal(false);

  protected tie(e: Event): void {
    if (this.tied()) return;
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.tied.set(true);
    setTimeout(() => this.on.set(true), 30);
    setTimeout(() => burst('petal', b.left + b.width / 2, b.top + b.height / 2, { n: 12, speed: 190 }), 420);
  }
  protected find(q: string): void {
    this.router.navigate(['/', this.translation.currentLocale(), 'shop'], { queryParams: q.trim() ? { q: q.trim() } : {} });
  }

  constructor() {
    // A real 404 for search engines (otherwise Google treats it as an empty page that exists).
    const init = inject(RESPONSE_INIT, { optional: true });
    if (init) init.status = 404;
  }
}
