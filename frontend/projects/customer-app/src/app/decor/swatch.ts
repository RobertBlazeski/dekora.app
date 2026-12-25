import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { shade } from './engine';

/** A palette as a little bunch of balloons. */
@Component({
  selector: 'fr-swatch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 60 60">@for (b of bits(); track $index) {<g><circle [attr.cx]="b.x" [attr.cy]="b.y" [attr.r]="b.r" [attr.fill]="b.c" /><path [attr.d]="b.edge" [attr.fill]="b.dark" opacity=".55" /><ellipse [attr.cx]="b.x - b.r * .34" [attr.cy]="b.y - b.r * .42" [attr.rx]="b.r * .2" [attr.ry]="b.r * .28" fill="#fff" opacity=".72" [attr.transform]="'rotate(28 ' + (b.x - b.r * .34) + ' ' + (b.y - b.r * .42) + ')'" /></g>}</svg>`,
  styles: `:host { display: block; aspect-ratio: 1; } svg { display: block; width: 100%; height: 100%; } g { transition: fill .3s; }`,
})
export class Swatch {
  readonly c = input.required<string[]>();
  protected readonly bits = computed(() => {
    const c = this.c(), at = [[20, 21, 16], [42, 25, 13.5], [27, 43, 13], [46, 44, 9.5]];
    return at.map(([x, y, r], i) => ({ x, y, r, c: c[i % c.length], dark: shade(c[i % c.length], -0.2) as string, edge: `M${x + r * 0.62} ${y - r * 0.78}A${r} ${r} 0 1 1 ${x - r * 0.8} ${y + r * 0.6}A${r * 1.15} ${r * 1.15} 0 0 0 ${x + r * 0.62} ${y - r * 0.78}z` }));
  });
}
