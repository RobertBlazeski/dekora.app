import { MarketingTagsService } from '../../core/marketing-tags.service';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CreateOrderItemRequest, DeliveryCity, DeliveryMethod, colourName, resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { CartItem } from '../../core/cart/cart.model';
import { Coin, EmText, FreeDelivery } from '@dekora/ui';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
import { DeliveryCitiesApi } from '../../core/api/delivery-cities.api';
import { OrdersApi } from '../../core/api/orders.api';
import { AuthService } from '../../core/auth/auth.service';
import { CartService } from '../../core/cart/cart.service';
import { CartStockService } from '../../core/cart/cart-stock.service';
import { LastOrderService } from '../../core/cart/last-order.service';
import { buildPersonalNote } from '../../core/personalisation';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { monthShort, weekdayShort } from '../../core/dates';
import { formatDen } from '../home/home';

const SAVED_DETAILS_KEY = 'dekora.last-order-details';
const EARLIEST_DAYS_AHEAD = 3; // = server DeliveryRules.EarliestDaysAhead

interface SavedDetails {
  customerName: string;
  phone: string;
  deliveryCity: string;
  deliveryAddress: string;
  isTetovo?: boolean;
}

interface DayChip {
  iso: string;
  wd: string;
  n: number;
  month: string;
  kind: 'home' | 'office' | 'none';
}

type Field = 'name' | 'phone' | 'email' | 'city' | 'address' | 'date';

