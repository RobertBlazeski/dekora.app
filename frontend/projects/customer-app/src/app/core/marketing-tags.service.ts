import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ShopSettingsStore } from './shop-settings.store';

export const CONSENT_KEY = 'dekora.consent-acknowledged';

type Win = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { q?: unknown[]; loaded?: boolean } };

/**
 * Google Analytics 4 and the Meta Pixel, when the owner has entered their IDs in Settings ›
 * Instagram & ads. Only loaded in the browser, and only after the visitor has accepted the
 * notice banner. Page views are sent on every navigation (the shop is a single-page app).
 */
@Injectable({ providedIn: 'root' })
export class MarketingTagsService {
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly shop = inject(ShopSettingsStore);
  private readonly router = inject(Router);
  readonly consented = signal(false);
  private gaLoaded = false;
  private pixelLoaded = false;

  init(): void {
    if (!this.isBrowser) return;
    try {
      this.consented.set(!!localStorage.getItem(CONSENT_KEY));
    } catch {
      /* storage blocked: stay without trackers */
    }
    effect(
      () => {
        const s = this.shop.settings();
        if (!s || !this.consented()) return;
        if (s.googleAnalyticsId && !this.gaLoaded) this.loadGa(s.googleAnalyticsId);
        if (s.metaPixelId && !this.pixelLoaded) this.loadPixel(s.metaPixelId);
      },
    );
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const w = this.doc.defaultView as Win;
      w.gtag?.('event', 'page_view', { page_path: (e as NavigationEnd).urlAfterRedirects });
      w.fbq?.('track', 'PageView');
    });
  }

  /** Called when the visitor accepts the banner. */
  accept(): void {
    this.consented.set(true);
  }

  /** Purchase event for ads and analytics (order confirmed page). */
  purchase(value: number, orderNumber: string): void {
    const w = this.doc.defaultView as Win | null;
    w?.gtag?.('event', 'purchase', { transaction_id: orderNumber, value, currency: 'MKD' });
    w?.fbq?.('track', 'Purchase', { value, currency: 'MKD' });
  }

  private loadGa(id: string): void {
    if (!/^G-[A-Z0-9]+$/i.test(id)) return;
    this.gaLoaded = true;
    const w = this.doc.defaultView as Win;
    w.dataLayer = w.dataLayer || [];
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    w.gtag('js', new Date());
    w.gtag('config', id, { send_page_view: true });
    this.script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
  }

  private loadPixel(id: string): void {
    if (!/^\d{6,20}$/.test(id)) return;
    this.pixelLoaded = true;
    const w = this.doc.defaultView as Win;
    const fbq = function (...args: unknown[]) {
      (fbq.q = fbq.q || []).push(args);
    } as Win['fbq'] & { q?: unknown[] };
    w.fbq = fbq;
    fbq!('init', id);
    fbq!('track', 'PageView');
    this.script('https://connect.facebook.net/en_US/fbevents.js');
  }

  private script(src: string): void {
    const s = this.doc.createElement('script');
    s.async = true;
    s.src = src;
    this.doc.head.appendChild(s);
  }
}
