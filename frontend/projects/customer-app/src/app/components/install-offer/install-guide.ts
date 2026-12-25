import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { InstallService } from '../../core/install.service';
import { TranslatePipe } from '../../i18n/translate.pipe';

/** On an iPhone the shop can only be added by hand: the three taps, with the Share icon drawn as it looks in Safari. */
@Component({
  selector: 'app-install-guide',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (app.guide()) {
      <div class="scrim" (click)="app.guide.set(false)" aria-hidden="true"></div>
      <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="'ui.app.guideT' | translate" (keydown.escape)="app.guide.set(false)">
        <img class="ic" src="icon-192.png" alt="" width="56" height="56" />
        <h2>{{ 'ui.app.guideT' | translate }}</h2>
        <ol>
          <li>
            <span class="n">1</span>
            <span>{{ 'ui.app.s1' | translate }}</span>
            <svg class="share" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4" /><path d="M7 11H5v10h14V11h-2" /></svg>
          </li>
          <li><span class="n">2</span><span>{{ 'ui.app.s2' | translate }}</span><svg class="share" viewBox="0 0 24 24" fill="none" stroke="#2b1e21" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg></li>
          <li><span class="n">3</span><span>{{ 'ui.app.s3' | translate }}</span></li>
        </ol>
        <button type="button" class="ok" (click)="app.guide.set(false)">{{ 'ui.app.ok' | translate }}</button>
      </div>
    }
  `,
  styles: `
    .scrim { position: fixed; inset: 0; z-index: 400; background: rgba(43, 30, 33, 0.45); }
    .sheet {
      position: fixed; left: 0; right: 0; bottom: 0; z-index: 401;
      max-width: 520px; margin: 0 auto; padding: 24px 22px calc(22px + env(safe-area-inset-bottom));
      border-radius: 24px 24px 0 0; background: #fffdf9; text-align: center;
      animation: up 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes up { from { transform: translateY(100%); } }
    @media (prefers-reduced-motion: reduce) { .sheet { animation: none; } }
    .ic { width: 56px; height: 56px; border-radius: 15px; box-shadow: 0 2px 8px rgba(43, 30, 33, 0.15); }
    h2 { margin: 12px 0 16px; font: 500 22px/1.25 var(--font-display, serif); color: var(--color-ink, #2b1e21); }
    ol { display: grid; gap: 10px; margin: 0 0 18px; padding: 0; list-style: none; text-align: left; }
    li { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px; background: #f7f1ea; font-size: 16px; line-height: 1.35; color: var(--color-ink, #2b1e21); }
    li > span:nth-child(2) { flex: 1; }
    .n { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: #8e1330; color: #fff; font-weight: 700; font-size: 14px; }
    .share { flex: none; width: 26px; height: 26px; }
    .ok { width: 100%; min-height: 50px; border: 0; border-radius: 999px; background: #8e1330; color: #fff; font: 600 16px/1 var(--font-body, inherit); cursor: pointer; }
  `,
})
export class InstallGuide {
  protected readonly app = inject(InstallService);
}
