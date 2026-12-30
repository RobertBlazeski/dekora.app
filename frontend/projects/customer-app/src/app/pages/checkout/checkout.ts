import { MarketingTagsService } from '../../core/marketing-tags.service';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, computed, inject, signal, effect } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CreateOrderItemRequest, DeliveryCity, DeliveryMethod, colourName, fold, formatMkPhone, isHoliday, isoDay, matchCity, resolveAssetUrl, sizeName } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { CartItem } from '../../core/cart/cart.model';
import { Coin } from '@dekora/ui';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
import { DeliveryCitiesApi } from '../../core/api/delivery-cities.api';
import { OrdersApi } from '../../core/api/orders.api';
import { AuthService } from '../../core/auth/auth.service';
import { CartService } from '../../core/cart/cart.service';
import { CartStockService } from '../../core/cart/cart-stock.service';
import { LastOrderService } from '../../core/cart/last-order.service';
import { buildPersonalNote } from '../../core/personalisation';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslationService } from '../../i18n/translation.service';
import { formatDay, monthShort, weekdayShort } from '../../core/dates';
import { formatDen } from '../../core/money';
import { PeopleService } from '../../core/people.service';
import { fill, texts } from '../../core/texts';
import { Icon } from '../../ui/icon';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { CallLine } from '../../components/call-line/call-line';
import { OwnPhotos } from '../../components/own-photos/own-photos';
import { names, productNames } from '../../core/product-name';
import { CHECKOUT, ErrKey } from './checkout.texts';
import { Month } from './month';

const SAVED_DETAILS_KEY = 'dekora.last-order-details';
const DRAFT_KEY = 'dekora.checkout-draft';
const EARLIEST_DAYS_AHEAD = 3; // = server DeliveryRules.EarliestDaysAhead
const LATEST_DAYS_AHEAD = 90; // = server DeliveryRules.LatestDaysAhead
const NEAR = 14; // days shown as tiles; the rest under "another day"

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

