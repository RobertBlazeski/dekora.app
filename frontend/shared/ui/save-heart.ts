import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

/**
 * Save heart (docs/03-components.md › Save heart).
 * Off = outline, on = filled burgundy. Only when it turns ON: the icon pops (hrtPop), a ring
 * expands (hrtRing) and 8 burgundy/gold dots burst 19px outward (hrtDot). Turning off = no burst.
 * Keyframes/classes live in shared/styles/_motion.scss.
 */
@Component({
  selector: 'dk-save-heart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="hrt"
      [class.hrt-on]="burstKey() > 0 && saved()"
      [class.dk-heart--photo]="variant() === 'photo'"
      [style.width.px]="size()"
      [style.height.px]="size()"
      [attr.aria-label]="label()"
      [attr.aria-pressed]="saved()"
      (click)="onClick($event)"
    >
      @for (k of [burstKey()]; track k) {
        <svg
          [attr.width]="iconSize()"
          [attr.height]="iconSize()"
          viewBox="0 0 24 24"
          [attr.fill]="saved() ? '#8E1330' : 'none'"
          [attr.stroke]="variant() === 'plain' && !saved() ? 'currentColor' : '#8E1330'"
          [attr.stroke-width]="variant() === 'plain' ? 1.5 : 1.7"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 7 5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.4 0 5.4 3.3 4 6.4C19 15.6 12 20 12 20z" />
        </svg>
        @if (burstKey() > 0 && saved()) {
          <span class="hrt-fx" aria-hidden="true">
            <span class="hrt-ring"></span>
            @for (a of angles; track a) {
              <span class="hrt-dot" [style.--a]="a + 'deg'"></span>
            }
          </span>
        }
      }
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .hrt { background: transparent; border-radius: 50%; color: inherit; padding: 0; }
    .dk-heart--photo { background: rgba(255,253,249,.94); box-shadow: 0 4px 12px rgba(43,30,33,.12); }
  `,
})
export class SaveHeart {
  readonly saved = input(false);
  /** Hit area in px (34–44). */
  readonly size = input(38);
  /** Icon size in px (15–20). */
  readonly iconSize = input(15);
  /** `photo` = cream circle with lift shadow (on product photos); `plain` = header icon. */
  readonly variant = input<'photo' | 'plain'>('photo');
  readonly labelSave = input('Save');
  readonly labelSaved = input('Saved');
  readonly toggled = output<boolean>();

  protected readonly angles = [0, 45, 90, 135, 180, 225, 270, 315];
  /** Increments each time the heart turns on, re-mounting the svg so the pop replays. */
  protected readonly burstKey = signal(0);
  protected readonly label = computed(() => (this.saved() ? this.labelSaved() : this.labelSave()));

  protected onClick(e: Event): void {
    // Hearts sit on top of product links: saving must never open the product.
    e.preventDefault();
    e.stopPropagation();
    const next = !this.saved();
    if (next) this.burstKey.update((k) => k + 1);
    this.toggled.emit(next);
  }
}
