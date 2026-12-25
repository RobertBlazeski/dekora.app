import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Shadow between the petals, outer petals, inner petals, the light on the folds. */
export const ROSE_TONES: Record<string, [string, string, string, string][]> = {
  red: [['#6B0A1E', '#A8142F', '#C32540', '#E8596E'], ['#5F0819', '#97112A', '#B31D38', '#DB4A60']],
  pink: [['#B9536C', '#E58CA2', '#F0AABA', '#FBD3DB'], ['#B04A63', '#DC7D95', '#EA9DB0', '#F7C8D2']],
  gold: [['#6B0A1E', '#A8142F', '#C32540', '#E8596E'], ['#8A6521', '#C79E45', '#DCBA68', '#F5DEA0']],
  cream: [['#C9B596', '#EFE4CF', '#F9F2E4', '#FFFFFF'], ['#C0AA89', '#E8DAC1', '#F4EAD8', '#FFFDF8']],
  blue: [['#3C689C', '#6F9DD2', '#93BAE6', '#C6DEF6'], ['#345E90', '#628FC4', '#86AEDC', '#B8D3EF']],
};
let uid = 0;

/** Rings that together hold exactly n and close into a full circle: 15 = 5 + 10, 25 = 3 + 9 + 13… */
export function roseRings(n: number): { c: number; r: number }[] {
  if (n < 2) return [{ c: n, r: 0 }];
  let best: { c: number; r: number }[] = [], cost = 1e9;
  for (const c0 of [1, 2, 3, 4, 5]) {
    const rings = [{ c: Math.min(c0, n), r: [0, 0.5, 0.58, 0.72, 0.86][c0 - 1] }];
    let left = n - rings[0].c;
    while (left > 0) {
      const r = rings[rings.length - 1].r + 0.88, cap = Math.floor((2 * Math.PI * r) / 0.98);
      rings.push({ c: Math.min(cap, left), r });
      left -= cap;
    }
    // Places left over are shared by the outer rings, so the last one is never a half-empty row.
    const caps = rings.map((x, i) => (i ? Math.floor((2 * Math.PI * x.r) / 0.98) : x.c)), all = caps.reduce((a, b) => a + b, 0), spare = all - n;
    const outer = caps.slice(1).reduce((a, b) => a + b, 0) || 1;
    const take = caps.map((x, i) => (i ? Math.floor((spare * x) / outer) : 0));
    for (let i = caps.length - 1, rest = spare - take.reduce((a, b) => a + b, 0); rest > 0; rest--, i = i > 1 ? i - 1 : caps.length - 1) take[i]++;
    if (spare / all < cost) { cost = spare / all; best = rings.map((x, i) => ({ c: caps[i] - take[i], r: x.r * (1 - (spare / all) * 0.42) })); }
  }
  return best;
}

/**
 * A round bouquet from above with exactly this many roses, closed and full like the real one. A drawing
 * to compare the sizes by, not a photo of the product.
 */
@Component({
  selector: 'dk-rose-count',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class.on]': 'on()', '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  template: `
    <svg viewBox="-50 -50 100 100" [attr.width]="size()" [attr.height]="size()">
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
        <radialGradient [attr.id]="id + 'v'" cx=".4" cy=".34" r=".72"><stop offset=".45" stop-color="#2a0410" stop-opacity="0" /><stop offset="1" stop-color="#2a0410" stop-opacity=".34" /></radialGradient>
      </defs>
      <g class="paper">@for (p of paper(); track $index) {<path [attr.d]="p.d" [attr.fill]="p.f" />}</g>
      <circle [attr.r]="edge() * 0.93" [attr.fill]="tones()[0][0]" />
      @for (r of roses(); track $index) {<g [attr.transform]="r.t"><use class="r" [attr.href]="'#' + id + r.k" [style.animation-delay.ms]="r.d" /></g>}
      <circle [attr.r]="edge() * 0.95" [attr.fill]="'url(#' + id + 'v)'" />
    </svg>
  `,
  styles: `
    :host { display: inline-block; }
    svg { display: block; overflow: visible; }
    .paper { stroke: #DCC5B4; stroke-width: .5; stroke-linejoin: round; }
    :host(.on) .r { animation: rcPop .42s cubic-bezier(.3,1.5,.5,1) both; }
    @keyframes rcPop { from { transform: scale(0) rotate(-60deg); } }
    @media (prefers-reduced-motion: reduce) { :host(.on) .r { animation: none; } }
  `,
})
export class RoseCount {
  readonly n = input.required<number>();
  /** The most roses among the choices: the bigger the number, the bigger the bouquet beside it. */
  readonly max = input.required<number>();
  readonly on = input(false);
  readonly tone = input<string | null>('red');
  readonly size = input(72);

  protected readonly id = 'rc' + ++uid;
  protected readonly tones = computed(() => ROSE_TONES[this.tone() ?? 'red'] ?? ROSE_TONES['red']);
  /** Where the roses end. */
  protected readonly edge = computed(() => 42 * Math.pow(Math.min(1, this.n() / Math.max(1, this.max())), 0.36));
  protected readonly paper = computed(() => {
    // Two layers of folded paper with soft, uneven tips.
    const layer = (R: number, k: number, turn: number, deep: number) => {
      let d = '';
      for (let i = 0; i <= k; i++) {
        const a = ((i + turn) / k) * Math.PI * 2, b = ((i + turn + 0.5) / k) * Math.PI * 2, r = R + (i % 3 === 1 ? 1.4 : 0), at = (g: number, q: number) => `${(Math.cos(g) * q).toFixed(1)} ${(Math.sin(g) * q).toFixed(1)}`;
        d += i ? `Q${at(a - 0.25 / k, r + 1.6)} ${at(a, r)}` : `M${at(a, r)}`;
        if (i < k) d += `Q${at(b - 0.9 / k, R - deep * 0.3)} ${at(b, R - deep)}`;
      }
      return d + 'z';
    };
    const e = this.edge(), on = this.on();
    return [{ d: layer(e + 8, 11, 0.5, 4.4), f: on ? '#F3E3D6' : '#EAD8CA' }, { d: layer(e + 5, 13, 0, 3), f: on ? '#FFF8F0' : '#F7EBE1' }];
  });
  protected readonly roses = computed(() => {
    const n = this.n(), rings = roseRings(n), last = rings[rings.length - 1].r, unit = this.edge() / (last + 0.52), s = (unit * 1.16) / 20;
    let i = 0;
    const out = rings.flatMap((g, ring) =>
      Array.from({ length: g.c }, (_, k) => {
        const a = ((k + (ring % 2) * 0.5) / g.c) * Math.PI * 2 + ring * 0.4, r = g.r * unit, j = i++;
        return { t: `translate(${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}) rotate(${(j * 67) % 360}) scale(${s.toFixed(3)})`, k: (j * 5 + ring) % 3 === 0 ? 1 : 0, d: Math.round((j / n) * 340) };
      }),
    );
    // The middle stands highest.
    return out.reverse();
  });
}
