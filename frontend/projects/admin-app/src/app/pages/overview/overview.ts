import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AnalyticsOverview,
  CategorySales,
  DailyMetric,
  DailySales,
  OrderSummary,
  ProductListItem,
  TopProduct,
  resolveAssetUrl,
} from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { AnalyticsApi } from '../../core/api/analytics.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ProductsApi } from '../../core/api/products.api';
import { AuthService } from '../../core/auth/auth.service';
import { OrderNotifications } from '../../core/orders/order-notifications.service';

type Metric = 'sales' | 'orders' | 'visitors';
type Range = '7d' | '30d';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** Overview (prototype AdminDash.dc.html) — absorbs the old Analytics page. */
@Component({
  selector: 'app-overview',
  imports: [RouterLink],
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
    ];
  });

  // ---------- Needs attention ----------
  protected readonly attention = computed(() => {
    const os = this.orders();
    return [
      { text: "New orders you haven't opened", n: this.notifications.unviewedCount(), q: { tab: 'new' }, pulse: true },
      { text: 'Orders that need a confirmation call', n: os.filter((o) => o.status === 'PendingConfirmation').length, q: { tab: 'new' }, pulse: false },
      { text: 'Orders to hand to ELS Kargo', n: os.filter((o) => o.status === 'Preparing' && !o.isTetovo).length, q: { tab: 'wrapping' }, pulse: false },
      { text: 'Tetovo pickups to arrange (call them)', n: os.filter((o) => o.isTetovo && ['PendingConfirmation', 'Confirmed', 'Preparing'].includes(o.status)).length, q: { filter: 'tetovo' }, pulse: false },
      { text: 'Products sold out', n: this.products().filter((p) => p.soldOut).length, q: null, pulse: false },
    ];
  });

  // ---------- Chart ----------
  protected readonly bars = computed(() => {
    const days = this.range() === '7d' ? 7 : 30;
    const sales = new Map(this.sales30().map((d) => [d.date.slice(0, 10), d]));
    const vis = new Map(this.metrics().map((d) => [d.date.slice(0, 10), d]));
    const out: { key: string; label: string; value: number; today: boolean }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const s = sales.get(key);
      const m = vis.get(key);
      const value = this.metric() === 'sales' ? s?.revenue ?? 0 : this.metric() === 'orders' ? s?.orderCount ?? 0 : m?.visitorCount ?? 0;
      out.push({
        key,
        label: days === 7 ? dt.toLocaleDateString('en-GB', { weekday: 'short' }) : i % 5 === 0 ? String(dt.getDate()) : '',
        value,
        today: i === 0,
      });
    }
    return out;
  });
  protected readonly maxBar = computed(() => Math.max(1, ...this.bars().map((b) => b.value)));
  protected readonly chartTotal = computed(() => {
    const t = this.bars().reduce((s, b) => s + b.value, 0);
    return this.metric() === 'sales' ? fmt(t) + ' ден' : fmt(t);
  });

  protected readonly maxCat = computed(() => Math.max(1, ...this.byCategory().map((c) => c.revenue)));

  constructor() {
    this.analytics.getOverview().subscribe({ next: (o) => this.overview.set(o), error: () => {} });
    this.analytics.getSalesPerDay('30d').subscribe({ next: (d) => this.sales30.set(d), error: () => {} });
    this.analytics.getDaily('30d').subscribe({ next: (d) => this.metrics.set(d), error: () => {} });
    inject(OrdersApi).getAll().subscribe({ next: (o) => this.orders.set(o), error: () => {} });
    inject(ProductsApi).getAll().subscribe({ next: (p) => this.products.set(p), error: () => {} });
    effect(() => {
      const r = this.range();
      this.analytics.getSalesByCategory(r).subscribe({ next: (c) => this.byCategory.set(c), error: () => {} });
      this.analytics.getTopProducts(r, 5).subscribe({ next: (t) => this.top.set(t), error: () => {} });
    });
  }

  protected setMetric(m: Metric): void {
    this.metric.set(m);
    this.chartKey.update((k) => k + 1);
  }
  protected setRange(r: Range): void {
    this.range.set(r);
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
