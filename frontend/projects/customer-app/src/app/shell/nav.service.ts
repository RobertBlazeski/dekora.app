import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { TranslationService } from '../i18n/translation.service';

const TABS = ['', 'shop', 'build', 'decorations', 'mine'];

/** Where the visitor is, how they got there (forward, back, another tab), and the way back. */
@Injectable({ providedIn: 'root' })
export class NavService {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly translation = inject(TranslationService);
  private depth = 0;
  readonly url = toSignal(this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)), { initialValue: this.router.url });
  /** "" for home, "shop", "product/…" */
  readonly path = computed(() => pathOf(this.url()));
  readonly page = computed(() => this.path().split('/')[0]);
  /** Pages with their own bar at the bottom, or that need the whole screen. */
  readonly full = computed(() => ['product', 'cart', 'checkout', 'build', 'decor-designer', 'order-confirmed', 'login', 'signup', 'forgot-password', 'reset-password'].includes(this.page()));
  readonly tab = computed(() => {
    const p = this.page();
    if (['product', 'cart', 'checkout'].includes(p)) return 'shop';
    if (p === 'decor-designer') return 'decorations';
    if (['wishlist', 'profile', 'track', 'login', 'signup', 'faq', 'terms', 'privacy', 'refund-policy', 'order-confirmed'].includes(p)) return 'mine';
    return p;
  });
  readonly searching = signal(false);

  constructor() {
    this.router.events.pipe(filter((e): e is NavigationStart => e instanceof NavigationStart)).subscribe((e) => {
      if (!this.browser) return;
      const from = pathOf(this.router.url), to = pathOf(e.url), back = e.navigationTrigger === 'popstate';
      this.depth = Math.max(0, this.depth + (back ? -1 : 1));
      this.doc.documentElement.dataset['go'] = back ? 'back' : TABS.includes(from) && TABS.includes(to) ? 'tab' : 'on';
      this.searching.set(false);
    });
  }
  link(...p: (string | number)[]): (string | number)[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  /** One step back, or to the page this one hangs under when it was opened from a link. */
  back(): void {
    if (this.browser && this.depth > 1) history.back();
    else void this.router.navigate(this.link(...(this.tab() ? [this.tab() === this.page() ? '' : this.tab()] : [])).filter((x) => x !== ''));
  }
}
const pathOf = (u: string) => u.split(/[?#]/)[0].split('/').filter(Boolean).slice(1).join('/');
