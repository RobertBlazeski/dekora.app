import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  CreateManualOrderRequest,
  DeliveryCity,
  Order,
  OrderItem,
  OrderStatus,
  OrderSummary,
  PaymentMethod,
  ProductListItem,
  resolveAssetUrl,
} from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { OwnPicture } from '../../components/own-picture';
import { DeliveryCitiesApi } from '../../core/api/delivery-cities.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ProductsApi } from '../../core/api/products.api';
import { OrderNotifications } from '../../core/orders/order-notifications.service';

type Tab = 'today' | 'all' | 'new' | 'wrapping' | 'sent' | 'delivered' | 'cancelled';
type Filter = 'asap' | 'date' | 'office' | 'tetovo';

const TAB_STATUSES: Record<Tab, OrderStatus[]> = {
  today: ['PendingConfirmation', 'Confirmed', 'Preparing', 'Shipped', 'Delivered'],
  all: ['PendingConfirmation', 'Confirmed', 'Preparing', 'Shipped', 'Delivered'],
  new: ['PendingConfirmation', 'Confirmed'],
  wrapping: ['Preparing'],
  sent: ['Shipped'],
  delivered: ['Delivered'],
  cancelled: ['Cancelled'],
};

interface ManualLine {
  productId: string;
  productName: string;
  imageUrl: string | null;
  quantity: number;
  selectedSize: string | null;
  availableSizes: string[];
  /** Size name → what it holds (e.g. "15 рози"). */
  sizeDetails: Record<string, string>;
  lettering: string;
  card: string;
}

interface ParsedText {
  lettering: string | null;
  letteringOn: 'ribbon' | 'balloon';
  card: string | null;
  note: string | null;
}

function emptyForm() {
  return {
    customerName: '',
    phone: '',
    email: '',
    deliveryCity: '',
    deliveryAddress: '',
    note: '',
    source: 'Instagram DM',
    delivery: 'asap' as 'asap' | 'date' | 'tetovo',
    date: '',
    paymentMethod: 'PayAtDelivery' as PaymentMethod,
    initialStatus: 'PendingConfirmation' as OrderStatus,
  };
}

/** Orders (prototype AdminOrdersDesk.dc.html). */
@Component({
  selector: 'app-orders',
  imports: [OwnPicture, DatePipe, FormsModule],
  templateUrl: './orders.html',
  styleUrl: './orders.scss',
})
export class Orders {
  private readonly api = inject(OrdersApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly citiesApi = inject(DeliveryCitiesApi);
  private readonly notifications = inject(OrderNotifications);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly tabs: { key: Tab; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'all', label: 'All' },
    { key: 'new', label: 'New' },
    { key: 'wrapping', label: 'In the making' },
    { key: 'sent', label: 'Sent / ready' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'cancelled', label: 'Cancelled' },
  ];
  protected readonly filters: { key: Filter; label: string }[] = [
    { key: 'asap', label: 'ASAP' },
    { key: 'date', label: 'Preferred date' },
    { key: 'office', label: 'ELS office pickup' },
    { key: 'tetovo', label: 'Tetovo pickup' },
  ];

  protected readonly all = signal<OrderSummary[]>([]);
  protected readonly tab = signal<Tab>((this.route.snapshot.queryParamMap.get('tab') as Tab) || 'all');
  protected readonly filter = signal<Filter | null>((this.route.snapshot.queryParamMap.get('filter') as Filter) || null);
  protected readonly search = signal('');

