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
 * Escape / scrim tap / × close it; on a phone it can also be pulled down from the top (only
 * when its content is scrolled to the top, so scrolling inside it never closes it by accident).
 * Body scroll is locked while open; focus moves into the sheet.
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
        [class.sh-drag]="dragging()"
        [class.sh-dropped]="dropped()"
        [style.transform]="dragY() ? 'translateY(' + dragY() + 'px)' : null"
        (keydown.escape)="requestClose()"
        (animationend)="onAnimEnd($event)"
        (touchstart)="tStart($event)"
        (touchmove)="tMove($event)"
        (touchend)="tEnd()"
        (touchcancel)="tEnd()"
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

  // ---------- pull down to close ----------
  protected readonly dragY = signal(0);
  protected readonly dragging = signal(false);
  /** Closed by the pull: it slides the rest of the way down itself, no second animation. */
  protected readonly dropped = signal(false);
  private touch: { y: number; t: number; atTop: boolean; live: boolean | null } | null = null;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      untracked(() => {
        if (isOpen) {
          this.lastFocus = this.doc.activeElement as HTMLElement | null;
          this.closing.set(false);
          this.dropped.set(false);
          this.dragY.set(0);
          this.mounted.set(true);
          this.lockScroll(true);
          queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
        } else if (this.mounted()) {
          this.closing.set(true);
          // Reduced motion / no animation support: make sure we still unmount.
          setTimeout(() => this.finishClose(), this.dropped() ? 240 : 360);
        }
      });
    });
    inject(DestroyRef).onDestroy(() => this.lockScroll(false));
  }

  protected tStart(e: TouchEvent): void {
    const el = this.panel()?.nativeElement;
    if (!el || e.touches.length !== 1 || this.closing()) return;
    this.touch = { y: e.touches[0].clientY, t: e.timeStamp, atTop: el.scrollTop <= 0, live: null };
  }

  protected tMove(e: TouchEvent): void {
    const t = this.touch;
    if (!t) return;
    const dy = e.touches[0].clientY - t.y;
    // Decided on the first few pixels: down from the top = pull; anything else = normal scroll.
    if (t.live === null) {
      if (Math.abs(dy) < 6) return;
      t.live = dy > 0 && t.atTop;
      if (t.live) this.dragging.set(true);
    }
    if (!t.live) return;
    if (e.cancelable) e.preventDefault();
    this.dragY.set(Math.max(0, dy));
  }

  protected tEnd(): void {
    const t = this.touch;
    this.touch = null;
    if (!t?.live) return;
    this.dragging.set(false);
    const el = this.panel()?.nativeElement;
    const dy = this.dragY();
    const speed = dy / Math.max(1, performance.now() - t.t);
    if (dy > Math.min(140, (el?.offsetHeight ?? 400) * 0.3) || (dy > 40 && speed > 0.5)) {
      this.dropped.set(true);
      this.dragY.set(el?.offsetHeight ?? 800);
      this.requestClose();
    } else {
      this.dragY.set(0);
    }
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
    this.dropped.set(false);
    this.dragY.set(0);
    this.lockScroll(false);
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  private lockScroll(lock: boolean): void {
    const body = this.doc.body;
    if (!body) return;
    body.style.overflow = lock ? 'hidden' : '';
  }
}
