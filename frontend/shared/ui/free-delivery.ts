import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** "Add 600 ден more for free delivery" with a little filling ribbon; a cheer once reached. */
@Component({
  selector: 'dk-free-delivery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (over() !== null && over()! > 0 && (near() === null || left() <= near()!)) {
      <div class="fd" [class.fd--done]="left() <= 0">
        <p class="fd-t">
          @if (left() > 0) {
            {{ leftText() }}
          } @else {
            <span class="fd-heart" aria-hidden="true"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" style="vertical-align:-0.12em"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.2 0 3.7 1.2 5.4 3.2 1.7-2 3.2-3.2 5.4-3.2 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg></span> {{ doneText() }}
          }
        </p>
        @if (bar()) {<span class="fd-track" aria-hidden="true"><span class="fd-fill" [style.width.%]="pct()"></span></span>}
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .fd { margin: 10px 0 4px; padding: 10px 12px; border-radius: 14px; background: #fbf4ee; border: 1px dashed #d9bfb3; }
    .fd--done { background: #f3e3de; border-style: solid; border-color: #e6c9c1; }
    .fd-t { margin: 0 0 8px; font-size: 14px; color: #5a1a2a; }
    .fd-t:last-child { margin: 0; }
    .fd-heart { color: #8e1330; display: inline-block; animation: fdPop .6s cubic-bezier(.2,.8,.2,1); }
    .fd-track { display: block; height: 6px; border-radius: 3px; background: #ecdcd2; overflow: hidden; }
    .fd-fill { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #b8925a, #8e1330); transition: width .6s cubic-bezier(.2,.8,.2,1); }
    @keyframes fdPop { 0% { transform: scale(.4); } 70% { transform: scale(1.25); } 100% { transform: scale(1); } }
  `,
})
export class FreeDelivery {
  /** Threshold in ден (null = no free delivery). */
  readonly over = input<number | null>(null);
  readonly total = input(0);
  /** Only shown once this close (ден) or reached: free delivery is not promised far from the limit. */
  readonly near = input<number | null>(null);
  /** "Add {{n}} ден more for free delivery" with n already filled. */
  readonly leftTemplate = input('');
  readonly doneText = input('');
  /** The filling ribbon. The shop shows the words only. */
  readonly bar = input(true);
  protected readonly left = computed(() => Math.max(0, (this.over() ?? 0) - this.total()));
  protected readonly pct = computed(() => Math.min(100, (this.total() / (this.over() || 1)) * 100));
  protected readonly leftText = computed(() => this.leftTemplate().replace('{{n}}', Math.ceil(this.left()).toLocaleString('en-US').replace(/,/g, '.')));
}