  protected readonly counts = computed(() => {
    const c = {} as Record<Tab, number>;
    for (const t of this.tabs) c[t.key] = this.all().filter((o) => this.inTab(o, t.key)).length;
    return c;
  });
  protected readonly list = computed(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.filter();
    return this.all().filter((o) => {
      if (!this.inTab(o, this.tab())) return false;
      if (f === 'tetovo' && !o.isTetovo) return false;
      if (f === 'asap' && (o.isTetovo || o.deliveryMethod !== 'ElsAsap')) return false;
      if (f === 'date' && o.deliveryMethod !== 'ElsPreferredDate') return false;
      if (f === 'office' && o.deliveryMethod !== 'ElsOfficePickup') return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.phone ?? ''} ${o.firstItemName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  // ---------- detail ----------
  protected readonly selected = signal<Order | null>(null);
  protected readonly busy = signal(false);
  protected readonly confirmCancel = signal(false);
  protected readonly confirmDelete = signal(false);
  protected readonly copied = signal<string | null>(null);
  protected readonly checklist = signal<Record<string, boolean>>({});

  protected readonly steps = computed(() => {
    const o = this.selected();
    const tet = !!o?.isTetovo;
    return [
      { status: 'PendingConfirmation' as OrderStatus, label: 'New' },
      { status: 'Preparing' as OrderStatus, label: 'Making' },
      { status: 'Shipped' as OrderStatus, label: tet ? 'Ready for pickup' : 'Handed to ELS' },
      { status: 'Delivered' as OrderStatus, label: tet ? 'Picked up' : 'Delivered' },
    ];
  });
  protected readonly stepIndex = computed(() => {
    const s = this.selected()?.status;
    return s === 'Confirmed' ? 0 : this.steps().findIndex((x) => x.status === s);
  });

  // ---------- new order ----------
  protected readonly formOpen = signal(false);
  protected readonly form = signal(emptyForm());
  protected readonly lines = signal<ManualLine[]>([]);
  protected readonly productSearch = signal('');
  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly cities = signal<DeliveryCity[]>([]);
  protected readonly dmLink = signal('');
  protected readonly dmResult = signal<string | null>(null);
  /** The picker: a category (or everything), narrowed by what's typed. */
  protected readonly pickCat = signal<string | null>(null);
  protected readonly pickCats = computed(() => {
    const n = new Map<string, number>();
    for (const p of this.products()) for (const c of p.categories) n.set(c, (n.get(c) ?? 0) + 1);
    // What it is first (bouquets, boxes, teddies…), then the occasions.
    const types = ['Букети', 'Кутии', 'Мечиња', 'Слатки подароци', 'Балони'];
    const rank = (c: string) => (types.includes(c) ? types.indexOf(c) : 99);
    return [...n.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]).map(([c]) => c);
  });
  protected readonly productResults = computed(() => {
    const t = this.productSearch().trim().toLowerCase();
    const cat = this.pickCat();
    return this.products()
      .filter((p) => !cat || p.categories.includes(cat))
      .filter((p) => !t || [p.name, p.nameEn ?? '', p.nameSq ?? ''].some((n) => n.toLowerCase().includes(t)))
      .sort((a, b) => +a.soldOut - +b.soldOut || a.name.localeCompare(b.name));
  });
  protected linesOf(id: string): number {
    return this.lines().filter((l) => l.productId === id).length;
  }
  /** Someone who ordered before, found by the phone (or exact name) typed in: one tap fills the rest. */
  protected readonly known = computed(() => {
    const f = this.form();
    const digits = (x: string | undefined) => (x ?? '').replace(/\D/g, '').replace(/^389/, '0').replace(/^(?!0)/, '0');
    const ph = f.phone.replace(/\D/g, '').length >= 6 ? digits(f.phone) : '';
    const nm = f.customerName.trim().toLowerCase();
    if (!ph && nm.length < 4) return null;
    const hit = this.all().find((o) => (ph && digits(o.phone) === ph) || (nm.length >= 4 && o.customerName.trim().toLowerCase() === nm));
    if (!hit) return null;
    // Already filled from it: nothing to offer.
    if (hit.customerName === f.customerName && (!hit.phone || hit.phone === f.phone) && f.deliveryCity) return null;
    return hit;
  });
  protected fillFromKnown(): void {
    const o = this.known();
    if (o) this.fillFromOrder(o.id);
  }
  /** Name, phone, email, city and address as on that order (only the empty fields). */
  private fillFromOrder(id: string): void {
    this.api.getById(id).subscribe({
      next: (o) =>
        this.form.update((f) => ({
          ...f,
          customerName: f.customerName || o.customerName,
          phone: f.phone || o.phone || '',
          email: f.email || o.email || '',
          deliveryCity: f.deliveryCity || (o.deliveryCity === 'Тетово' ? '' : o.deliveryCity || ''),
          deliveryAddress: f.deliveryAddress || o.deliveryAddress || '',
          delivery: o.deliveryCity === 'Тетово' && f.delivery === 'asap' ? 'tetovo' : f.delivery,
        })),
      error: () => {},
    });
  }

  constructor() {
    this.reload();
    const openId = this.route.snapshot.queryParamMap.get('open');
    if (openId) this.open(openId);
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('new')) {
      this.openForm();
      // "New order for them" from Customers: who it's for, then their last city and address.
      const who = { name: qp.get('name') ?? '', phone: qp.get('phone') ?? '', email: qp.get('email') ?? '' };
      if (who.name || who.phone || who.email) {
        this.form.update((f) => ({ ...f, customerName: who.name, phone: who.phone, email: who.email }));
        this.api.getAll().subscribe({
          next: (list) => {
            this.all.set(list);
            const norm = (x: string | undefined) => (x ?? '').replace(/\D/g, '');
            const last = list
              .filter((o) => (who.phone && norm(o.phone) === norm(who.phone)) || o.customerName.trim().toLowerCase() === who.name.trim().toLowerCase())
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
            if (last) this.fillFromOrder(last.id);
          },
          error: () => {},
        });
      }
    }
    this.citiesApi.getAll().subscribe({ next: (c) => this.cities.set(c), error: () => {} });
    // Refresh the list whenever a new order arrives (badge count changes).
    effect(() => {
      this.notifications.unviewedCount();
      this.reload();
    });
  }

  private reload(): void {
    this.api.getAll().subscribe({ next: (o) => this.all.set(o), error: () => {} });
  }

  // ---------- helpers ----------
  protected img(u: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, u);
  }
  /** "Today" = placed since midnight (the owner's day), cancelled ones left out. */
  private inTab(o: OrderSummary, t: Tab): boolean {
    if (!TAB_STATUSES[t].includes(o.status)) return false;
    if (t !== 'today') return true;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return new Date(o.createdAt) >= start;
  }
  /** How long ago it was placed: "12 min", "3 h", "yesterday", "4 days", then the date. */
  protected ago(o: { createdAt: string }): string {
    const t = new Date(o.createdAt);
    const min = Math.max(0, Math.round((Date.now() - t.getTime()) / 60000));
    if (min < 1) return 'just now';
    if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (t >= today) return `${h} h ago`;
    const days = Math.round((today.getTime() - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
    if (days === 1) return 'yesterday';
    if (days < 7) return `${days} days ago`;
    return t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  /** Waiting for a call for more than a day, or untouched in the making for more than two. */
  protected late(o: OrderSummary): boolean {
    const hours = (Date.now() - new Date(o.createdAt).getTime()) / 3600000;
    return (o.status === 'PendingConfirmation' && hours > 24) || (o.status === 'Confirmed' && hours > 48);
  }
  protected den(n: number): string {
    return Math.round(n).toLocaleString('de-DE');
  }
  /** What the order costs, without the delivery fee (the customer pays that to ELS). */
  protected price(o: { total: number; deliveryFee?: number; orderPrice?: number }): number {
    return o.orderPrice ?? Math.max(0, o.total - (o.deliveryFee ?? 0));
  }
  protected statusLabel(s: OrderStatus, tetovo?: boolean): string {
    switch (s) {
      case 'PendingConfirmation':
      case 'Confirmed':
        return 'New';
      case 'Preparing':
        return 'In the making';
      case 'Shipped':
        return tetovo ? 'Ready for pickup' : 'Handed to ELS';
      case 'Delivered':
        return tetovo ? 'Picked up' : 'Delivered';
      default:
        return 'Cancelled';
    }
  }
  protected statusCls(s: OrderStatus): string {
    return { PendingConfirmation: 'new', Confirmed: 'new', Preparing: 'wrap', Shipped: 'sent', Delivered: 'done', Cancelled: 'off' }[s];
  }
  protected when(o: { isTetovo?: boolean; deliveryMethod?: string; preferredDate?: string | null }): string {
    if (o.isTetovo) return 'Tetovo pickup';
    if (o.preferredDate) {
      const d = new Date(o.preferredDate + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      return o.deliveryMethod === 'ElsOfficePickup' ? `ELS office ${d}` : d;
    }
    return 'ASAP';
  }
  protected source(o: OrderSummary | Order): string {
    return o.isManualEntry ? 'Added by hand' : 'Website';
  }
  protected setTab(t: Tab): void {
    this.tab.set(t);
  }
  protected toggleFilter(f: Filter): void {
    this.filter.set(this.filter() === f ? null : f);
  }

  /** Splits the order line's text into lettering, card and note (see storefront personalisation). */
  protected parse(text: string | null): ParsedText {
    const out: ParsedText = { lettering: null, letteringOn: 'ribbon', card: null, note: null };
    if (!text) return out;
    // A message may have several lines: it runs up to the quote that closes it at the end of a line.
    const re = /^(Натпис на (?:лентата|балонот)|Ribbon|Balloon|Честитка|Card)[^:\n]*:[ \t]*[“"]([\s\S]*?)[”"][ \t]*$/gim;
    const left = text.replace(re, (_all, label: string, body: string) => {
      if (/^(Честитка|Card)/i.test(label)) out.card = body;
      else {
        out.lettering = body;
        out.letteringOn = /балон|balloon/i.test(label) ? 'balloon' : 'ribbon';
      }
      return '';
    });
    const rest = left.split('\n').map((l) => l.trim()).filter(Boolean);
    out.note = rest.length ? rest.join('\n') : null;
    return out;
  }
  protected bareExtras(item: OrderItem): string[] {
    const named = new Set(item.extraCustomTexts.map((t) => t.split(':')[0].trim()));
    return item.selectedExtras.filter((n) => !named.has(n));
  }
  protected extrasText(item: OrderItem): string {
    return [...this.bareExtras(item), ...item.extraCustomTexts].join(', ');
  }
  protected colorSwatch(c: string): string {
    return c.split(':').pop()?.trim() ?? c;
  }

  // ---------- detail actions ----------
  protected open(id: string): void {
    this.confirmCancel.set(false);
    this.confirmDelete.set(false);
    this.api.getById(id).subscribe((o) => {
      this.selected.set(o);
      this.checklist.set(o.makeChecklist ?? {});
      this.notifications.markViewedLocally(id);
      this.reload();
    });
  }
  protected close(): void {
    this.selected.set(null);
  }
  protected setStatus(status: OrderStatus): void {
    const o = this.selected();
    if (!o || this.busy()) return;
    this.busy.set(true);
    this.api.updateStatus(o.id, status).subscribe({
      next: () => {
        this.selected.set({ ...o, status });
        this.busy.set(false);
        this.reload();
      },
      error: () => this.busy.set(false),
    });
  }
  protected toggleConfirmed(): void {
    const o = this.selected();
    if (!o) return;
    if (o.status === 'PendingConfirmation') this.setStatus('Confirmed');
    else if (o.status === 'Confirmed') this.setStatus('PendingConfirmation');
  }
  protected tick(key: string): void {
    const o = this.selected();
    if (!o) return;
    const next = { ...this.checklist(), [key]: !this.checklist()[key] };
    this.checklist.set(next);
    this.api.updateChecklist(o.id, next).subscribe({ error: () => {} });
  }
  protected cancelOrder(): void {
    this.confirmCancel.set(false);
    this.setStatus('Cancelled');
  }
  protected restore(): void {
    this.setStatus('PendingConfirmation');
  }
  protected deleteForGood(): void {
    const o = this.selected();
    if (!o) return;
    this.api.delete(o.id).subscribe(() => {
      this.selected.set(null);
      this.reload();
    });
  }
  protected tel(p: string): string {
    return 'tel:' + p.replace(/[^\d+]/g, '');
  }
  protected viber(p: string): string {
    let d = p.replace(/[^\d+]/g, '');
    if (d.startsWith('0')) d = '+389' + d.slice(1);
    return 'viber://chat?number=' + encodeURIComponent(d);
  }
  protected async copy(kind: 'els' | 'review'): Promise<void> {
    const o = this.selected();
    if (!o) return;
    let text = '';
    if (kind === 'els') {
      text = [o.customerName, o.phone, `${o.deliveryAddress}, ${o.deliveryCity}`, `Наплата: ${this.den(this.price(o))} ден`, `Нарачка ${o.orderNumber}`].join('\n');
    } else {
      const first = o.customerName.split(/\s+/)[0];
      // One page with every gift of this order and a place for a review under each.
      const shop = environment.shopUrl.replace(/\/(mk|en|sq)\/?$/, '');
      const url = o.reviewPath ? `${shop}${o.reviewPath}` : `${shop}/mk`;
      const many = new Set(o.items.map((i) => i.productId)).size > 1;
      text = many
        ? `Здраво ${first}, се надеваме дека подароците им се допаднаа! Дали би ни оставиле неколку зборови за секој? ${url}`
        : `Здраво ${first}, се надеваме дека подарокот им се допадна! Дали би ни оставиле неколку зборови? ${url}`;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard blocked */
    }
    this.copied.set(kind);
    setTimeout(() => this.copied.set(null), 1800);
  }
  protected print(): void {
    window.print();
  }

  // ---------- new order ----------
  protected openForm(): void {
    this.form.set(emptyForm());
    this.lines.set([]);
    this.productSearch.set('');
    this.pickCat.set(null);
    this.formError.set(null);
    this.dmLink.set('');
    this.dmResult.set(null);
    this.formOpen.set(true);
    if (!this.products().length) this.productsApi.getAll().subscribe((p) => this.products.set(p));
  }
  protected closeForm(): void {
    this.formOpen.set(false);
    if (this.route.snapshot.queryParamMap.get('new')) this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }
  protected setField<K extends keyof ReturnType<typeof emptyForm>>(k: K, v: ReturnType<typeof emptyForm>[K]): void {
    this.form.update((f) => ({ ...f, [k]: v }));
  }
  protected addLine(p: ProductListItem, preset?: { size?: string | null; lettering?: string; card?: boolean }): void {
    this.productsApi.getById(p.id).subscribe((d) => {
      const sizes = d.sizesEnabled ? d.sizes.map((s) => s.name) : [];
      const sizeDetails = Object.fromEntries(d.sizes.map((s) => [s.name, s.description ?? '']));
      this.lines.update((ls) => [
        ...ls,
        {
          productId: d.id,
          productName: d.name,
          imageUrl: d.images[0]?.url ?? null,
          quantity: 1,
          selectedSize: preset?.size && sizes.includes(preset.size) ? preset.size : sizes[0] ?? null,
          availableSizes: sizes,
          sizeDetails,
          lettering: preset?.lettering ?? '',
          card: preset?.card ? ' ' : '',
        },
      ]);
    });
  }
  protected updateLine(i: number, patch: Partial<ManualLine>): void {
    this.lines.update((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }
  protected removeLine(i: number): void {
    this.lines.update((ls) => ls.filter((_, j) => j !== i));
  }
  /** Reads a Dekora deep link from a DM: /{lang}/product/{id}?size=…&c.Group=…&text=…&card=1 */
  protected fillFromLink(): void {
    const raw = this.dmLink().trim();
    const m = raw.match(/product\/([0-9a-f-]{36})(\?[^\s]*)?/i);
    if (!m) {
      this.dmResult.set("That doesn't look like a Dekora product link.");
      return;
    }
    if (!this.products().length) {
      this.productsApi.getAll().subscribe((p) => {
        this.products.set(p);
        this.fillFromLink();
      });
      return;
    }
    const product = this.products().find((p) => p.id === m[1]);
    if (!product) {
      this.dmResult.set('That product is no longer in the shop.');
      return;
    }
    const q = new URLSearchParams(m[2] ?? '');
    this.addLine(product, { size: q.get('size'), lettering: q.get('text') ?? '', card: q.get('card') === '1' });
    const bits = [q.get('size'), ...[...q.entries()].filter(([k]) => k.startsWith('c.')).map(([k, v]) => `${k.slice(2)}: ${v}`)].filter(Boolean);
    this.dmResult.set(`✓ Added ${product.name}${bits.length ? ' · ' + bits.join(' · ') : ''}${q.get('text') ? ' · “' + q.get('text') + '”' : ''}`);
    this.dmLink.set('');
  }
  protected submit(): void {
    const f = this.form();
    if (!f.customerName.trim()) {
      this.formError.set('Add the customer name.');
      return;
    }
    if (!this.lines().length) {
      this.formError.set('Add at least one product.');
      return;
    }
    const tetovo = f.delivery === 'tetovo';
    const delivery =
      f.delivery === 'tetovo' ? 'Tetovo pickup (arrange by phone)' : f.delivery === 'date' && f.date ? `ELS · preferred date ${f.date}` : 'ELS · as soon as possible';
    const note = [`Came from: ${f.source}`, delivery, f.note.trim()].filter(Boolean).join('\n');
    const req: CreateManualOrderRequest = {
      customerName: f.customerName.trim(),
      phone: f.phone || null,
      email: f.email || null,
      deliveryCity: tetovo ? 'Тетово' : f.deliveryCity || null,
      deliveryAddress: tetovo ? null : f.deliveryAddress || null,
      note,
      paymentMethod: f.paymentMethod,
      initialStatus: f.initialStatus,
      items: this.lines().map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        selectedSize: l.selectedSize,
        selectedColors: null,
        customText:
          [l.lettering.trim() ? `Натпис на лентата: “${l.lettering.trim()}”` : '', l.card.trim() ? `Честитка: “${l.card.trim()}”` : '']
            .filter(Boolean)
            .join('\n') || null,
        selectedExtras: null,
        customSizeQuantity: null,
      })),
    };
    this.saving.set(true);
    this.formError.set(null);
    this.api.createManual(req).subscribe({
      next: (o) => {
        this.saving.set(false);
        this.closeForm();
        this.reload();
        this.open(o.id);
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err?.error?.detail ?? 'Could not save this order.');
      },
    });
  }
}
