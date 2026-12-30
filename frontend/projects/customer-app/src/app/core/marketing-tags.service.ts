import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ShopSettingsStore } from './shop-settings.store';

/** The visitor's own choice about measuring/ad cookies: 'yes' or 'no' (nothing = not asked yet). */
export const CONSENT_KEY = 'dekora.consent';

export interface TrackedItem {
  id: string;
  name: string;
  price: number;
  quantity?: number;
}

type Win = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { q?: unknown[]; loaded?: boolean } };

/**
 * Google Analytics 4 and the Meta Pixel, when the owner has entered their IDs in Settings ›
 * Instagram & ads. Only loaded in the browser, and only after the visitor chose "Accept" in the
 * banner (Accept and Decline are equal buttons; the footer's "Cookies" link asks again). Page views
 * are sent on every navigation (the shop is a single-page app).
 */
@Injectable({ providedIn: 'root' })
export class MarketingTagsService {
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly shop = inject(ShopSettingsStore);
  private readonly router = inject(Router);
  readonly choice = signal<'yes' | 'no' | null>(null);
  readonly consented = computed(() => this.choice() === 'yes');
  /** The footer's "Cookies" link opens the banner again. */
  readonly asking = signal(false);
  private gaLoaded = false;
  private pixelLoaded = false;

  init(): void {
    if (!this.isBrowser) return;
    try {
      const v = localStorage.getItem(CONSENT_KEY);
      this.choice.set(v === 'yes' || v === 'no' ? v : null);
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
    let last = '';
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const w = this.win();
      if (!w) return;
      // A step of „Составете свој букет“ has its own address (for Back) but is not another page.
      const page = (e as NavigationEnd).urlAfterRedirects.replace(/([?&])step=\d+&?/, '$1').replace(/[?&]$/, '');
      if (page === last) return;
      last = page;
      w.gtag?.('event', 'page_view', { page_path: (e as NavigationEnd).urlAfterRedirects });
      w.fbq?.('track', 'PageView');
    });
  }

  /** The visitor's answer in the banner. Declining after accepting stops everything from here on. */
  decide(yes: boolean): void {
    this.choice.set(yes ? 'yes' : 'no');
    this.asking.set(false);
    try {
      localStorage.setItem(CONSENT_KEY, yes ? 'yes' : 'no');
    } catch {
      /* storage blocked: asked again next visit */
    }
    if (!yes) {
      const w = this.win();
      w?.gtag?.('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied' });
      w?.fbq?.('consent', 'revoke');
    }
  }

  /**
   * A step in choosing (size, version, add-on, set), sent to both tools with the page it came
   * from. Names: select_size, version_selected, addon_added, addon_swapped, set_added.
   */
  track(name: 'select_size' | 'version_selected' | 'addon_added' | 'addon_swapped' | 'set_added' | 'bear_swiped' | 'person_added' | 'date_saved' | 'date_to_calendar' | 'build_added' | 'deck_saved' | 'build_shuffled' | 'combo_opened' | 'combo_added' | 'teddy_step' | 'bouquet_filter' | 'bouquet_pair_opened' | 'bouquet_own_opened' | 'bouquet_own_step' | 'bouquet_own_shared' | 'bouquet_own_added' | 'google_review_click', params: Record<string, string | number>): void {
    const w = this.win();
    w?.gtag?.('event', name, { currency: 'MKD', ...params });
    w?.fbq?.('trackCustom', name, params);
  }

  /** Product page or quick view opened. `list` says where (e.g. "addon"). */
  viewItem(item: TrackedItem, list?: string): void {
    const w = this.win();
    w?.gtag?.('event', 'view_item', { currency: 'MKD', value: item.price, items: [this.gaItem(item, list)] });
    w?.fbq?.('track', 'ViewContent', { content_ids: [item.id], content_name: item.name, content_type: 'product', value: item.price, currency: 'MKD' });
  }

  /** A line went into the bag. `list` = "addon" when it came from "Complete the gift". */
  addToCart(item: TrackedItem, list?: string): void {
    const w = this.win();
    w?.gtag?.('event', 'add_to_cart', { currency: 'MKD', value: item.price, items: [this.gaItem(item, list)] });
    w?.fbq?.('track', 'AddToCart', { content_ids: [item.id], content_name: item.name, content_type: 'product', value: item.price, currency: 'MKD' });
  }

  /** Checkout page opened with something in the bag. */
  beginCheckout(value: number, items: TrackedItem[]): void {
    const w = this.win();
    w?.gtag?.('event', 'begin_checkout', { currency: 'MKD', value, items: items.map((i) => this.gaItem(i)) });
    w?.fbq?.('track', 'InitiateCheckout', { content_ids: items.map((i) => i.id), num_items: items.length, value, currency: 'MKD' });
  }

  /** Instagram "message us" tap: an enquiry, never counted as a purchase. */
  instagramContact(item: TrackedItem): void {
    const w = this.win();
    w?.gtag?.('event', 'contact_instagram', { item_id: item.id, item_name: item.name, value: item.price, currency: 'MKD' });
    w?.fbq?.('track', 'Contact', { content_ids: [item.id], content_name: item.name });
  }

  /**
   * Purchase event for ads and analytics (order confirmed page). Sent once per order: a refresh
   * or coming back to the page doesn't count the order again. The order number is also the
   * event id, so Meta can match it with a server-side event later.
   */
  purchase(value: number, orderNumber: string, items: TrackedItem[] = []): void {
    if (!this.isBrowser || this.alreadySent(orderNumber)) return;
    const w = this.win();
    w?.gtag?.('event', 'purchase', { transaction_id: orderNumber, value, currency: 'MKD', items: items.map((i) => this.gaItem(i)) });
    w?.fbq?.('track', 'Purchase', { value, currency: 'MKD', content_ids: items.map((i) => i.id), content_type: 'product' }, { eventID: orderNumber });
  }

  private alreadySent(orderNumber: string): boolean {
    const key = 'dekora.purchase-sent';
    try {
      const sent: string[] = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (sent.includes(orderNumber)) return true;
      localStorage.setItem(key, JSON.stringify([...sent, orderNumber].slice(-20)));
    } catch {
      /* storage blocked: send it */
    }
    return false;
  }

  private win(): Win | null {
    return this.isBrowser && this.consented() ? (this.doc.defaultView as Win | null) : null;
  }
  private gaItem(i: TrackedItem, list?: string) {
    return { item_id: i.id, item_name: i.name, price: i.price, quantity: i.quantity ?? 1, ...(list ? { item_list_name: list } : {}) };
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
    const w = this.doc.defaultView as Win & { _fbq?: unknown };
    // Meta's own queue (fbevents.js only replays calls kept in `queue`, with `callMethod`/`loaded`/`version` set)
    type Fbq = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; push: unknown; loaded: boolean; version: string };
    if (!w.fbq) {
      const n = function (...args: unknown[]) {
        if (n.callMethod) n.callMethod(...args);
        else n.queue.push(args);
      } as Fbq;
      n.queue = [];
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      w.fbq = n as unknown as Win['fbq'];
      if (!w._fbq) w._fbq = n;
    }
    w.fbq!('init', id);
    w.fbq!('track', 'PageView');
    this.script('https://connect.facebook.net/en_US/fbevents.js');
  }

  private script(src: string): void {
    const s = this.doc.createElement('script');
    s.async = true;
    s.src = src;
    this.doc.head.appendChild(s);
  }
}
