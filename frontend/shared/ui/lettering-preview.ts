import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Ribbon lettering preview: a soft satin ribbon with rounded edges, a gentle sheen, rounded
 * notched tails folding behind and cream lettering. Updates live as the customer types. Used on
 * Home (demo), the product page and the owner's "To make" list (flat).
 */
@Component({
  selector: 'dk-ribbon-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="rib" [class.flat]="flat()" [style.height.px]="height()">
    @if (!flat()) {
      <svg class="tail tail--l" viewBox="0 0 46 46" preserveAspectRatio="none" aria-hidden="true">
        <path d="M46 3H9C4 3 2.4 6.6 4.6 10.4l7 11.2c.6 1 .6 2 0 3l-7 11.2C2.4 39.4 4 43 9 43h37z" />
      </svg>
      <svg class="tail tail--r" viewBox="0 0 46 46" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 3h37c5 0 6.6 3.6 4.4 7.4l-7 11.2c-.6 1-.6 2 0 3l7 11.2C43.6 39.4 42 43 37 43H0z" />
      </svg>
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
    .rib { position: relative; height: 46px; transform: rotate(-2deg); filter: drop-shadow(0 10px 14px rgba(110, 14, 36, .18)); }
    .band {
      position: absolute; inset: 0 24px; z-index: 1; overflow: hidden; border-radius: 12px;
      display: flex; align-items: center; justify-content: center; padding: 0 18px;
      background: linear-gradient(180deg, #c4536d 0%, #a82a47 28%, #941a37 58%, #82132f 100%);
    }
    /* Satin light along the top, a soft fold along the bottom */
    .band::before {
      content: ''; position: absolute; left: 10px; right: 10px; top: 3px; height: 38%; border-radius: 999px;
      background: linear-gradient(180deg, rgba(255, 255, 255, .3), rgba(255, 255, 255, 0));
    }
    .band::after {
      content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 30%;
      background: linear-gradient(0deg, rgba(70, 6, 22, .18), rgba(70, 6, 22, 0));
    }
    /* Tails sit a little lower, folded behind the band */
    .tail { position: absolute; top: 13px; width: 44px; height: calc(100% - 6px); fill: #84172f; }
    .tail--l { left: 0; }
    .tail--r { right: 0; }
    .txt {
      position: relative; z-index: 1;
      font-family: var(--font-display); font-style: italic; letter-spacing: .02em;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
      color: #fff4ec; text-shadow: 0 1px 1px rgba(80, 8, 24, .35);
      padding: 0 2px;
    }
    .sheen {
      position: absolute; top: 0; bottom: 0; left: -40%; width: 30%;
      background: linear-gradient(100deg, transparent, rgba(255, 245, 240, .22), transparent);
      transform: skewX(-20deg);
      animation: ribSheen 6s ease-in-out 1.2s infinite;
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
 * burgundy lettering that shrinks for longer text. Gently bobs.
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
    /* Burgundy lettering, like vinyl on the balloon, with a soft light edge so it sits on the surface */
    .txt {
      position: relative; font-family: var(--font-display); font-style: italic; font-weight: 500; line-height: 1.08;
      letter-spacing: .01em; color: #8e1330; overflow-wrap: anywhere;
      text-shadow: 0 1px 1px rgba(255, 255, 255, .3);
      transform: translateY(-4%);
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
    const base = this.width() / 5.2;
    return Math.round(n > 12 ? base * 0.7 : n > 7 ? base * 0.85 : base);
  });
}
