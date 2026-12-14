import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

/**
 * Customer bottom sheet (docs/03-components.md › Bottom sheet).
 * Opens: sheet `shUp .5s cubic-bezier(.16,1,.3,1)`, scrim `fadeIn .35s`.
 * Closes: sheet `shDown .3s ease-in`, scrim `fadeOut .3s` — then unmounts.
 * Escape / scrim tap close it; body scroll is locked while open; focus moves into the sheet.
 */
@Component({
  selector: 'dk-bottom-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (mounted()) {
      <div
        class="dk-scrim"
        [class.scrim-open]="!closing()"
        [class.scrim-close]="closing()"
        (click)="requestClose()"
        aria-hidden="true"
      ></div>
      <div
        #panel
        class="dk-sheet"
        [class.sh-open]="!closing()"
        [class.sh-close]="closing()"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="label()"
        tabindex="-1"
        (keydown.escape)="requestClose()"
        (animationend)="onAnimEnd($event)"
      >
        <div class="dk-sheet__handle" aria-hidden="true"></div>
        <ng-content />
      </div>
    }
  `,
})
export class BottomSheet {
  readonly open = input(false);
  readonly label = input('');
  readonly closed = output<void>();

  private readonly doc = inject(DOCUMENT);
  protected readonly mounted = signal(false);
  protected readonly closing = signal(false);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private lastFocus: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      untracked(() => {
        if (isOpen) {
          this.lastFocus = this.doc.activeElement as HTMLElement | null;
          this.closing.set(false);
          this.mounted.set(true);
          this.lockScroll(true);
          queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
        } else if (this.mounted()) {
          this.closing.set(true);
          // Reduced motion / no animation support: make sure we still unmount.
          setTimeout(() => this.finishClose(), 360);
        }
      });
    });
    inject(DestroyRef).onDestroy(() => this.lockScroll(false));
  }

  protected requestClose(): void {
    this.closed.emit();
  }

  protected onAnimEnd(e: AnimationEvent): void {
    if (e.animationName.includes('shDown')) this.finishClose();
  }

  private finishClose(): void {
    if (!this.closing()) return;
    this.closing.set(false);
    this.mounted.set(false);
    this.lockScroll(false);
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  private lockScroll(lock: boolean): void {
    const body = this.doc.body;
    if (!body) return;
    body.style.overflow = lock ? 'hidden' : '';
  }
}
