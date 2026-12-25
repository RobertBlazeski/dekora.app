import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A satin ribbon that runs across and ties itself in a bow when something is complete (a set, an order). */
@Component({
  selector: 'dk-tied-ribbon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class.tied]': 'tied()' },
  template: `
    <span class="tb tb--l"></span><span class="tb tb--r"></span>
    <svg viewBox="0 0 96 60">
      <g class="t"><path d="M45 30C39 42 33 48 24 57l9-1 4 4c4-11 8-19 11-30zM51 30c6 12 12 18 21 27l-9-1-4 4c-4-11-8-19-11-30z" fill="#7a0f28" /></g>
      <path class="l" d="M48 28C38 8 12 0 8 14c-3 13 22 22 40 14z" fill="#a51c3c" /><path class="r" d="M48 28C58 8 84 0 88 14c3 13-22 22-40 14z" fill="#8e1330" />
      <path class="l" d="M44 25C34 14 20 9 16 14c-2 7 14 13 28 11z" fill="#6b0e24" opacity=".55" /><path class="r" d="M52 25c10-11 24-16 28-11 2 7-14 13-28 11z" fill="#5a0b1e" opacity=".55" />
      <rect class="k" x="40" y="20" width="16" height="15" rx="5" fill="#b52a4a" />
    </svg>
  `,
  styles: `
    :host { position: relative; display: block; height: 34px; }
    .tb { position: absolute; top: 12px; width: 50%; height: 11px; background: linear-gradient(#b52a4a, #8e1330 45%, #73102a); transform: scaleX(0); transition: transform .32s cubic-bezier(.6,0,.2,1); }
    .tb--l { left: 0; transform-origin: 0 50%; border-radius: 3px 0 0 3px; }
    .tb--r { right: 0; transform-origin: 100% 50%; border-radius: 0 3px 3px 0; }
    svg { position: absolute; left: 50%; top: -9px; width: 74px; margin-left: -37px; overflow: visible; filter: drop-shadow(0 3px 3px rgba(61,10,24,.22)); }
    svg * { transform-box: fill-box; }
    .l, .r, .k, .t { transform: scale(0); transition: transform .18s ease-in; }
    .l { transform-origin: 100% 75%; } .r { transform-origin: 0 75%; } .k { transform-origin: 50% 50%; } .t { transform-origin: 50% 0; }
    :host(.tied) .tb { transform: none; }
    :host(.tied) .l, :host(.tied) .r { transform: none; transition: transform .42s .28s cubic-bezier(.3,1.6,.5,1); }
    :host(.tied) .r { transition-delay: .33s; }
    :host(.tied) .k { transform: none; transition: transform .25s .24s cubic-bezier(.3,1.6,.5,1); }
    :host(.tied) .t { transform: none; transition: transform .3s .42s cubic-bezier(.2,.8,.2,1); }
    @media (prefers-reduced-motion: reduce) { .tb, .l, .r, .k, .t, :host(.tied) .tb, :host(.tied) .l, :host(.tied) .r, :host(.tied) .k, :host(.tied) .t { transition: none; } }
  `,
})
export class TiedRibbon {
  readonly tied = input(false);
}
