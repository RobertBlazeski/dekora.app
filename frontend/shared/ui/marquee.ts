import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  TemplateRef,
  afterNextRender,
  computed,
  contentChild,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

/**
 * A row that drifts by itself (Home "Top picks": one round in 34s, gap 12; product "Trending
 * now": 30s, gap 10) and that the visitor can also swipe or drag, with the phone's own momentum,
 * both ways.
 *
 * How it stays seamless: the list is rendered three times in a native horizontal scroller and
 * the view starts on the middle copy. The drift moves scrollLeft a little every frame; when the
 * view has moved a whole copy away from the middle it is put back by exactly one copy, which
 * looks identical. That jump only happens while nobody is touching the row, so a swipe is never
 * interrupted. Touching, hovering or keyboard focus pause it; it picks up again a few seconds
 * after the last swipe. The ‹ › buttons do the same by tap, so the swipe is never the only way.
 * Under prefers-reduced-motion it doesn't drift at all (swipe and buttons still work).
 *
 *   <dk-marquee [items]="products"><ng-template let-p>…card…</ng-template></dk-marquee>
 */
@Component({
  selector: 'dk-marquee',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #vp
      class="viewport"
      [style.padding-left.px]="inset()"
      [style.scroll-padding-left.px]="inset()"
      (pointerenter)="onEnter($event)"
      (pointerleave)="onLeave($event)"
      (pointerdown)="onDown($event)"
      (dragstart)="$event.preventDefault()"
      (touchstart)="hold()"
      (touchend)="release()"
      (touchcancel)="release()"
      (focusin)="hold()"
      (focusout)="release()"
      (scroll)="onScroll()"
    >
      <div #track class="track" [style.gap.px]="gap()">
        @for (item of tripled(); track $index) {
          @let copy = copyOf($index);
          <div class="cell" [attr.aria-hidden]="copy !== 1 ? 'true' : null">
            <ng-container *ngTemplateOutlet="tpl(); context: { $implicit: item, index: $index % items().length }" />
          </div>
        }
      </div>
    </div>
    @if (items().length > 1) {
      <div class="arrows">
        <button type="button" class="arr" (click)="step(-1)" [attr.aria-label]="prevLabel()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" class="arr" (click)="step(1)" [attr.aria-label]="nextLabel()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    .viewport {
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
      -webkit-overflow-scrolling: touch;
      touch-action: pan-x pan-y;
      cursor: grab;
    }
    .viewport.dragging { cursor: grabbing; user-select: none; }
    .viewport::-webkit-scrollbar { display: none; }
    .track { display: flex; width: max-content; }
    .cell { flex: none; }
    /* Soft edges on Home, on the row only (not on the buttons). */
    @media (min-width: 900px) {
      :host(.fade) .viewport {
        -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 5%, #000 95%, transparent 100%);
        mask-image: linear-gradient(90deg, transparent 0, #000 5%, #000 95%, transparent 100%);
      }
    }
    /* Over the photos, at both ends of the row. */
    .arrows {
      position: absolute;
      left: 4px;
      right: 4px;
      top: var(--arrows-top, 34%);
      display: flex;
      justify-content: space-between;
      pointer-events: none;
    }
    .arr {
      pointer-events: auto;
      box-shadow: 0 6px 16px rgba(43, 30, 33, 0.16);
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      border: 1px solid #e4d7cd;
      background: rgba(255, 253, 249, 0.94);
      color: #8e1330;
      cursor: pointer;
      transition: background 0.2s, transform 0.2s;
    }
    .arr:hover { background: #f6ece6; }
    .arr:active { transform: scale(0.94); }
  `,
})
export class Marquee<T> {
  readonly items = input.required<readonly T[]>();
  readonly variant = input<'home' | 'product'>('home');
  /** Left inset in px (prototype: 14). */
  readonly inset = input(14);
  readonly prevLabel = input('Previous');
  readonly nextLabel = input('Next');

  protected readonly tpl = contentChild.required(TemplateRef<{ $implicit: T; index: number }>);
  protected readonly gap = computed(() => (this.variant() === 'home' ? 12 : 10));
  /** Seconds for one whole copy to pass (the prototype's speeds). */
  private readonly seconds = computed(() => (this.variant() === 'home' ? 34 : 30));
  protected readonly tripled = computed(() => {
    const list = this.items();
    return list.length ? [...list, ...list, ...list] : [];
  });
  protected copyOf(i: number): number {
    return Math.floor(i / Math.max(1, this.items().length));
  }

  private readonly vp = viewChild.required<ElementRef<HTMLElement>>('vp');
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');

  /** Something is holding the row (finger, mouse, focus, hover). */
  private holding = 0;
  private hovering = false;
  /** When the visitor last moved it; the drift waits a few seconds after that. */
  private lastUser = 0;
  /** An arrow tap in progress: eased towards this offset. */
  private target: number | null = null;
  private pos = 0;
  private visible = false;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.vp().nativeElement;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const io = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
      io.observe(el);
      // Start on the middle copy, so both directions have room.
      const center = () => {
        const w = this.copyWidth();
        if (w > 0) this.setLeft(w);
      };
      center();
      const ro = new ResizeObserver(() => {
        // New sizes (photos loaded, rotation): keep the same place inside the middle copy.
        const w = this.copyWidth();
        if (w > 0 && (el.scrollLeft < w * 0.5 || el.scrollLeft > w * 1.5)) this.setLeft(w + (((el.scrollLeft % w) + w) % w));
      });
      ro.observe(this.track().nativeElement);

      let last = performance.now();
      let raf = 0;
      const tick = (now: number) => {
        const dt = Math.min(64, now - last) / 1000;
        last = now;
        const w = this.copyWidth();
        if (w > 0 && this.visible && !document.hidden) {
          const idle = this.holding === 0 && !this.hovering && now - this.lastUser > 2600;
          if (this.target !== null) {
            // Arrow: ease towards the next card (about 0.35s).
            const d = this.target - this.pos;
            this.pos += Math.abs(d) < 0.5 ? d : d * Math.min(1, dt * 10);
            if (Math.abs(this.target - this.pos) < 0.5) this.target = null;
            this.setLeft(this.pos);
          } else if (idle && !reduce) {
            // Kept as a fraction here: some browsers round scrollLeft, which would stall a slow drift.
            this.setLeft(this.pos + (w / this.seconds()) * dt);
          } else {
            this.pos = el.scrollLeft;
          }
          // Back to the middle copy (looks the same) only while nobody is touching it.
          if (this.holding === 0 && now - this.lastUser > 180 && (this.target === null || Math.abs(this.target - this.pos) < 1)) {
            if (this.pos >= 2 * w) this.shift(-w);
            else if (this.pos < w * 0.5) this.shift(w);
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      destroy.onDestroy(() => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
      });
    });
  }

  /** One copy of the list, including the gap after its last card. */
  private copyWidth(): number {
    const t = this.track().nativeElement;
    return (t.scrollWidth + this.gap()) / 3;
  }
  private setLeft(x: number): void {
    this.vp().nativeElement.scrollLeft = x;
    this.pos = x;
  }
  private shift(by: number): void {
    if (this.target !== null) this.target += by;
    this.setLeft(this.pos + by);
  }

  /** A scroll that isn't ours (it lands away from where we put it) is the visitor's. */
  protected onScroll(): void {
    const left = this.vp().nativeElement.scrollLeft;
    if (Math.abs(left - this.pos) <= 2) return;
    this.pos = left;
    this.lastUser = performance.now();
    this.target = null;
  }
  protected hold(): void {
    this.holding++;
    this.lastUser = performance.now();
  }
  protected release(): void {
    this.holding = Math.max(0, this.holding - 1);
    this.lastUser = performance.now();
  }
  protected onEnter(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.hovering = true;
  }
  protected onLeave(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.hovering = false;
  }

  /** Mouse drag on a computer (fingers use the native scroll). A drag doesn't open the card. */
  protected onDown(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = this.vp().nativeElement;
    const startX = e.clientX;
    const startLeft = el.scrollLeft;
    let moved = false;
    this.hold();
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) > 6) {
        moved = true;
        el.classList.add('dragging');
      }
      if (moved) {
        el.scrollLeft = startLeft - dx;
        this.pos = el.scrollLeft;
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      this.release();
      if (moved) {
        // Swallow the click that ends a drag.
        const stop = (c: Event) => {
          c.preventDefault();
          c.stopPropagation();
        };
        el.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 0);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up, { once: true });
  }

  /** ‹ › : one card back or forward. */
  protected step(dir: -1 | 1): void {
    const cell = this.track().nativeElement.querySelector('.cell') as HTMLElement | null;
    const by = (cell?.offsetWidth ?? 200) + this.gap();
    const from = this.target ?? this.vp().nativeElement.scrollLeft;
    this.pos = this.vp().nativeElement.scrollLeft;
    this.target = from + dir * by;
    this.lastUser = performance.now();
  }
}
