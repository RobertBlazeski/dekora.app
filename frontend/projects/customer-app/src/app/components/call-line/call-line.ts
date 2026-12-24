import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, input, signal } from '@angular/core';
import { shareReplay } from 'rxjs';
import { ContactInfoApi } from '../../core/api/faq.api';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { ContactInfo } from '@dekora/shared';

let contact$: ReturnType<ContactInfoApi['get']> | null = null;

/**
 * "Полесно ви е по телефон? 078 296 443": for whoever would rather order by phone.
 * The number comes from Settings › Contact (the first one), so the owner can change it.
 */
@Component({
  selector: 'app-call-line',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.row]': "variant() === 'row'" },
  template: `
    @if (phone(); as ph) {
      <div class="call">
        <span class="txt">{{ 'ui.call.easier' | translate }}</span>
        <!-- A real button-looking link: the whole pill dials. -->
        <a class="btn" [href]="tel(ph)" [attr.aria-label]="('ui.call.btn' | translate) + ' ' + ph">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h3l1.5 4-2 1.5a10 10 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2" /></svg>
          {{ ph }}
        </a>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .call {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-top: 12px;
      padding: 10px 10px 10px 16px;
      border-radius: 16px;
      background: var(--color-blush, #f6e7e3);
    }
    :host(.row) .call {
      margin: 0;
      padding: 12px 0;
      border-top: 1px solid #f1e7e0;
      border-radius: 0;
      background: none;
    }
    .txt {
      font-size: 15px;
      line-height: 1.3;
      color: var(--color-ink, #2b1e21);
    }
    .btn {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 16px;
      border-radius: 999px;
      background: #8e1330;
      color: #fff;
      font-size: 15px;
      font-weight: 600;
      white-space: nowrap;
      text-decoration: none;
      -webkit-tap-highlight-color: rgba(142, 19, 48, 0.2);
    }
    .btn:active {
      transform: scale(0.97);
    }
  `,
})
export class CallLine {
  /** 'row': the last line of the delivery card; default: its own soft box (the bag). */
  readonly variant = input<'box' | 'row'>('box');
  protected readonly phone = signal<string | null>(null);

  constructor() {
    const api = inject(ContactInfoApi);
    // Kept for the visit in the browser only (the server would keep an old number).
    const src = isPlatformBrowser(inject(PLATFORM_ID)) ? (contact$ ??= api.get().pipe(shareReplay(1))) : api.get();
    src.subscribe({ next: (c: ContactInfo) => this.phone.set(c.phoneNumbers?.[0] ?? null), error: () => (contact$ = null) });
  }

  protected tel(p: string): string {
    const d = p.replace(/\D/g, '');
    return 'tel:+' + (d.startsWith('389') ? d : '389' + d.replace(/^0/, ''));
  }
}
