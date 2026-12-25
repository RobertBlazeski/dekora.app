import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Why } from '@dekora/shared';
import { TranslatePipe } from '../../i18n/translate.pipe';

/** The short, true reason two things go together ("Во иста боја · мече покрај цвеќето"). */
@Component({
  selector: 'app-why',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (why().length) {
      <span class="w" [class.w--light]="light()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 13C6 6 2 9 4.5 12.5S10 15 12 13zM12 13c6-7 10-4 7.5-.5S14 15 12 13zM12 13l-4 8M12 13l4 8" /></svg>
        <span>@for (w of why().slice(0, max()); track w) {@if ($index) {<i> · </i>}{{ 'ui.why.' + w | translate }}}</span>
      </span>
    }
  `,
  styles: `
    .w { display: inline-flex; align-items: flex-start; gap: 6px; font-size: 14px; line-height: 1.3; color: #8E1330; font-weight: 500; }
    .w svg { flex: none; margin-top: 2px; }
    .w i { font-style: normal; opacity: .5; }
    .w--light { color: #F6DCD8; }
  `,
})
export class WhyLine {
  readonly why = input<readonly Why[]>([]);
  readonly max = input(2);
  readonly light = input(false);
}
