import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BoxCell, BoxLook, boxCells, boxRadii, outlinePath } from '@dekora/shared';
import { ROSE_TONES } from './rose-count';

let uid = 0;
type Tone = [string, string, string, string];
/** Petals in any colour: shadow, outer, inner, light. */
function petals(hex: string): Tone[] {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  const mix = (to: number, k: number) => '#' + c.map((v) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join('');
  return [[mix(0, 0.38), mix(0, 0.08), mix(255, 0.14), mix(255, 0.52)], [mix(0, 0.42), mix(0, 0.15), mix(255, 0.06), mix(255, 0.42)]];
}

/**
 * A box from above, as the owner set it up: heart or round, roses and chocolates in their real numbers.
 * A drawing to compare the sizes by, not a photo of the product.
 */
@Component({
  selector: 'dk-box-look',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class.on]': 'on()', '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  template: `
    <svg viewBox="-52 -50 104 104" [attr.width]="size()" [attr.height]="size()">
      <defs>
        @for (k of [0, 1]; track k) {
          @let t = tones()[k];
          <g [attr.id]="id + k">
<circle r="10" [attr.fill]="t[0]" />
            @for (a of [0, 72, 144, 216, 288]; track a) {<path [attr.transform]="'rotate(' + a + ')'" d="M-6.200-4.200C-7-9.600-2.600-11.200 0-10.900 3.400-11 7-8.800 6-3.800 3.400-6.400-3-7-6.200-4.200z" [attr.fill]="t[1]" [attr.stroke]="t[0]" stroke-width=".7" />}
            @for (a of [36, 126, 216, 306]; track a) {<path [attr.transform]="'rotate(' + a + ')'" d="M-4.600-2.400C-5.200-6.800-1.800-7.800.4-7.500 3-7.300 5-5.600 4.200-2 2.200-4.200-2.200-4.400-4.600-2.400z" [attr.fill]="t[2]" [attr.stroke]="t[0]" stroke-width=".6" />}
            <circle r="3.500" [attr.fill]="t[1]" [attr.stroke]="t[0]" stroke-width=".6" />
            <path d="M-1.900.6A2 2 0 1 1 1.100 1.500 1.200 1.200 0 1 1 .2-.5" fill="none" [attr.stroke]="t[0]" stroke-width=".9" stroke-linecap="round" />
            <path d="M-6.800-6.100C-5-8.600-2-9.700.6-9.500M-4-4.600C-2.800-6-1-6.700.8-6.500" fill="none" [attr.stroke]="t[3]" stroke-width=".9" stroke-linecap="round" opacity=".8" />
          </g>
        }
        <radialGradient [attr.id]="id + 'g'" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#FFF3C4" /><stop offset=".32" stop-color="#E9C15C" /><stop offset=".72" stop-color="#BC8724" /><stop offset="1" stop-color="#7C5210" /></radialGradient>
        <radialGradient [attr.id]="id + 'b'" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#B98563" /><stop offset=".45" stop-color="#7A4A2E" /><stop offset="1" stop-color="#43230F" /></radialGradient>
        <radialGradient [attr.id]="id + 'w'" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#FFFFFF" /><stop offset=".6" stop-color="#F6F0EA" /><stop offset="1" stop-color="#CFC3BA" /></radialGradient>
        <g [attr.id]="id + 's'">
          @switch (look().sweet) {
            @case ('raffaello') {
              <path d="M-7.500-4.600L-11.600-6.400-10.800-3.600-12.400-1-10.700 1.300-12 4.400-7.500 4.600zM7.500-4.600L11.600-6.400 10.800-3.600 12.400-1 10.700 1.300 12 4.400 7.500 4.600z" fill="#F3ECE6" stroke="#BDAFA5" stroke-width=".6" stroke-linejoin="round" />
              <ellipse rx="9" ry="7.900" [attr.fill]="'url(#' + id + 'w)'" stroke="#B9ABA0" stroke-width=".6" />
              <path d="M-8-1.500l2.600.6M-7.600 2l2.400-.4M8-1.500l-2.600.6M7.600 2l-2.400-.4M-4-6.200Q0-7.200 4-6.200" fill="none" stroke="#D3C6BC" stroke-width=".7" stroke-linecap="round" />
              <rect x="-2.700" y="-4.900" width="5.400" height="2.300" rx=".7" fill="#CF2434" />
              <path d="M-4.800.3q1.200-1.700 2.200-.2t2.200 0 2.200 0 2.600-.3" fill="none" stroke="#CF2434" stroke-width="1" stroke-linecap="round" />
              <path d="M1.500 5.400q1-2.700 2.500-1.300.6-1.700 2.300-.7Q5.500 6 3 6.900 1.900 6.700 1.500 5.400z" fill="#CF2434" />
            }
            @case ('ferrero') {
              <path d="M10.800 0L9.300 1.900 9.900 4.300 7.600 5.300 7 7.600 4.600 7.700 3.100 9.700.9 8.900-1.200 10.200-2.900 8.500-5.300 8.900-6.300 6.700-8.600 6-8.700 3.600-10.500 2-9.700-.3-10.700-2.600-8.900-4.100-8.900-6.500-6.500-7.100-5.200-9.200-2.900-8.700-.8-10.100 1.200-8.600 3.600-9.300 5-7.300 7.400-6.900 8.100-4.600 10.200-3.300 9.500-1z" fill="#5A3310" />
              <circle r="9" [attr.fill]="'url(#' + id + 'g)'" />
              <path d="M-7-3L-3.500-5.500-4.500-1.500-8 1M-2-8L1-4.500 5-6.500M7.500-3L4 0 7.500 3.500M-6 5L-2 3.500-.5 7.500M3 7.500L3.500 4 6.500 4.500" fill="none" stroke="#8A5E12" stroke-width=".7" opacity=".65" stroke-linejoin="round" />
              <path d="M-5.500-5L-2.500-6.800M2.500-7L4.500-5.500M-7.300 2L-5 3.500" stroke="#FFF6CF" stroke-width="1" stroke-linecap="round" opacity=".9" />
              <g transform="rotate(-18)"><ellipse cx=".4" cy="-1.600" rx="3.200" ry="2.100" fill="#F7EBD3" stroke="#8A5E12" stroke-width=".5" /><path d="M-1.300-1.600h3.400" stroke="#8A5E12" stroke-width=".7" stroke-linecap="round" /></g>
            }
            @default {
              <circle r="9.600" fill="#2E1608" /><circle r="8.800" [attr.fill]="'url(#' + id + 'b)'" />
              <path d="M-6.500-2.500Q-2-6 2-2.500T7-3M-6.500 2Q-2-1.500 2 2T7 1.500" fill="none" stroke="#E7CDB6" stroke-width="1.200" stroke-linecap="round" />
            }
          }
        </g>
        <linearGradient [attr.id]="id + 'l'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" [attr.stop-color]="tones()[0][3]" /><stop offset=".4" [attr.stop-color]="tones()[0][1]" /><stop offset="1" [attr.stop-color]="tones()[0][0]" /></linearGradient>
      </defs>
      <g [attr.transform]="'scale(' + scale() + ')'">
        <g [attr.fill]="'url(#' + id + 'l)'" [attr.stroke]="on() ? '#FFE4DC' : tones()[0][0]" [attr.stroke-width]="on() ? 1 : .5" stroke-linejoin="round" [attr.transform]="look().shape === 'round' ? 'translate(1 4)' : ''">
          <path d="M22 26C30 34 31 44 27 50L33 47 37 51C39 42 34 32 26 25z" /><path d="M24 25C34 28 42 36 44 45L46 39 51 39C47 29 36 22 26 21z" />
          <path d="M25 25C28 13 41 9 48 14 52 19 42 28 25 25zM25 25C20 34 20 45 27 47 34 46 34 33 25 25z" /><circle cx="26" cy="25" r="3.600" />
        </g>
        <path [attr.d]="path()" [attr.fill]="box()" [attr.stroke]="rim()" stroke-width="1.600" stroke-linejoin="round" transform="scale(1.03)" />
        <path [attr.d]="path()" fill="#1a0a08" fill-opacity=".34" transform="scale(.97)" />
        @for (c of drawn(); track $index) {<g [attr.transform]="c.t"><use class="r" [attr.href]="'#' + id + c.k" [style.animation-delay.ms]="c.d" /></g>}
      </g>
    </svg>
  `,
  styles: `
    :host { display: inline-block; }
    svg { display: block; overflow: visible; }
    :host(.on) .r { animation: blPop .4s cubic-bezier(.3,1.5,.5,1) both; }
    @keyframes blPop { from { transform: scale(0) rotate(-40deg); } }
    @media (prefers-reduced-motion: reduce) { :host(.on) .r { animation: none; } }
  `,
})
export class BoxLookPic {
  readonly look = input.required<Pick<BoxLook, 'shape' | 'sweet' | 'pattern' | 'flip' | 'box' | 'tone'>>();
  readonly roses = input(0);
  readonly sweets = input(0);
  /** Arranged by hand. */
  readonly cells = input<BoxCell[] | null | undefined>(null);
  /** The product's own colour, when the look has none. */
  readonly tone = input<string | null>(null);
  /** What the customer chose for the box and the roses, when there is a choice (#rrggbb). */
  readonly boxColour = input<string | null>(null);
  readonly roseColour = input<string | null>(null);
  protected readonly box = computed(() => this.boxColour() || this.look().box);
  readonly scale = input(1);
  readonly on = input(false);
  readonly size = input(84);

