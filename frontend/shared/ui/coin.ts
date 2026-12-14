import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Dekora coin (docs/03-components.md › Dekora coin). Uses the exact brand SVG
 * (public/brand/dekora-coin.svg) as an <img>, so gradient ids never clash between instances.
 * Sizes: 18 inline (never smaller), 22–28 rows/toggles, 34–56 feature.
 * motion: 'spin' = coinSpin 2.4s infinite (feature coins only), 'drop' = coinDrop once.
 */
@Component({
  selector: 'dk-coin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img
    class="dk-coin"
    [class.dk-coin-spin]="motion() === 'spin'"
    [class.dk-coin-drop]="motion() === 'drop'"
    src="brand/dekora-coin.svg"
    [attr.width]="px()"
    [attr.height]="px()"
    [attr.alt]="alt()"
    [attr.aria-hidden]="alt() ? null : 'true'"
    draggable="false"
  />`,
  styles: `
    :host { display: inline-flex; flex: none; vertical-align: -3px; perspective: 400px; }
    img { display: block; }
  `,
})
export class Coin {
  readonly size = input(18);
  readonly motion = input<'none' | 'spin' | 'drop'>('none');
  readonly alt = input('');
  protected readonly px = computed(() => Math.max(18, this.size()));
}
