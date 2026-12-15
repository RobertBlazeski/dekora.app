import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OrderNotifications } from '../../core/orders/order-notifications.service';
import { AuthService } from '../../core/auth/auth.service';
import { NAV_ICON_PATHS, NAV_LINKS, NavLink, canSee } from '../nav-links';

/** Phone (< 760px): small top bar (wordmark + View shop) and the sticky bottom tab bar. */
@Component({
  selector: 'app-topbar',
  imports: [RouterLink],
  template: `
    <div class="top">
      <img src="brand/dekora_wordmark.png" alt="dekora" height="22" />
      <a [href]="shopUrl" target="_blank" rel="noopener">View shop →</a>
    </div>
    <nav class="tabs" aria-label="Sections">
      @for (l of links(); track l.path) {
        <a class="tab" [class.tab--on]="isActive(l)" [routerLink]="l.path" [attr.aria-current]="isActive(l) ? 'page' : null">
          <span class="ic">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="icons[l.icon]" /></svg>
            @if (l.icon === 'orders' && notifications.unviewedCount() > 0) {
              <span class="dot ad-pulse"></span>
            }
          </span>
          {{ l.short }}
        </a>
      }
    </nav>
  `,
  styles: `
    :host { display: contents; }
    .top { display: none; }
    .tabs { display: none; }
    @media (max-width: 760px) {
      .top {
        display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 4px;
      }
      .top a { font-size: 14px; color: #8E1330; text-decoration: none; min-height: 40px; display: flex; align-items: center; }
      .tabs {
        display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 50;
        background: rgba(251,246,241,.96); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        border-top: 1px solid #E8DCD2; padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
      }
      .tab {
        flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 52px;
        justify-content: center; border-radius: 12px; text-decoration: none; font-size: 11px; color: #4E4042;
        transition: background .2s, color .2s;
      }
      .tab--on { background: #F3E3DE; color: #8E1330; font-weight: 600; }
      .ic { position: relative; display: flex; }
      .dot { position: absolute; top: -2px; right: -4px; width: 8px; height: 8px; border-radius: 4px; background: #8E1330; }
    }
  `,
})
export class Topbar {
  protected readonly notifications = inject(OrderNotifications);
  private readonly router = inject(Router);
  private readonly authSvc = inject(AuthService);
  protected readonly links = computed(() => NAV_LINKS.filter((l) => canSee(this.authSvc.access(), l.need)));
  protected readonly icons = NAV_ICON_PATHS;
  protected readonly shopUrl = environment.shopUrl;
  private readonly url = toSignal(
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  private readonly path = computed(() => this.url().split('?')[0]);
  protected isActive(l: NavLink): boolean {
    const p = this.path();
    return [l.path, ...(l.also ?? [])].some((x) => p === x || p.startsWith(x + '/'));
  }
}
