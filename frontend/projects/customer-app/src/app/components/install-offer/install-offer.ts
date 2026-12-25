import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { InstallService } from '../../core/install.service';
import { TranslatePipe } from '../../i18n/translate.pipe';

/** "Dekora on your phone": a small, quiet card (after an order, and on the home page from the second visit). */
@Component({
  selector: 'app-install-offer',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (app.offer(where())) {
      <div class="card" role="region" [attr.aria-label]="'ui.app.title' | translate">
        <img class="ic" src="icon-192.png" alt="" width="52" height="52" />
        <div class="txt">
          <b>{{ 'ui.app.title' | translate }}</b>
          <span>{{ (where() === 'order' ? 'ui.app.afterOrder' : 'ui.app.text') | translate }}</span>
        </div>
        <div class="acts">
          <button type="button" class="yes" (click)="app.install()">{{ 'ui.app.add' | translate }}</button>
          <button type="button" class="no" (click)="app.no()">{{ 'ui.app.no' | translate }}</button>
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .card {
      display: grid;
      grid-template-columns: 52px 1fr;
      gap: 12px 14px;
      align-items: center;
      padding: 16px;
      border: 1px solid #efe3da;
      border-radius: 20px;
      background: #fffdf9;
      box-shadow: 0 6px 18px rgba(43, 30, 33, 0.06);
    }
    .ic { width: 52px; height: 52px; border-radius: 14px; box-shadow: 0 2px 6px rgba(43, 30, 33, 0.12); }
    .txt { display: grid; gap: 3px; font-size: 15px; line-height: 1.35; color: #6e5f61; }
    .txt b { font-size: 16px; color: var(--color-ink, #2b1e21); }
    .acts { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px; }
    .yes, .no { min-height: 44px; padding: 0 18px; border-radius: 999px; font: 600 15px/1 var(--font-body, inherit); cursor: pointer; }
    .yes { flex: 1 1 auto; border: 0; background: #8e1330; color: #fff; }
    .no { border: 1px solid #e2d4ca; background: transparent; color: #6e5f61; }
  `,
})
export class InstallOffer {
  protected readonly app = inject(InstallService);
  readonly where = input<'order' | 'home'>('home');
}
