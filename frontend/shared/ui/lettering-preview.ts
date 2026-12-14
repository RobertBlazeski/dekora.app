import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Ribbon lettering preview: burgundy band with gold Playfair italic text (#E9CB92), tilted -4°,
 * updates live as the customer types. Used on Home (demo), product page and owner "To make".
 */
@Component({
  selector: 'dk-ribbon-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="band" [class.flat]="flat()" [style.height.px]="height()">
    <span class="txt" [style.font-size.px]="fontSize()">{{ text() }}</span>
  </div>`,
  styles: `
    :host { display: block; }
    .band {
      height: 46px; background: #8E1330; transform: rotate(-4deg);
      display: flex; align-items: center; justify-content: center; padding: 0 16px;
      box-shadow: 0 8px 18px rgba(142,19,48,.22); overflow: hidden;
    }
    .band.flat { transform: none; border-radius: 10px; box-shadow: none; }
    .txt {
      font-family: var(--font-display); font-style: italic; font-size: 22px; color: #E9CB92;
      letter-spacing: .02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
    }
  `,
})
export class RibbonPreview {
  readonly text = input('');
  readonly flat = input(false);
  readonly height = input(46);
  readonly fontSize = input(22);
}

/**
 * Balloon lettering preview: blush balloon (#E9C3BA) with cream Playfair text, gently bobbing.
 */
@Component({
  selector: 'dk-balloon-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap" [class.hm-bob]="bob()">
      <div class="balloon" [style.width.px]="width()" [style.height.px]="width() * 1.16">
        <span class="txt" [style.font-size.px]="fontSize()">{{ text() }}</span>
      </div>
      <svg class="string" width="20" height="34" viewBox="0 0 20 34" fill="none" aria-hidden="true">
        <path d="M10 0 C5 10 15 16 10 34" stroke="#6E3A45" stroke-width="1.4" />
      </svg>
    </div>`,
  styles: `
    :host { display: inline-block; }
    .wrap { display: flex; flex-direction: column; align-items: center; }
    .balloon {
      border-radius: 50% 50% 48% 48%; background: #E9C3BA; display: flex; align-items: center;
      justify-content: center; text-align: center; padding: 0 10px; box-sizing: border-box; position: relative;
    }
    .balloon::after {
      content: ''; position: absolute; bottom: -5px; left: 50%; margin-left: -5px;
      border: 5px solid transparent; border-bottom-color: #E9C3BA; border-top: 0; transform: rotate(180deg);
    }
    .txt { font-family: var(--font-display); line-height: 1.1; color: #FFFDF9; overflow-wrap: anywhere; }
    .string { margin-top: 2px; }
  `,
})
export class BalloonPreview {
  readonly text = input('');
  readonly width = input(100);
  readonly fontSize = input(17);
  readonly bob = input(true);
}
