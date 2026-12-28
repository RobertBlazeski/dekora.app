import { Component, output } from '@angular/core';
import { TranslatePipe } from '../../i18n/translate.pipe';

/** Shown when a page couldn't load (no connection, the shop restarting): never a "not found". */
@Component({
  selector: 'dk-try-again',
  imports: [TranslatePipe],
  template: `
    <section class="ta" role="alert">
      <h1 class="ta-t">{{ 'ui.retry.title' | translate }}</h1>
      <p class="ta-p">{{ 'ui.retry.text' | translate }}</p>
      <button type="button" class="dk-btn ta-b" (click)="again.emit()">{{ 'ui.retry.button' | translate }}</button>
    </section>
  `,
  styles: `
    .ta { max-width: 460px; margin: 0 auto; padding: 72px 24px 96px; text-align: center; }
    .ta-t { margin: 0 0 10px; font-family: var(--font-display); font-weight: 400; font-size: 30px; line-height: 1.15; }
    .ta-p { margin: 0 0 24px; font-size: 16px; line-height: 1.5; color: var(--color-ink-2); }
    .ta-b { min-height: 48px; padding: 0 28px; }
  `,
})
export class TryAgain {
  readonly again = output<void>();
}
