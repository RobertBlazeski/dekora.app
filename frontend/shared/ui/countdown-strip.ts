import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectCountdown } from './countdown';
import { splitLink } from './misc';

/**
 * Burgundy top strip (Home): message + pill with live `Dd HH:MM:SS`.
 * No end date ⇒ the countdown restarts every 24h (rolling). Tappable when a link is set.
 */
@Component({
  selector: 'dk-countdown-strip',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (link(); as l) {
      @if (isExternal(l)) {
        <a class="strip" [href]="l">
          <span class="msg">{{ message() }}</span>
          @if (showCountdown()) {
            <span class="pill">{{ cd().label }}</span>
          }
        </a>
      } @else {
        <a class="strip" [routerLink]="splitLink(l).path" [queryParams]="splitLink(l).query">
          <span class="msg">{{ message() }}</span>
          @if (showCountdown()) {
            <span class="pill">{{ cd().label }}</span>
          }
        </a>
      }
    } @else {
      <div class="strip">
        <span class="msg">{{ message() }}</span>
        @if (showCountdown()) {
          <span class="pill">{{ cd().label }}</span>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .strip {
      background: #8E1330; color: #F7F1EA; padding: 9px 14px;
      display: flex; align-items: center; justify-content: center; gap: 10px;
      font-size: 13px; text-decoration: none; min-height: 40px; text-align: center;
    }
    a.strip:hover { color: #F7F1EA; background: #7d102a; }
    .msg { min-width: 0; }
    .pill {
      flex: none; background: rgba(247,241,234,.16); border-radius: 999px; padding: 3px 10px;
      font-variant-numeric: tabular-nums; letter-spacing: .04em;
    }
  `,
})
export class CountdownStrip {
  readonly message = input.required<string>();
  readonly endsAt = input<string | null | undefined>(null);
  readonly cycleAnchor = input<string | null | undefined>(null);
  readonly showCountdown = input(true);
  /** Internal route (string/array) or absolute URL. */
  readonly link = input<string | null | undefined>(null);
  protected readonly splitLink = splitLink;

  protected readonly cd = injectCountdown(
    () => this.endsAt(),
    () => this.cycleAnchor(),
  );

  protected isExternal(l: string): boolean {
    return /^https?:\/\//.test(l);
  }
}
