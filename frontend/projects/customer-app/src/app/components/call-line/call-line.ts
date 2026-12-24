import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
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
  template: `
    @if (phone(); as ph) {
      <a class="call" [href]="tel(ph)">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h3l1.5 4-2 1.5a10 10 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2" /></svg>
        <span>{{ 'ui.call.easier' | translate }} <b>{{ ph }}</b></span>
      </a>
    }
  `,
  styles: `
    .call {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 8px 14px;
      margin-top: 12px;
      border-radius: 14px;
      background: var(--color-blush, #f6e7e3);
      color: var(--color-ink, #2a1218);
      font-size: 15px;
      line-height: 1.35;
      text-decoration: none;
    }
    .call svg {
      flex: none;
      color: var(--dk-burgundy, #8e1330);
    }
    .call b {
      color: var(--dk-burgundy, #8e1330);
      white-space: nowrap;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
})
export class CallLine {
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
