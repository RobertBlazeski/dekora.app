import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChild, input, signal } from '@angular/core';

/**
 * Auto-scrolling marquee (Home "Top picks" = `hm-marq` 34s gap 12; product "Trending now" = `marq`
 * 30s gap 10). The list is rendered twice and translated -50% for a seamless loop; the second copy
 * is aria-hidden. Pauses on hover and while touched. Stops under prefers-reduced-motion (the row
 * then scrolls by hand).
 *
 *   <dk-marquee [items]="products"><ng-template let-p>…card…</ng-template></dk-marquee>
 */
@Component({
  selector: 'dk-marquee',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="viewport" [style.padding-left.px]="inset()">
      <div
        [class]="variant() === 'home' ? 'hm-marq' : 'marq'"
        [class.paused]="paused()"
        (touchstart)="paused.set(true)"
        (touchend)="paused.set(false)"
        (touchcancel)="paused.set(false)"
      >
        @for (item of doubled(); track $index) {
          <div class="cell" [attr.aria-hidden]="$index >= items().length ? 'true' : null" [attr.inert]="$index >= items().length ? '' : null">
            <ng-container *ngTemplateOutlet="tpl(); context: { $implicit: item, index: $index % items().length }" />
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .viewport { overflow: hidden; }
    .cell { flex: none; }
    .paused { animation-play-state: paused !important; }
    @media (prefers-reduced-motion: reduce) {
      .viewport { overflow-x: auto; scrollbar-width: none; }
      .viewport::-webkit-scrollbar { display: none; }
      .cell[aria-hidden='true'] { display: none; }
    }
  `,
})
export class Marquee<T> {
  readonly items = input.required<readonly T[]>();
  readonly variant = input<'home' | 'product'>('home');
  /** Left inset in px (prototype: 14). */
  readonly inset = input(14);

  protected readonly tpl = contentChild.required(TemplateRef<{ $implicit: T; index: number }>);
  protected readonly paused = signal(false);
  protected readonly doubled = computed(() => {
    const list = this.items();
    return list.length ? [...list, ...list] : [];
  });
}
