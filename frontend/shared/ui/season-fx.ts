import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/** The season by the calendar (North Macedonia): Dec–Feb winter, Mar–May spring… */
export function seasonNow(d = new Date()): Season {
  const m = d.getMonth();
  return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}

// Fixed places and timings (the same on the server and in the browser, no flicker).
const STRIP = [
  { x: 3, s: 2, d: 7.5, w: 0 }, { x: 9, s: 3, d: 9, w: 2.1 }, { x: 16, s: 2, d: 6.8, w: 4.4 },
  { x: 23, s: 2.5, d: 8.6, w: 1.2 }, { x: 31, s: 2, d: 7.2, w: 5.6 }, { x: 38, s: 3, d: 9.8, w: 3.1 },
  { x: 46, s: 2, d: 6.5, w: 0.6 }, { x: 54, s: 2.5, d: 8.1, w: 4.9 }, { x: 61, s: 2, d: 7.7, w: 2.6 },
  { x: 69, s: 3, d: 9.3, w: 6.2 }, { x: 76, s: 2, d: 6.9, w: 1.7 }, { x: 83, s: 2.5, d: 8.4, w: 3.8 },
  { x: 90, s: 2, d: 7.4, w: 5.1 }, { x: 96, s: 3, d: 9.1, w: 0.3 },
];
const LOGO = [
  { x: 4, s: 2.5, d: 5.8, w: 0 }, { x: 22, s: 2, d: 6.6, w: 2.4 }, { x: 41, s: 3, d: 7.2, w: 4.1 },
  { x: 63, s: 2, d: 6.1, w: 1.3 }, { x: 80, s: 2.5, d: 6.9, w: 3.3 }, { x: 96, s: 2, d: 5.5, w: 5.2 },
];

/**
 * A quiet seasonal touch over whatever it sits in (the promo strip, the wordmark): a few specks
 * of snow drifting down in winter. Nothing else yet: the other seasons come once winter looks
 * right. Never catches a tap; gone with "reduce motion".
 */
@Component({
  selector: 'dk-season-fx',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class]': "'fx fx--' + place()" },
  template: `
    @if (season() === 'winter') {
      @for (f of flakes(); track $index) {
        <i [style.left.%]="f.x" [style.width.px]="f.s" [style.height.px]="f.s" [style.animation-duration.s]="f.d" [style.animation-delay.s]="-f.w"></i>
      }
    }
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
    }
    :host(.fx--logo) {
      inset: -10px -14px;
    }
    i {
      position: absolute;
      top: -6px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.85);
      box-shadow: 0 0 3px rgba(255, 255, 255, 0.6);
      animation: fxFall linear infinite;
    }
    /* On the cream header white would vanish: a soft winter grey-blue instead. */
    :host(.fx--logo) i {
      background: rgba(150, 170, 190, 0.55);
      box-shadow: none;
      animation-name: fxFallLogo;
    }
    @keyframes fxFall {
      0% { transform: translate(0, 0); opacity: 0; }
      12% { opacity: 1; }
      50% { transform: translate(6px, 26px); }
      88% { opacity: 0.9; }
      100% { transform: translate(-4px, 54px); opacity: 0; }
    }
    @keyframes fxFallLogo {
      0% { transform: translate(0, 0); opacity: 0; }
      20% { opacity: 1; }
      50% { transform: translate(-4px, 26px); }
      80% { opacity: 0.8; }
      100% { transform: translate(3px, 56px); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      :host { display: none; }
    }
  `,
})
export class SeasonFx {
  readonly place = input<'strip' | 'logo'>('strip');
  /** Empty = by the calendar; 'off' = nothing. */
  readonly season = input<Season | 'off'>(seasonNow());
  protected readonly flakes = computed(() => (this.place() === 'logo' ? LOGO : STRIP));
}
