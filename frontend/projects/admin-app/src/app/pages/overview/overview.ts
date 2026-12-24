import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  AnalyticsOverview,
  CategorySales,
  DailyMetric,
  DailySales,
  DashboardToday,
  TodayOrder,
  OrderQuality,
  OrderSummary,
  ProductListItem,
  ShopSettings,
  TopProduct,
  resolveAssetUrl,
} from '@dekora/shared';
import { timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalyticsApi } from '../../core/api/analytics.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ProductsApi } from '../../core/api/products.api';
import { ReviewsApi } from '../../core/api/reviews.api';
import { ShopSettingsApi } from '../../core/api/shop-settings.api';
import { AuthService } from '../../core/auth/auth.service';
import { OrderNotifications } from '../../core/orders/order-notifications.service';

type Metric = 'sales' | 'orders' | 'visitors';
type Range = '7d' | '30d';

const ic = (d: string) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  phone: ic('<path d="M5 4h3.5l1.8 4.4-2.3 1.4a11 11 0 0 0 6.2 6.2l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>'),
  pin: ic('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  box: ic('<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>'),
  ribbon: ic('<path d="M12 9c-2.5-4-7-4-6 0 .6 2.4 4 2.2 6 0zM12 9c2.5-4 7-4 6 0-.6 2.4-4 2.2-6 0z"/><path d="M10.5 10.5L8 20l2.5-1.5L12 21l1.5-2.5L16 20l-2.5-9.5"/>'),
  balloon: ic('<ellipse cx="12" cy="9" rx="5.5" ry="6.5"/><path d="M12 15.5l-1 1.5h2l-1-1.5M12 17c0 2-2 2.5-1 4.5"/>'),
  home: ic('<path d="M4 11l8-6.5 8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>'),
  truck: ic('<path d="M3 6.5h11V16H3zM14 9.5h4l3 3.5V16h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  star: ic('<path d="M12 4l2.4 5 5.4.7-4 3.7 1 5.4L12 16.3 7.2 18.8l1-5.4-4-3.7 5.4-.7z"/>'),
  tag: ic('<path d="M3.5 12.5l8-8H20v8.5l-8 8z"/><circle cx="15.5" cy="8.5" r="1.4"/>'),
};

const fmt = (n: number) => Math.round(n).toLocaleString('de-DE');
/** Short number for bar labels: 950, 1.2k, 12k. */
const short = (n: number) => (n >= 10_000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (Math.round(n / 100) / 10).toString() + 'k' : String(Math.round(n)));
/** The day in the shop's local time (toISOString would give yesterday just after midnight). */
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Overview (prototype AdminDash.dc.html) — absorbs the old Analytics page. */
@Component({
  selector: 'app-overview',
  imports: [RouterLink, DatePipe],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class Overview {
  private readonly analytics = inject(AnalyticsApi);
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(OrderNotifications);

  protected readonly overview = signal<AnalyticsOverview | null>(null);
  protected readonly sales30 = signal<DailySales[]>([]);
  protected readonly metrics = signal<DailyMetric[]>([]);
  protected readonly byCategory = signal<CategorySales[]>([]);
  protected readonly top = signal<TopProduct[]>([]);
  protected readonly orders = signal<OrderSummary[]>([]);
  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly reviewsWaiting = signal(0);
  protected readonly dmLeads = signal<number | null>(null);
  protected readonly shop = signal<ShopSettings | null>(null);
  private readonly settingsApi = inject(ShopSettingsApi);
  protected readonly saleSaving = signal(false);
  protected readonly saleState = computed(() => {
    const s = this.shop();
    if (!s?.saleEnabled) return 'off';
    const t = Date.now();
    if (s.saleStartsAt && t < Date.parse(s.saleStartsAt)) return 'scheduled';
    if (s.saleEndsAt && t >= Date.parse(s.saleEndsAt)) return 'ended';
    return 'live';
  });

  protected readonly metric = signal<Metric>('sales');
  protected readonly range = signal<Range>('7d');
  protected readonly chartKey = signal(0);

  protected readonly firstName = computed(() => (this.auth.currentUser()?.fullName ?? '').split(/\s+/)[0]);
  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  });
  protected readonly todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  // ---------- Today (one call: what to do, and the money) ----------
  protected readonly t = signal<DashboardToday | null>(null);
  private readonly sanitizer = inject(DomSanitizer);
  /** Fixed icons of our own, safe to put in the page as they are. */
  private readonly icons = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, this.sanitizer.bypassSecurityTrustHtml(v)])) as Record<keyof typeof ICONS, SafeHtml>;
  protected readonly isOwner = computed(() => this.auth.access() === 'everything');
  protected readonly isOwnerOrProducts = computed(() => this.auth.access() !== 'orders');

  protected readonly todo = computed(() => {
    const d = this.t();
    if (!d) return [];
    const rows: { key: string; n: number; title: string; sub: string; to: string; q: Record<string, string> | null; icon: SafeHtml; hot?: boolean; warn?: boolean }[] = [
      { key: 'call', n: d.toCall, title: 'Call to confirm', sub: 'New orders · call before wrapping', to: '/orders', q: { tab: 'new' }, icon: this.icons.phone, hot: true },
      { key: 'arrange', n: d.tetovoToArrange, title: 'Tetovo pickups to arrange', sub: 'Call to agree a time and place', to: '/orders', q: { tab: 'new', filter: 'tetovo' }, icon: this.icons.pin, hot: true },
      { key: 'send', n: d.sendToday, title: 'Hand to ELS today', sub: d.wrapping > d.sendToday ? `${d.wrapping} being wrapped in all` : 'Ready and due today', to: '/orders', q: { tab: 'wrapping' }, icon: this.icons.box, hot: true },
      { key: 'wrap', n: d.toWrap, title: 'Ready to wrap', sub: 'Confirmed by phone, not started yet', to: '/orders', q: { tab: 'new' }, icon: this.icons.ribbon },
      { key: 'decor', n: d.decorNew, title: 'Decoration requests', sub: 'Call them back with a price', to: '/decorations', q: null, icon: this.icons.balloon, hot: true },
      {
        key: 'pickup', n: d.readyForPickup, title: 'Waiting for pickup in Tetovo',
        sub: d.readyForPickupLong ? `${d.readyForPickupLong} waiting more than 3 days · call them` : 'Ready, they come for it',
        to: '/orders', q: { tab: 'sent', filter: 'tetovo' }, icon: this.icons.home, warn: d.readyForPickupLong > 0,
      },
      {
        key: 'way', n: d.onTheWay, title: 'On the way with ELS',
        sub: d.onTheWayLong ? `${d.onTheWayLong} for more than 7 days · check with ELS` : 'Handed over, not delivered yet',
        to: '/orders', q: { tab: 'sent' }, icon: this.icons.truck, warn: d.onTheWayLong > 0,
      },
      { key: 'reviews', n: d.reviewsWaiting, title: 'Reviews to approve', sub: 'Customers wait to see them on the shop', to: '/reviews', q: null, icon: this.icons.star },
      { key: 'sold', n: d.soldOut, title: 'Products sold out', sub: 'Back in stock? Switch them on again', to: '/products', q: null, icon: this.icons.tag },
    ];
    // Staff without access to reviews and products don't get rows they can't open.
    const a = this.auth.access();
    return rows.filter((r) => r.n > 0 && (a === 'everything' || !['reviews'].includes(r.key)) && (a !== 'orders' || r.key !== 'sold'));
  });
  /** Nothing that needs a hand (on the way with ELS alone is no work). */
  protected readonly doneAll = computed(() => !!this.t() && this.todo().every((r) => r.key === 'way' && !r.warn));
  protected readonly summary = computed(() => {
    const d = this.t();
    if (!d) return '';
    const parts: string[] = [];
    const calls = d.toCall + d.tetovoToArrange;
    if (calls) parts.push(`${calls} ${calls === 1 ? 'call' : 'calls'} to make`);
    if (d.sendToday) parts.push(`${d.sendToday} ${d.sendToday === 1 ? 'parcel' : 'parcels'} for ELS`);
    if (d.toWrap) parts.push(`${d.toWrap} to wrap`);
    if (d.decorNew) parts.push(`${d.decorNew} decoration ${d.decorNew === 1 ? 'request' : 'requests'}`);
    return parts.length ? 'Today: ' + parts.join(', ') + '.' : 'A few things to look at below.';
  });
  protected readonly weekDeltaT = computed(() => {
    const m = this.t()?.money;
    if (!m || !m.lastWeek) return null;
    return Math.round(((m.week - m.lastWeek) / m.lastWeek) * 100);
  });
  protected sparkH(v: number, all: number[]): number {
    const max = Math.max(1, ...all);
    return v ? Math.max(6, (v / max) * 100) : 3;
  }
  protected sparkDay(i: number): string {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return i === 6 ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'narrow' });
  }
  protected taskLabel(o: TodayOrder): string {
    switch (o.task) {
      case 'call':
        return 'Call to confirm';
      case 'arrange':
        return 'Call · Tetovo pickup';
      case 'wrap':
        return 'Wrap';
      case 'send':
        return o.sendBy && o.sendBy > this.t()!.date ? 'Hand to ELS by ' + this.dayName(o.sendBy) : 'Hand to ELS today';
      case 'ready':
        return 'Wrapping · ready for pickup?';
      default:
        return '';
    }
  }
  protected dayName(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  protected ago(iso: string): string {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 2) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    const days = Math.round(h / 24);
    return days === 1 ? 'yesterday' : days + ' days ago';
  }
  protected scrollToShop(e: Event): void {
    e.preventDefault();
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- KPIs ----------
  protected readonly thisWeek = computed(() => this.sumDays(this.sales30(), 0, 7));
  protected readonly lastWeek = computed(() => this.sumDays(this.sales30(), 7, 14));
  protected readonly weekDelta = computed(() => {
    const last = this.lastWeek();
    if (!last) return null;
    return Math.round(((this.thisWeek() - last) / last) * 100);
  });
  protected readonly toShip = computed(() => this.orders().filter((o) => ['PendingConfirmation', 'Confirmed', 'Preparing'].includes(o.status)).length);
  protected readonly conversion = computed(() => {
    const m = this.metrics().slice(-7);
    const v = m.reduce((s, d) => s + d.visitorCount, 0);
    const o = m.reduce((s, d) => s + d.orderCount, 0);
    return v ? Math.round((o / v) * 1000) / 10 : 0;
  });

  protected readonly kpis = computed(() => {
    const o = this.overview();
    return [
      { label: 'Visitors who order', value: this.conversion() + '%', sub: 'last 7 days', accent: false },
      { label: 'Average order', value: o ? fmt(o.averageOrderValue) + ' ден' : '—', sub: 'all time, products only', accent: false },
      { label: 'Customers', value: o ? fmt(o.totalCustomers) : '—', sub: 'with an account', accent: false },
      { label: 'Instagram DM taps', value: this.dmLeads() === null ? '—' : fmt(this.dmLeads()!), sub: 'last 7 days, from product pages', accent: false },
    ];
  });

  // ---------- Chart ----------
  protected readonly selected = signal<string | null>(null);
  private dayData(days: number, offset = 0) {
    const sales = new Map(this.sales30().map((d) => [d.date.slice(0, 10), d]));
    const vis = new Map(this.metrics().map((d) => [d.date.slice(0, 10), d]));
    const out: { key: string; label: string; long: string; sales: number; orders: number; visitors: number; today: boolean; i: number }[] = [];
    for (let i = days - 1 + offset; i >= offset; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = dayKey(dt);
      const s = sales.get(key);
      const m = vis.get(key);
      out.push({
        key,
        label: days === 7 ? dt.toLocaleDateString('en-GB', { weekday: 'short' }) : i % 5 === 0 ? String(dt.getDate()) : '',
        long: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : dt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }),
        sales: s?.revenue ?? 0,
        orders: s?.orderCount ?? 0,
        visitors: m?.visitorCount ?? 0,
        today: i === 0,
        i,
      });
    }
    return out;
  }
  private valueOf(d: { sales: number; orders: number; visitors: number }): number {
    const m = this.metric();
    return m === 'sales' ? d.sales : m === 'orders' ? d.orders : d.visitors;
  }
  protected readonly bars = computed(() =>
    this.dayData(this.range() === '7d' ? 7 : 30).map((d) => {
      const value = this.valueOf(d);
      return { ...d, value, short: this.metric() === 'sales' ? short(value) : String(value) };
    }),
  );
  protected readonly maxBar = computed(() => Math.max(1, ...this.bars().map((b) => b.value)));
  protected readonly chartTotal = computed(() => {
    const t = this.bars().reduce((s, b) => s + b.value, 0);
    return this.metric() === 'sales' ? fmt(t) + ' ден' : fmt(t);
  });
  /** Change against the 7 days before (only for the 7-day view: we load 30 days). */
  protected readonly chartDelta = computed(() => {
    if (this.range() !== '7d') return null;
    const now = this.bars().reduce((s, b) => s + b.value, 0);
    const before = this.dayData(7, 7).reduce((s, d) => s + this.valueOf(d), 0);
    if (!before) return null;
    return Math.round(((now - before) / before) * 100);
  });
  /** The tapped day (today until one is tapped), with all three numbers. */
  protected readonly day = computed(() => {
    const bs = this.bars();
    const d = bs.find((b) => b.key === this.selected()) ?? bs[bs.length - 1];
    if (!d) return null;
    return { ...d, avg: d.orders ? Math.round(d.sales / d.orders) : 0 };
  });
  protected readonly bestDay = computed(() => {
    const bs = this.bars().filter((b) => b.value > 0);
    if (!bs.length) return null;
    return bs.reduce((a, b) => (b.value > a.value ? b : a));
  });
  protected pick(key: string): void {
    this.selected.set(this.selected() === key ? null : key);
  }

  // ---------- Order quality (last 28 days vs the 28 before) ----------
  protected readonly quality = signal<OrderQuality | null>(null);
  protected readonly qualityRows = computed(() => {
    const q = this.quality();
    if (!q) return [];
    const c = q.current;
    const p = q.previous;
    const row = (label: string, now: number, before: number, show: (n: number) => string, hint: string, lowerIsBetter = false) => {
      const d = before ? Math.round(((now - before) / before) * 100) : null;
      return { label, value: show(now), before: show(before), delta: d, good: d === null ? null : lowerIsBetter ? d <= 0 : d >= 0, hint };
    };
    return [
      row('Average order', c.averageOrder, p.averageOrder, (n) => fmt(n) + ' ден', 'products only, without delivery'),
      row('Items per order', c.itemsPerOrder, p.itemsPerOrder, (n) => n.toFixed(1), 'pieces in one order'),
      row('Orders with an add-on', c.addonSharePercent, p.addonSharePercent, (n) => n.toFixed(0) + '%', 'a teddy, chocolates… added'),
      row('Orders per 100 visits', c.ordersPer100Visits, p.ordersPer100Visits, (n) => n.toFixed(1), fmt(c.visits) + ' visits'),
      row('Cancelled', c.cancelled, p.cancelled, (n) => String(n), 'before it was sent', true),
      row('Refused at the door', c.refused, p.refused, (n) => String(n), 'cancelled after it was sent', true),
    ];
  });
  protected readonly sizeShares = computed(() => {
    const s = this.quality()?.current.sizes ?? [];
    const total = s.reduce((a, x) => a + x.count, 0);
    return total ? s.map((x) => ({ size: x.size, pct: Math.round((x.count / total) * 100) })) : [];
  });

  protected readonly maxCat = computed(() => Math.max(1, ...this.byCategory().map((c) => c.revenue)));

  /** The rest of the page waits for "За денес" (or 2 seconds), so the list to work from comes first. */
  private readonly restReady = signal(false);
  private static readonly CACHE = 'dekora.admin.today';

  constructor() {
    // The last known list shows at once; the fresh one replaces it a moment later.
    try {
      const cached = sessionStorage.getItem(Overview.CACHE);
      if (cached) this.t.set(JSON.parse(cached));
    } catch {}
    this.loadToday();
    const poll = setInterval(() => this.loadToday(), 60_000);
    const fallback = setTimeout(() => this.restReady.set(true), 2000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(poll);
      clearTimeout(fallback);
    });
    if (!this.isOwner()) return;
    const orders = inject(OrdersApi);
    const products = inject(ProductsApi);
    const reviews = inject(ReviewsApi);
    let started = false;
    effect(() => {
      if (!this.restReady() || started) return;
      started = true;
      untracked(() => {
        this.analytics.getOverview().subscribe({ next: (o) => this.overview.set(o), error: () => {} });
        this.analytics.getQuality(28).subscribe({ next: (q) => this.quality.set(q), error: () => {} });
        this.analytics.getSalesPerDay('30d').subscribe({ next: (d) => this.sales30.set(d), error: () => {} });
        this.analytics.getDaily('30d').subscribe({ next: (d) => this.metrics.set(d), error: () => {} });
        orders.getAll().subscribe({ next: (o) => this.orders.set(o), error: () => {} });
        products.getAll().subscribe({ next: (p) => this.products.set(p), error: () => {} });
        reviews.getStats().subscribe({ next: (s) => this.reviewsWaiting.set(s.waiting ?? 0), error: () => {} });
        this.settingsApi.dmLeadCount(7).subscribe({ next: (n) => this.dmLeads.set(n), error: () => {} });
        this.settingsApi.get().subscribe({ next: (s) => this.shop.set(s), error: () => {} });
      });
    });
    effect(() => {
      if (!this.restReady()) return;
      const r = this.range();
      untracked(() => {
        this.analytics.getSalesByCategory(r).subscribe({ next: (c) => this.byCategory.set(c), error: () => {} });
        this.analytics.getTopProducts(r, 5).subscribe({ next: (t) => this.top.set(t), error: () => {} });
      });
    });
  }

  /** "За денес" didn't come back (no connection, server restarting): say so with a retry, never an endless grey box. */
  protected readonly todayFailed = signal(false);
  protected readonly todayLoading = signal(false);

  protected loadToday(): void {
    if (this.todayLoading()) return;
    this.todayLoading.set(true);
    this.analytics.today().pipe(timeout(20_000)).subscribe({
      next: (d) => {
        this.todayLoading.set(false);
        this.todayFailed.set(false);
        this.t.set(d);
        this.restReady.set(true);
        try {
          sessionStorage.setItem(Overview.CACHE, JSON.stringify(d));
        } catch {}
      },
      error: () => {
        this.todayLoading.set(false);
        this.todayFailed.set(true);
        this.restReady.set(true);
      },
    });
  }

  /** Sale on/off straight from the Overview card. */
  protected toggleSale(): void {
    const s = this.shop();
    if (!s || this.saleSaving()) return;
    const next = { ...s, saleEnabled: !s.saleEnabled };
    if (next.saleEnabled && !next.saleName.trim()) return; // needs a name: set it up in Storefront first
    this.shop.set(next);
    this.saleSaving.set(true);
    this.settingsApi.update(next).subscribe({
      next: (saved) => {
        this.shop.set(saved);
        this.saleSaving.set(false);
      },
      error: () => {
        this.shop.set(s);
        this.saleSaving.set(false);
      },
    });
  }

  protected setMetric(m: Metric): void {
    this.metric.set(m);
    this.chartKey.update((k) => k + 1);
  }
  protected setRange(r: Range): void {
    this.range.set(r);
    this.selected.set(null);
    this.chartKey.update((k) => k + 1);
  }
  protected fmt(n: number): string {
    return fmt(n);
  }
  protected productImage(id: string): string | null {
    const p = this.products().find((x) => x.id === id);
    return resolveAssetUrl(environment.apiUrl, p?.primaryImageUrl ?? null);
  }
  private sumDays(list: DailySales[], fromAgo: number, toAgo: number): number {
    const now = new Date();
    return list
      .filter((d) => {
        const ago = Math.floor((now.getTime() - new Date(d.date).getTime()) / 86_400_000);
        return ago >= fromAgo && ago < toAgo;
      })
      .reduce((s, d) => s + d.revenue, 0);
  }
}
