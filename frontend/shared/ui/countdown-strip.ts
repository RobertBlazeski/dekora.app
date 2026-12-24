import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectCountdown } from './countdown';
import { SeasonFx } from './season-fx';
import { splitLink } from './misc';

/**
 * Burgundy top strip (Home): message + pill with live `Dd HH:MM:SS`.
 * No end date ⇒ no clock (a countdown that restarts would not be honest). Tappable when a link is set.
 */
@Component({
  selector: 'dk-countdown-strip',
  imports: [RouterLink, SeasonFx],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (link(); as l) {
      @if (isExternal(l)) {
        <a class="strip" [href]="l">
          <dk-season-fx /><span class="msg">{{ message() }}</span>
          @if (hasClock()) {
            <span class="pill">{{ clock() }}</span>
          }
        </a>
      } @else {
        <a class="strip" [routerLink]="splitLink(l).path" [queryParams]="splitLink(l).query">
          <dk-season-fx /><span class="msg">{{ message() }}</span>
          @if (hasClock()) {
            <span class="pill">{{ clock() }}</span>
          }
        </a>
      }
    } @else {
      <div class="strip">
        <dk-season-fx /><span class="msg">{{ message() }}</span>
        @if (hasClock()) {
          <span class="pill">{{ clock() }}</span>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .strip {
      position: relative; overflow: hidden;
      background: #8E1330; color: #F7F1EA; padding: 9px 14px;
      display: flex; align-items: center; justify-content: center; gap: 10px;
      font-size: 13px; text-decoration: none; min-height: 40px; text-align: center;
    }
    a.strip:hover { color: #F7F1EA; background: #7d102a; }
    .msg, .pill { position: relative; }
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
  /** The word after the number of days ("дена", "days", "ditë"). */
  readonly daysWord = input('d');
  protected readonly hasClock = computed(() => this.showCountdown() && !!this.endsAt() && !this.cd().done);
  /** "52 дена 14:54" while days are left, then "14:54:11". */
  protected readonly clock = computed(() => {
    const c = this.cd();
    return c.days > 0 ? `${c.days} ${this.daysWord()} ${c.hours}:${c.minutes}` : `${c.hours}:${c.minutes}:${c.seconds}`;
  });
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