/** Checkout (prototype Checkout.dc.html). Cash only; Tetovo = pickup by phone; ELS elsewhere. */
@Component({
  selector: 'app-checkout',
  imports: [TranslatePipe, RouterLink, NgTemplateOutlet, Coin, EmText, FreeDelivery],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss',
})
export class Checkout {
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  private readonly ordersApi = inject(OrdersApi);
  private readonly lastOrder = inject(LastOrderService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly shop = inject(ShopSettingsStore);

  // ---------- rules from the API ----------
  protected readonly fee = signal(170);
  protected readonly coinRate = signal(0.1);
  protected readonly coinMin = signal(300);
  protected readonly coinValue = signal(1);
  protected readonly cities = signal<DeliveryCity[]>([]);

  // ---------- form ----------
  private readonly saved = this.readSaved();
  protected readonly name = signal(this.auth.currentUser()?.fullName ?? this.saved?.customerName ?? '');
  protected readonly phone = signal(this.auth.currentUser()?.phone ?? this.saved?.phone ?? '');
  protected readonly email = signal(this.auth.currentUser()?.email ?? '');
  protected readonly tetovo = signal<boolean | null>(this.saved?.isTetovo ?? null);
  protected readonly city = signal(this.saved?.deliveryCity && this.saved.deliveryCity !== 'Тетово' ? this.saved.deliveryCity : '');
  protected readonly address = signal(this.saved?.deliveryAddress ?? '');
  protected readonly note = signal('');
  protected readonly mode = signal<'asap' | 'date'>('asap');
  protected readonly day = signal<string | null>(null);
  protected readonly useCoins = signal(false);
  protected readonly touched = signal<Set<Field>>(new Set());
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly showMissing = signal(false);

  // ---------- animation keys ----------
  protected readonly hop = signal(0);
  protected readonly flash = signal(0);

  /** Card messages written on the product page (editable here). */
  protected readonly cardLines = computed(() => this.cart.cartItems().filter((i) => i.cardMessage));

  // ---------- delivery dates ----------
  protected readonly days = computed<DayChip[]>(() => {
    const start = new Date();
    start.setHours(12, 0, 0, 0);
    start.setDate(start.getDate() + EARLIEST_DAYS_AHEAD);
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        iso: toIso(d),
        wd: weekdayShort(d, this.translation.currentLocale()),
        n: d.getDate(),
        month: monthShort(d, this.translation.currentLocale()),
        kind: this.shop.dayKind(d),
      };
    });
  });
  protected readonly chosenDay = computed(() => this.days().find((d) => d.iso === this.day()) ?? null);
  protected readonly dayNote = computed(() => {
    const d = this.chosenDay();
    if (d?.kind === 'office') return 'ui.co.satNote';
    if (d && /-02-(0[89]|1[0-4])$/.test(d.iso)) return 'ui.co.valNote';
    return 'ui.co.dateNote';
  });

  // ---------- money ----------
  protected readonly balance = computed(() => this.auth.currentUser()?.points ?? 0);
  protected readonly canUseCoins = computed(() => this.auth.isLoggedIn() && this.balance() >= this.coinMin());
  protected readonly coinsSpent = computed(() => (this.useCoins() && this.canUseCoins() ? this.balance() : 0));
  protected readonly coinsDiscount = computed(() => this.coinsSpent() * this.coinValue());
  // Promo code ("Have a code?"): % off the products, checked by the server.
  protected readonly promoOpen = signal(false);
  protected readonly promoInput = signal('');
  protected readonly promo = signal<{ code: string; percent: number } | null>(null);
  protected readonly promoChecking = signal(false);
  protected readonly promoError = signal(false);
  protected readonly promoDiscount = computed(() => {
    const p = this.promo();
    return p ? Math.round((this.cart.subtotal() * p.percent) / 100) : 0;
  });
  /** Products after the promo code; what delivery and coins are worked out on. */
  protected readonly productsTotal = computed(() => this.cart.subtotal() - this.promoDiscount());
  protected readonly freeDelivery = computed(() => {
    const over = this.shop.freeDeliveryOver();
    return over !== null && this.productsTotal() >= over;
  });
  protected readonly deliveryFee = computed(() => (this.tetovo() || this.freeDelivery() ? 0 : this.fee()));
  /** Mirrors the server: when coins are used the cash total rounds to the nearest 100 ден. */
  protected readonly total = computed(() => {
    const raw = Math.max(0, this.productsTotal() + this.deliveryFee() - this.coinsDiscount());
    return this.coinsSpent() > 0 ? Math.round(raw / 100) * 100 : raw;
  });
  protected readonly coinsEarned = computed(() => (this.auth.isLoggedIn() ? Math.round(this.productsTotal() * this.coinRate()) : 0));
  protected readonly potentialCoins = computed(() => Math.round(this.productsTotal() * this.coinRate()));

  // Coin meter: gold = coins you have, striped = this order, out of the next reward (minimum to spend).
  protected readonly meterBase = computed(() => (this.useCoins() ? 0 : Math.min(100, (this.balance() / this.coinMin()) * 100)));
  protected readonly meterEarn = computed(() => Math.max(2, Math.min(100 - this.meterBase(), (this.coinsEarned() / this.coinMin()) * 100)));
  protected readonly toNext = computed(() => Math.max(0, this.coinMin() - (this.useCoins() ? 0 : this.balance()) - this.coinsEarned()));

  protected readonly deliveryLabel = computed(() => {
    if (this.tetovo()) return this.t('ui.co.tetovoLine');
    if (this.mode() === 'asap' || !this.chosenDay()) return this.t('ui.co.elsAsapLine');
    const d = this.chosenDay()!;
    return d.kind === 'office'
      ? this.t('ui.co.elsOfficeLine', { d: `${d.wd} ${d.n} ${d.month}` })
      : this.t('ui.co.elsDateLine', { d: `${d.wd} ${d.n} ${d.month}` });
  });

  // ---------- validation ----------
  protected readonly errors = computed<Partial<Record<Field, string>>>(() => {
    const e: Partial<Record<Field, string>> = {};
    if (this.name().trim().length < 2) e.name = 'ui.co.errName';
    if (!isMkPhone(this.phone())) e.phone = 'ui.co.errPhone';
    const em = this.email().trim();
    if (this.auth.isLoggedIn() && !em) e.email = 'ui.co.errEmail';
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) e.email = 'ui.co.errEmail';
    if (this.tetovo() === false) {
      if (!this.city().trim()) e.city = 'ui.co.errCity';
      if (this.address().trim().length < 4) e.address = 'ui.co.errAddress';
      if (this.mode() === 'date' && !this.chosenDay()) e.date = 'ui.co.errDate';
    }
    return e;
  });
  protected readonly whereMissing = computed(() => this.tetovo() === null);

  // ---------- order summary ----------
  protected readonly peekOpen = signal(false);
  protected readonly peekThumbs = computed(() => this.cart.cartItems().slice(0, 3));
  protected readonly extraCount = computed(() => Math.max(0, this.cart.cartItems().length - 3));
  protected readonly itemCount = computed(() => this.cart.cartItems().reduce((n, i) => n + i.quantity, 0));
  protected readonly itemsLabel = computed(() => {
    const n = this.itemCount();
    return this.t(n === 1 ? 'ui.co.itemsOne' : 'ui.co.itemsMany', { n });
  });
  /** Step ticks: a section turns into a check once everything in it is filled in correctly. */
  protected readonly detailsDone = computed(() => {
    const e = this.errors();
    return this.tetovo() !== null && !e.name && !e.phone && !e.email && !e.city && !e.address;
  });
  protected readonly deliveryDone = computed(() => this.tetovo() === true || (this.tetovo() === false && (this.mode() === 'asap' || !!this.chosenDay())));

  protected readonly stock = inject(CartStockService);

  constructor() {
    // Ads / analytics: checkout started (only counts when there's something in the bag).
    const lines = this.cart.cartItems();
    if (this.isBrowser && lines.length)
      inject(MarketingTagsService).beginCheckout(
        this.cart.subtotal(),
        lines.map((l) => ({ id: l.productId, name: l.productName, price: l.unitPrice, quantity: l.quantity })),
      );
    this.stock.refresh();
    inject(BusinessRulesApi).get().subscribe({
      next: (r) => {
        this.fee.set(r.deliveryFee);
        this.coinRate.set(r.pointsEarnRate);
        this.coinMin.set(r.pointsRedemptionMinimum);
        this.coinValue.set(r.pointsRedemptionValue);
      },
      error: () => {},
    });
    inject(DeliveryCitiesApi).getAll().subscribe({ next: (c) => this.cities.set(c), error: () => {} });
    // A stale session would otherwise only surface after ordering (as a guest, without coins).
    if (this.auth.isLoggedIn()) {
      this.auth.refreshCurrentUser();
      this.ordersApi.getMine().subscribe({
        next: (orders) => {
          const last = orders[0];
          if (!last) return;
          if (!this.phone()) this.phone.set(last.phone);
          if (last.isTetovo && this.tetovo() === null) this.tetovo.set(true);
          if (!last.isTetovo && !this.city()) this.city.set(last.deliveryCity);
          if (!last.isTetovo && !this.address()) this.address.set(last.deliveryAddress);
        },
        error: () => {},
      });
    }
  }

  // ---------- helpers ----------
  protected t(key: string, params?: Record<string, string | number>): string {
    return this.translation.translate(key, params);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected img(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url, 320);
  }
  /** "Medium · Ribbon: Burgundy · Chocolates" — same wording as the bag. */
  protected options(item: CartItem): string {
    const named = new Set(item.extraCustomTexts.map((t) => t.split(':')[0].trim()));
    return [
      item.selectedSize,
      ...item.selectedColors.map((c) => `${colourName(this.translation.currentLocale(), { name: c.groupName })}: ${colourName(this.translation.currentLocale(), { name: c.colorName })}`),
      ...(item.asPhoto ?? []).map((g) => `${colourName(this.translation.currentLocale(), { name: g })}: ${this.translation.translate('ui.pd.asPhoto')}`),
      ...item.selectedExtras.filter((x) => !named.has(x)),
      ...item.extraCustomTexts,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  /** Typing Tetovo under "another city" means pickup: no courier and no fee there. */
  protected readonly tetovoSwitched = signal(false);
  protected onCity(v: string): void {
    if (/^\s*(тетово|tetovo|tetovë|tetova)\s*$/i.test(v)) {
      this.city.set('');
      this.tetovoSwitched.set(true);
      this.pickWhere(true);
      return;
    }
    this.city.set(v);
  }
  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
  protected touch(f: Field): void {
    this.touched.update((s) => new Set(s).add(f));
  }
  protected err(f: Field): string | null {
    return this.touched().has(f) ? this.errors()[f] ?? null : null;
  }
  /** Anything that moves the total makes the coin hop (ckHopA/B alternate so it replays). */
  private bump(flashTotal = false): void {
    this.hop.update((k) => k + 1);
    if (flashTotal) this.flash.update((k) => k + 1);
  }

  // ---------- actions ----------
  protected pickWhere(isTetovo: boolean): void {
    if (this.tetovo() === isTetovo) return;
    this.tetovo.set(isTetovo);
    this.bump(true);
  }
  protected pickMode(m: 'asap' | 'date'): void {
    if (this.mode() === m) return;
    this.mode.set(m);
    if (m === 'date' && !this.day()) {
      const first = this.days().find((d) => d.kind === 'home');
      if (first) this.day.set(first.iso);
    }
    this.bump();
  }
  protected pickDay(d: DayChip): void {
    if (d.kind === 'none' || this.day() === d.iso) return;
    this.day.set(d.iso);
    this.bump();
  }
  protected toggleCoins(): void {
    if (!this.canUseCoins()) return;
    this.useCoins.update((v) => !v);
    this.bump(true);
  }
  protected applyPromo(): void {
    const code = this.promoInput().trim();
    if (!code || this.promoChecking()) return;
    this.promoChecking.set(true);
    this.promoError.set(false);
    this.shop.validatePromo(code).subscribe({
      next: (r) => {
        this.promoChecking.set(false);
        if (r.valid && r.code) {
          this.promo.set({ code: r.code, percent: r.percent });
          this.bump(true);
        } else {
          this.promoError.set(true);
        }
      },
      error: () => {
        this.promoChecking.set(false);
        this.promoError.set(true);
      },
    });
  }
  protected removePromo(): void {
    this.promo.set(null);
    this.promoInput.set('');
    this.bump(true);
  }
  protected editCard(id: string, e: Event): void {
    const msg = (e.target as HTMLTextAreaElement).value;
    const item = this.cart.cartItems().find((i) => i.id === id);
    if (!item) return;
    this.cart.updateItem(id, { cardMessage: msg });
  }

  protected submit(): void {
    if (this.stock.hasUnavailable()) {
      if (this.isBrowser) this.doc.querySelector('.out-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    this.touched.set(new Set<Field>(['name', 'phone', 'email', 'city', 'address', 'date']));
    if (this.whereMissing() || Object.keys(this.errors()).length || !this.cart.cartItems().length) {
      this.showMissing.set(true);
      setTimeout(() => this.showMissing.set(false), 4000);
      this.scrollToFirstError();
      return;
    }

    const items: CreateOrderItemRequest[] = this.cart.cartItems().map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      selectedSize: i.selectedSize,
      selectedColors: i.selectedColors,
      // Rebuilt so a card message edited here is what the owner sees.
      customText:
        i.lettering !== undefined || i.cardMessage !== undefined
          ? buildPersonalNote(i.letteringType ?? 'ribbon', i.lettering?.trim() ?? '', i.cardMessage?.trim() ?? '', i.personalNote ?? '')
          : i.customText,
      selectedExtras: i.selectedExtras,
      extraCustomTexts: i.extraCustomTexts,
      customSizeQuantity: i.customSizeQuantity,
      imageUrl: i.imageUrl,
      lettering: i.lettering?.trim() || null,
      hasCard: !!i.cardMessage?.trim(),
    }));
    const isTetovo = !!this.tetovo();
    const dated = !isTetovo && this.mode() === 'date' && this.chosenDay();
    const method: DeliveryMethod = isTetovo
      ? 'TetovoPickup'
      : dated
        ? this.chosenDay()!.kind === 'office'
          ? 'ElsOfficePickup'
          : 'ElsPreferredDate'
        : 'ElsAsap';

    this.submitting.set(true);
    this.serverError.set(null);
    this.ordersApi
      .create({
        customerName: this.name().trim(),
        phone: this.phone().trim(),
        email: this.email().trim() || null,
        deliveryCity: isTetovo ? 'Тетово' : this.city().trim(),
        deliveryAddress: isTetovo ? '' : this.address().trim(),
        note: this.note().trim() || null,
        paymentMethod: 'PayAtDelivery',
        pointsToRedeem: this.coinsSpent(),
        items,
        isTetovo,
        deliveryMethod: method,
        preferredDate: dated ? this.chosenDay()!.iso : null,
        promoCode: this.promo()?.code ?? null,
        locale: this.translation.currentLocale(),
      })
      .subscribe({
        next: (order) => {
          this.saveDetails(isTetovo);
          const card = this.cardLines().map((l) => l.cardMessage).find(Boolean) ?? null;
          this.lastOrder.set({ order, cardMessage: card, coinsUsed: this.coinsSpent() > 0, reviewCoins: this.shop.reviewCoins() });
          this.cart.clear();
          if (this.auth.isLoggedIn()) this.auth.refreshCurrentUser();
          this.router.navigate(this.link('order-confirmed'));
        },
        error: (err) => {
          this.serverError.set(err?.error?.detail ?? this.t('ui.co.errServer'));
          this.submitting.set(false);
        },
      });
  }

  private scrollToFirstError(): void {
    if (!this.isBrowser) return;
    const order: (Field | 'where')[] = ['name', 'phone', 'email', 'where', 'city', 'address', 'date'];
    const first = order.find((f) => (f === 'where' ? this.whereMissing() : this.errors()[f as Field]));
    const el = this.doc.getElementById('ck-' + first);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (el as HTMLElement | null)?.focus?.({ preventScroll: true });
  }

  private readSaved(): SavedDetails | null {
    if (!this.isBrowser) return null;
    try {
      const raw = localStorage.getItem(SAVED_DETAILS_KEY);
      return raw ? (JSON.parse(raw) as SavedDetails) : null;
    } catch {
      return null;
    }
  }
  private saveDetails(isTetovo: boolean): void {
    if (!this.isBrowser) return;
    const d: SavedDetails = {
      customerName: this.name().trim(),
      phone: this.phone().trim(),
      deliveryCity: isTetovo ? 'Тетово' : this.city().trim(),
      deliveryAddress: this.address().trim(),
      isTetovo,
    };
    localStorage.setItem(SAVED_DETAILS_KEY, JSON.stringify(d));
  }
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** North Macedonian phone: 07x xxx xxx (mobile) or 0xx landline; +389 / 00389 prefixes allowed. */
function isMkPhone(raw: string): boolean {
  let d = raw.replace(/[^\d+]/g, '');
  if (d.startsWith('+389')) d = '0' + d.slice(4);
  else if (d.startsWith('00389')) d = '0' + d.slice(5);
  return /^0\d{8}$/.test(d);
}
