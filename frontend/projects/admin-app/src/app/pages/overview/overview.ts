import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AnalyticsOverview,
  CategorySales,
  DailyMetric,
  DailySales,
  OrderQuality,
  OrderSummary,
  ProductListItem,
  ShopSettings,
  TopProduct,
  resolveAssetUrl,
} from '@dekora/shared';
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

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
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
  protected readonly today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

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
    const d = this.weekDelta();
    return [
      { label: 'Sales today', value: o ? fmt(o.salesToday) + ' ден' : '—', sub: 'without delivery fees', accent: true },
      { label: 'This week', value: fmt(this.thisWeek()) + ' ден', sub: d === null ? 'last 7 days' : `${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}% vs last week`, accent: false },
      { label: 'Orders to ship', value: String(this.toShip()), sub: 'new + in the making', accent: this.toShip() > 0 },
      { label: 'Visitors today', value: o ? fmt(o.visitorsToday) : '—', sub: 'people on the shop', accent: false },
      { label: 'Visitors who order', value: this.conversion() + '%', sub: 'last 7 days', accent: false },
      { label: 'Average order', value: o ? fmt(o.averageOrderValue) + ' ден' : '—', sub: 'all time', accent: false },
      { label: 'Customers', value: o ? fmt(o.totalCustomers) : '—', sub: 'with an account', accent: false },
      { label: 'Instagram DM taps', value: this.dmLeads() === null ? '—' : fmt(this.dmLeads()!), sub: 'last 7 days, from product pages', accent: false },
    ];
  });

  // ---------- Needs attention ----------
  protected readonly attention = computed(() => {
    const os = this.orders();
    return [
      { text: "New orders you haven't opened", n: this.notifications.unviewedCount(), to: '/orders', q: { tab: 'new' } as Record<string, string> | null, pulse: true },
      { text: 'Orders that need a confirmation call', n: os.filter((o) => o.status === 'PendingConfirmation').length, to: '/orders', q: { tab: 'new' }, pulse: false },
      { text: 'Orders to hand to ELS Kargo', n: os.filter((o) => o.status === 'Preparing' && !o.isTetovo).length, to: '/orders', q: { tab: 'wrapping' }, pulse: false },
      { text: 'Tetovo pickups to arrange (call them)', n: os.filter((o) => o.isTetovo && ['PendingConfirmation', 'Confirmed', 'Preparing'].includes(o.status)).length, to: '/orders', q: { filter: 'tetovo' }, pulse: false },
      { text: 'Products sold out', n: this.products().filter((p) => p.soldOut).length, to: '/products', q: null, pulse: false },
      { text: 'Reviews waiting for approval', n: this.reviewsWaiting(), to: '/reviews', q: null, pulse: this.reviewsWaiting() > 0 },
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

  constructor() {
    this.analytics.getOverview().subscribe({ next: (o) => this.overview.set(o), error: () => {} });
    this.analytics.getQuality(28).subscribe({ next: (q) => this.quality.set(q), error: () => {} });
    this.analytics.getSalesPerDay('30d').subscribe({ next: (d) => this.sales30.set(d), error: () => {} });
    this.analytics.getDaily('30d').subscribe({ next: (d) => this.metrics.set(d), error: () => {} });
    inject(OrdersApi).getAll().subscribe({ next: (o) => this.orders.set(o), error: () => {} });
    inject(ProductsApi).getAll().subscribe({ next: (p) => this.products.set(p), error: () => {} });
    inject(ReviewsApi).getStats().subscribe({ next: (s) => this.reviewsWaiting.set(s.waiting ?? 0), error: () => {} });
    this.settingsApi.dmLeadCount(7).subscribe({ next: (n) => this.dmLeads.set(n), error: () => {} });
    this.settingsApi.get().subscribe({ next: (s) => this.shop.set(s), error: () => {} });
    effect(() => {
      const r = this.range();
      this.analytics.getSalesByCategory(r).subscribe({ next: (c) => this.byCategory.set(c), error: () => {} });
      this.analytics.getTopProducts(r, 5).subscribe({ next: (t) => this.top.set(t), error: () => {} });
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