  protected readonly id = 'bl' + ++uid;
  protected readonly tones = computed(() => {
    const own = this.roseColour();
    return own && /^#[0-9a-f]{6}$/i.test(own) ? petals(own) : (ROSE_TONES[this.look().tone || this.tone() || 'red'] ?? ROSE_TONES['red']);
  });
  protected readonly path = computed(() => outlinePath(this.look().shape));
  /** A light box needs a darker rim, a dark one a lighter. */
  protected readonly rim = computed(() => {
    const n = parseInt(this.box().slice(1), 16);
    return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 120 ? 'rgba(60,20,20,.35)' : 'rgba(255,255,255,.28)';
  });
  protected readonly drawn = computed(() => {
    const l = this.look(), cells = this.cells()?.length ? this.cells()! : boxCells(l, this.roses(), this.sweets()), [a, b] = boxRadii(l, cells), n = cells.length;
    return cells
      .map((c, i) => ({ c, i }))
      // Chocolates lie lower, roses open over them.
      .sort((x, y) => y.c[2] - x.c[2])
      .map(({ c, i }, j) => {
        const turn = c[2] ? (l.sweet === 'raffaello' ? ((i * 53) % 120) - 60 : ((i * 41) % 70) - 35) : (i * 67) % 360;
        return { t: `translate(${c[0]} ${c[1]}) rotate(${turn}) scale(${((c[2] ? b : a) / 10).toFixed(3)})`, k: c[2] ? 's' : (i * 5) % 3 === 0 ? '1' : '0', d: Math.round((j / n) * 320) };
      });
  });
}
