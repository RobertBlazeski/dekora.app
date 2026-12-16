import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Ribbon lettering preview: a satin burgundy ribbon with stitched gold edges, notched tails
 * folding behind, and gold-foil italic lettering with an occasional shimmer. Updates live as the
 * customer types. Used on Home (demo), the product page and the owner's "To make" list (flat).
 */
@Component({
  selector: 'dk-ribbon-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="rib" [class.flat]="flat()" [style.height.px]="height()">
    @if (!flat()) {
      <span class="tail tail--l" aria-hidden="true"></span>
      <span class="tail tail--r" aria-hidden="true"></span>
    }
    <div class="band">
      <span class="txt" [style.font-size.px]="size()">{{ text() }}</span>
      @if (!flat()) {
        <span class="sheen" aria-hidden="true"></span>
      }
    </div>
  </div>`,
  styles: `
    :host { display: block; }
    .rib { position: relative; height: 46px; transform: rotate(-3deg); filter: drop-shadow(0 10px 14px rgba(110, 14, 36, .22)); }
    .band {
      position: absolute; inset: 0 22px; z-index: 1; overflow: hidden;
      display: flex; align-items: center; justify-content: center; padding: 0 18px;
      background: linear-gradient(180deg, #b0284a 0%, #962039 22%, #8e1330 52%, #73102a 100%);
    }
    /* Gold stitching along both edges */
    .band::before, .band::after {
      content: ''; position: absolute; left: 6px; right: 6px; height: 0;
      border-top: 1px dashed rgba(233, 203, 146, .6);
    }
    .band::before { top: 5px; }
    .band::after { bottom: 5px; }
    /* Tails: darker, notched, folded slightly behind the band */
    .tail {
      position: absolute; top: 7px; width: 44px; height: 100%;
      background: linear-gradient(180deg, #7d1129, #5c0a1e);
    }
    .tail--l { left: 0; clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, 34% 50%); }
    .tail--r { right: 0; clip-path: polygon(0 0, 100% 0, 66% 50%, 100% 100%, 0 100%); }
    .txt {
      position: relative; z-index: 1;
      font-family: var(--font-display); font-style: italic; letter-spacing: .03em;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
      /* Gold foil */
      background: linear-gradient(180deg, #fbe7b8 0%, #e9cb92 45%, #c79a55 70%, #f2d9a0 100%);
      -webkit-background-clip: text; background-clip: text; color: transparent;
      filter: drop-shadow(0 1px 0 rgba(60, 6, 18, .45));
      padding: 0 2px;
    }
    .sheen {
      position: absolute; top: 0; bottom: 0; left: -40%; width: 30%;
      background: linear-gradient(100deg, transparent, rgba(255, 245, 230, .28), transparent);
      transform: skewX(-20deg);
      animation: ribSheen 5.5s ease-in-out 1.2s infinite;
    }
    @keyframes ribSheen { 0%, 70% { left: -40%; } 100% { left: 130%; } }
    .flat { transform: none; filter: none; }
    .flat .band { inset: 0; border-radius: 10px; }
    @media (prefers-reduced-motion: reduce) { .sheen { display: none; } }
  `,
})
export class RibbonPreview {
  readonly text = input('');
  readonly flat = input(false);
  readonly height = input(46);
  /** Fixed size, or null to fit the text length. */
  readonly fontSize = input<number | null>(null);
  protected readonly size = computed(() => {
    const f = this.fontSize();
    if (f) return f;
    const n = this.text().length;
    return n > 24 ? 15 : n > 18 ? 17 : n > 12 ? 19 : 21;
  });
}

/**
 * Balloon lettering preview: a glossy blush balloon with a highlight, knot and curly string;
 * cream lettering that shrinks for longer text. Gently bobs.
 */
@Component({
  selector: 'dk-balloon-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap" [class.hm-bob]="bob()">
      <div class="balloon" [style.width.px]="width()" [style.height.px]="width() * 1.18">
        <span class="shine" aria-hidden="true"></span>
        <span class="shine shine--sm" aria-hidden="true"></span>
        <span class="txt" [style.font-size.px]="size()">{{ text() }}</span>
      </div>
      <span class="knot" aria-hidden="true"></span>
      <svg class="string" width="26" height="46" viewBox="0 0 26 46" fill="none" aria-hidden="true">
        <path d="M13 0c-6 6 6 9 0 15s6 9 0 15-6 9 0 16" stroke="#8a5a63" stroke-width="1.3" stroke-linecap="round" />
      </svg>
    </div>`,
  styles: `
    :host { display: inline-block; }
    .wrap { display: flex; flex-direction: column; align-items: center; }
    .balloon {
      position: relative; box-sizing: border-box; padding: 0 14%;
      display: flex; align-items: center; justify-content: center; text-align: center;
      border-radius: 50% 50% 47% 47% / 54% 54% 46% 46%;
      background: radial-gradient(circle at 32% 26%, #fbe4e6 0%, #efbcc3 30%, #df98a4 66%, #cc7787 100%);
      box-shadow: inset -10px -14px 22px rgba(142, 19, 48, .18), 0 16px 26px -16px rgba(142, 19, 48, .5);
    }
    .shine {
      position: absolute; top: 12%; left: 20%; width: 22%; height: 30%; border-radius: 50%;
      background: radial-gradient(ellipse, rgba(255, 255, 255, .85), rgba(255, 255, 255, 0) 70%);
      transform: rotate(-28deg); pointer-events: none;
    }
    .shine--sm { top: 40%; left: 14%; width: 7%; height: 9%; opacity: .7; }
    .knot {
      width: 0; height: 0; margin-top: -3px;
      border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 8px solid #c97080;
      transform: rotate(180deg);
    }
    .txt {
      position: relative; font-family: var(--font-display); font-style: italic; line-height: 1.08;
      color: #fffdf9; overflow-wrap: anywhere; text-shadow: 0 1px 2px rgba(110, 20, 40, .35);
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
    }
    .string { margin-top: -1px; }
  `,
})
export class BalloonPreview {
  readonly text = input('');
  readonly width = input(100);
  /** Fixed size, or null to fit the text length. */
  readonly fontSize = input<number | null>(null);
  readonly bob = input(true);
  protected readonly size = computed(() => {
    const f = this.fontSize();
    if (f) return f;
    const n = this.text().length;
    const base = this.width() / 6;
    return Math.round(n > 12 ? base * 0.7 : n > 7 ? base * 0.85 : base);
  });
}