/** Checkout: who, where, which day, one overview, one button. Cash only; Tetovo = pickup by phone; ELS elsewhere. */
@Component({
  selector: 'app-checkout',
  imports: [RouterLink, TranslatePipe, Coin, Icon, CallLine, OwnPhotos, Month],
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
  protected readonly people = inject(PeopleService);
  protected readonly t = texts(CHECKOUT);
  protected readonly fill = fill;

  // ---------- rules from the API ----------
  protected readonly fee = signal(170);
  protected readonly coinRate = signal(0.1);
  protected readonly coinMin = signal(300);
  protected readonly coinValue = signal(1);
  protected readonly cities = signal<DeliveryCity[]>([]);

  // ---------- form ----------
  private readonly saved = this.readSaved();
  /** What was typed here a moment ago (this tab only): going back to the bag loses nothing. */
  private readonly typed = this.readDraft();
  protected readonly name = signal(this.typed?.name ?? this.auth.currentUser()?.fullName ?? this.saved?.customerName ?? '');
  protected readonly phone = signal(formatMkPhone(this.typed?.phone ?? this.auth.currentUser()?.phone ?? this.saved?.phone ?? ''));
  protected readonly email = signal(this.typed?.email ?? this.auth.currentUser()?.email ?? '');
  protected readonly tetovo = signal<boolean | null>(this.typed?.tetovo ?? this.saved?.isTetovo ?? null);
  protected readonly city = signal(this.typed?.city ? this.typed.city : this.saved?.deliveryCity && this.saved.deliveryCity !== 'Тетово' ? this.saved.deliveryCity : '');
  protected readonly address = signal(this.typed?.address ?? this.saved?.deliveryAddress ?? '');
  protected readonly note = signal(this.typed?.note ?? '');
  protected readonly mode = signal<'asap' | 'date'>(this.typed?.mode ?? 'asap');
  protected readonly day = signal<string | null>(this.typed?.day ?? null);
  protected readonly useCoins = signal(!!this.typed?.coins);
  protected readonly touched = signal<Set<Field>>(new Set());
  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);
  /** "Place the order" was pressed at least once: what is missing is said plainly from then on. */
  protected readonly tried = signal(false);
  protected readonly mailAsked = signal(false);
  protected readonly mailOpen = computed(() => this.mailAsked() || this.auth.isLoggedIn() || !!this.email());
  protected readonly noteOpen = signal(!!this.note());
  protected readonly cardOpen = signal<string | null>(null);

  protected readonly nameOf = productNames();
  protected readonly ids = computed(() => this.cart.cartItems().map((i) => i.productId));
  /** The person's name is said only when one of these gifts carries it. */
  protected readonly forName = computed(() => (this.cart.cartItems().some((i) => names(i.lettering, this.people.name())) ? this.people.name() : ''));
  /** Card messages written on the product page (editable here). */
  protected readonly cardLines = computed(() => this.cart.cartItems().filter((i) => i.cardMessage));

  // ---------- delivery dates ----------
  /** Every day that can be asked for, counted from today in Skopje like the server does. */
  protected readonly allDays = computed<DayChip[]>(() => {
    const start = todayInSkopje();
    start.setDate(start.getDate() + EARLIEST_DAYS_AHEAD);
    return Array.from({ length: LATEST_DAYS_AHEAD - EARLIEST_DAYS_AHEAD + 1 }, (_, i) => {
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
  protected readonly days = computed(() => this.allDays().slice(0, NEAR));
  protected readonly chosenDay = computed(() => this.allDays().find((d) => d.iso === this.day() && d.kind !== 'none') ?? null);
  /** A day beyond the tiles: said on the "another day" button. */
  protected readonly far = computed(() => {
    const d = this.mode() === 'date' ? this.chosenDay() : null;
    return d && !this.days().includes(d) ? formatDay(d.iso, this.translation.currentLocale(), { weekday: 'long', month: 'long' }) : null;
  });
  protected readonly monthOpen = signal(false);
  protected takeFar(iso: string): void {
    this.mode.set('date');
    this.day.set(iso);
    this.monthOpen.set(false);
  }
  protected readonly dayNote = computed(() => {
    const d = this.mode() === 'date' ? this.chosenDay() : null, t = this.t();
    if (!d) return t.noteAsap;
    if (d.kind === 'office') return t.noteOffice;
    if (!/-02-(0[89]|1[0-4])$/.test(d.iso)) return t.noteDate;
    const last = this.allDays().filter((x) => x.kind === 'home' && x.iso <= d.iso.slice(0, 5) + '02-14').at(-1);
    return last ? fill(t.noteVal, { d: formatDay(last.iso, this.translation.currentLocale(), { weekday: 'long', month: 'long' }) }) : t.noteDate;
  });
  /** The day in the overview: "за вторник, 30 декември". */
  protected readonly dayText = computed(() => {
    const d = this.mode() === 'date' ? this.chosenDay() : null, t = this.t(), w = this.arrival();
    if (!d) return `${w.a}–${w.b}`;
    return fill(d.kind === 'office' ? t.byOffice : t.by, { d: formatDay(d.iso, this.translation.currentLocale(), { weekday: 'long', month: 'long' }) });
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

  protected readonly toNext = computed(() => Math.max(0, this.coinMin() - (this.useCoins() ? 0 : this.balance()) - this.coinsEarned()));

  // ---------- validation ----------
  protected readonly errors = computed<Partial<Record<Field, ErrKey>>>(() => {
    const e: Partial<Record<Field, ErrKey>> = {};
    if (this.name().trim().length < 2) e.name = 'name';
    if (!isMkPhone(this.phone())) e.phone = this.phone().trim() ? 'phone' : 'phone0';
    const em = this.email().trim();
    if (this.auth.isLoggedIn() && !em) e.email = 'email';
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) e.email = 'email';
    if (this.tetovo() === false) {
      if (!this.city().trim()) e.city = 'city';
      if (this.address().trim().length < 4) e.address = 'address';
      if (this.mode() === 'date' && !this.chosenDay()) e.date = 'date';
    }
    return e;
  });
  protected readonly whereMissing = computed(() => this.tetovo() === null);

  /** Under the button after a try: what is still missing, by name, or what the server said. */
  protected readonly say = computed(() => {
    if (this.serverError()) return this.serverError();
    if (!this.tried()) return null;
    const t = this.t(), e = this.errors();
    const list = [...(['name', 'phone', 'email'] as const).filter((f) => e[f]).map((f) => t.short[f]), ...(this.whereMissing() ? [t.where1] : []), ...(['city', 'address', 'date'] as const).filter((f) => e[f]).map((f) => t.short[f])];
    return list.length ? `${t.missing} ${list.join(', ')}` : null;
  });

  // ---------- cities and phone ----------
  protected readonly arrival = computed(() => {
    const w = this.shop.arrivalWords();
    return { a: w.a.replace(' ', '\u00a0'), b: w.b.replace(' ', '\u00a0') };
  });
  /** Cities for what's typed, in Cyrillic or Latin and with a slip; gone once one is taken. */
  protected readonly cityHints = computed(() => {
    const q = this.city().trim();
    if (q.length < 2 || this.cities().some((c) => c.name === q)) return [];
    return matchCity(q, this.cities(), 4);
  });
  protected takeCity(name: string): void {
    this.onCity(name);
    if (this.isBrowser) setTimeout(() => this.doc.getElementById('ck-address')?.focus(), 30);
  }
  protected onPhone(e: Event): void {
    const el = e.target as HTMLInputElement;
    // Spaced as it's typed ("070 123 456"), never while correcting something in the middle.
    if (el.selectionStart === el.value.length && !(e as InputEvent).inputType?.startsWith('delete')) el.value = formatMkPhone(el.value);
    this.phone.set(el.value);
  }
  private readDraft(): { name: string; phone: string; email: string; tetovo: boolean | null; city: string; address: string; note: string; mode?: 'asap' | 'date'; day?: string | null; coins?: boolean } | null {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return null;
    try {
      return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
    } catch {
      return null;
    }
  }

  protected readonly stock = inject(CartStockService);

  constructor() {
    if (this.isBrowser) {
      // The bar with the total stays at the bottom of a phone: the footer keeps clear of it.
      this.doc.documentElement.classList.add('has-bar');
      inject(DestroyRef).onDestroy(() => this.doc.documentElement.classList.remove('has-bar'));
    }
    effect(() => {
      const d = { name: this.name(), phone: this.phone(), email: this.email(), tetovo: this.tetovo(), city: this.city(), address: this.address(), note: this.note(), mode: this.mode(), day: this.day(), coins: this.useCoins() };
      if (!this.isBrowser) return;
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch {
        /* private mode: just not remembered */
      }
    });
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
          if (!this.phone()) this.phone.set(formatMkPhone(last.phone));
          if (last.isTetovo && this.tetovo() === null) this.tetovo.set(true);
          if (!last.isTetovo && !this.city()) this.city.set(last.deliveryCity);
          if (!last.isTetovo && !this.address()) this.address.set(last.deliveryAddress);
        },
        error: () => {},
      });
    }
  }

  // ---------- helpers ----------
  protected den(n: number): string {
    return `${formatDen(n)} ${this.translation.translate('ui.cur')}`;
  }
  /** "Next" on the phone's keyboard goes to the next field instead of sending a half-filled order. */
  protected hop(e: Event, to: string | null): void {
    e.preventDefault();
    const el = to ? this.doc.getElementById(to) : null;
    if (el) el.focus();
    else (e.target as HTMLElement).blur();
  }
  protected openMail(): void {
    this.mailAsked.set(true);
    setTimeout(() => this.doc.getElementById('ck-email')?.focus());
  }
  protected openNote(): void {
    this.noteOpen.set(true);
    setTimeout(() => this.doc.getElementById('ck-note')?.focus());
  }
  protected img(url: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, url, 320);
  }
  /** "Medium · Ribbon: Burgundy · Chocolates" — same wording as the bag. */
  protected options(item: CartItem): string {
    const named = new Set(item.extraCustomTexts.map((t) => t.split(':')[0].trim()));
    return [
      item.selectedSize ? sizeName(this.translation.currentLocale(), item.selectedSize) : null,
      ...item.selectedColors.map((c) => `${colourName(this.translation.currentLocale(), { name: c.groupName })}: ${colourName(this.translation.currentLocale(), { name: c.colorName })}`),
      ...item.selectedExtras.filter((x) => !named.has(x)),
      ...item.extraCustomTexts,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  /** Holidays in the next ten days: no pickup in Tetovo then either. */
  protected readonly daysOff = computed(() => {
    const out: string[] = [], now = new Date();
    for (let i = 1; i <= 14; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
      if (isHoliday(d)) out.push(formatDay(isoDay(d), this.translation.currentLocale(), { month: 'long' }));
    }
    return out.join(', ');
  });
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
    // "Skopje" becomes "Скопје" on leaving the field, when it can only be that one.
    if (f === 'city') {
      const m = matchCity(this.city(), this.cities(), 2);
      if (m[0] && fold(m[0].name) === fold(this.city()) && m[0].name !== this.city()) this.onCity(m[0].name);
    }
    // Passing through an empty field is no mistake yet; it is said when they press the button.
    const v = { name: this.name(), phone: this.phone(), email: this.email(), city: this.city(), address: this.address(), date: 'x' }[f];
    if (v.trim()) this.touched.update((s) => new Set(s).add(f));
  }
  protected err(f: Field): ErrKey | null {
    return this.touched().has(f) ? this.errors()[f] ?? null : null;
  }
  // ---------- actions ----------
  protected pickWhere(isTetovo: boolean): void {
    if (this.tetovo() === isTetovo) return;
    this.tetovo.set(isTetovo);
  }
  protected pickMode(m: 'asap' | 'date'): void {
    if (this.mode() === m) return;
    this.mode.set(m);
    if (m === 'date' && !this.day()) {
      const first = this.days().find((d) => d.kind === 'home');
      if (first) this.day.set(first.iso);
    }
  }
  protected takeDay(d: DayChip): void {
    if (d.kind === 'none') return;
    this.mode.set('date');
    this.day.set(d.iso);
  }
  protected toggleCoins(): void {
    if (!this.canUseCoins()) return;
    this.useCoins.update((v) => !v);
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
      this.tried.set(true);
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
      // A built bouquet's picture is drawn from its code; the photo in the bag is only on this phone.
      imageUrl: i.design ? null : i.imageUrl,
      lettering: i.lettering?.trim() || null,
      hasCard: !!i.cardMessage?.trim(),
      design: i.design ?? null,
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
          try {
            sessionStorage.removeItem(DRAFT_KEY);
          } catch {
            /* nothing to clear */
          }
          const card = this.cardLines().map((l) => l.cardMessage).find(Boolean) ?? null;
          this.lastOrder.set({ order, cardMessage: card, coinsUsed: this.coinsSpent() > 0, reviewCoins: this.shop.reviewCoins() });
          this.people.remember(this.cart.cartItems());
          this.cart.clear();
          if (this.auth.isLoggedIn()) this.auth.refreshCurrentUser();
          this.router.navigate(this.link('order-confirmed'));
        },
        error: (err) => {
          this.serverError.set(err?.error?.detail ?? this.t().server);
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

function todayInSkopje(): Date {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Skopje' }));
  d.setHours(12, 0, 0, 0);
  return d;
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
