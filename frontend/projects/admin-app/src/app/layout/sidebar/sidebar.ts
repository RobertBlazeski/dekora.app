import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { OrderNotifications } from '../../core/orders/order-notifications.service';
import { NAV_ICON_PATHS, NAV_LINKS, NavLink, canSee } from '../nav-links';

/** Owner sidebar (≥ 760px): emblem + wordmark, nav with order badge, View shop, signed-in name. */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  template: `
    <aside class="side">
      <a class="brand" routerLink="/overview" aria-label="Dekora">
        <img src="brand/dekora_emblem.svg" alt="" width="40" height="40" />
        <img src="brand/dekora_wordmark.png" alt="dekora" height="24" />
      </a>
      <nav class="nav">
        @for (l of links(); track l.path) {
          <a class="ad-nav item" [class.item--on]="isActive(l)" [routerLink]="l.path">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="icons[l.icon]" /></svg>
            {{ l.label }}
            @if (l.icon === 'orders' && notifications.unviewedCount() > 0) {
              <span class="badge">{{ notifications.unviewedCount() }}</span>
            }
          </a>
        }
      </nav>
      <div class="foot">
        <a [href]="shopUrl" target="_blank" rel="noopener">View shop →</a>
        <span class="who">Signed in as {{ auth.currentUser()?.fullName }}</span>
      </div>
    </aside>
  `,
  styles: `
    :host { display: block; }
    .side {
      position: sticky; top: 0; height: 100dvh; width: 230px; box-sizing: border-box; padding: 22px 16px;
      border-right: 1px solid #E8DCD2; display: flex; flex-direction: column; gap: 4px; background: #FBF6F1;
    }
    .brand { display: flex; align-items: center; gap: 10px; padding: 0 8px 18px; text-decoration: none; }
    .nav { display: flex; flex-direction: column; gap: 4px; }
    .item {
      display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: 12px;
      text-decoration: none; font-size: 14px; color: #2B1E21;
    }
    .item--on, .item--on:hover { background: #8E1330; color: #F7F1EA; }
    .badge {
      margin-left: auto; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: #8E1330;
      color: #F7F1EA; font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: center;
    }
    .item--on .badge { background: #F7F1EA; color: #8E1330; }
    .foot { margin-top: auto; padding: 18px 8px 0; display: flex; flex-direction: column; gap: 10px; font-size: 13px; }
    .foot a { color: #8E1330; text-decoration: none; }
    .who { color: #6E5F61; }
  `,
})
export class Sidebar {
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(OrderNotifications);
  private readonly router = inject(Router);
  protected readonly links = computed(() => NAV_LINKS.filter((l) => canSee(this.auth.access(), l.need)));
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
