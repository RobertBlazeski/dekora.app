import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { BagRules, DeliveryRules, PromoResult, ShopSettings, isHoliday, resolveLocalizedText, arrival } from '@dekora/shared';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { TranslationService } from '../i18n/translation.service';
import { PERSONALISATION, REVIEW_COINS, REVIEW_PHOTO_COINS } from './personalisation';

/**
 * The owner's shop settings (Storefront + Settings): sale, personalisation price, delivery days,
 * coins. Loaded once; the built-in defaults apply until it arrives (and if it fails).
 */
@Injectable({ providedIn: 'root' })
export class ShopSettingsStore {
  private readonly http = inject(HttpClient);
  private readonly translation = inject(TranslationService);

  readonly settings = signal<ShopSettings | null>(null);

  constructor() {
    this.http.get<ShopSettings>(`${environment.apiUrl}/shop-settings`).subscribe({
      next: (s) => this.settings.set(s),
      error: () => {},
    });
  }

  /** Personalisation price and limits. freeUntil is the last free day (yyyy-MM-dd) or null. */
  readonly personal = computed(() => {
    const s = this.settings();
    return {
      freeUntil: s ? s.personalisationFreeUntil : '2027-02-14',
      price: s?.personalisationPrice ?? PERSONALISATION.price,
      ribbonMaxLetters: s?.ribbonMaxLetters ?? PERSONALISATION.ribbonMaxLetters,
      balloonMaxLetters: s?.balloonMaxLetters ?? PERSONALISATION.balloonMaxLetters,
    };
  });

  /** The handwritten card's own price once the free period ends (owner: 50 ден). */
  readonly cardPrice = computed(() => this.settings()?.cardPrice ?? 50);

  /** True while lettering and cards are free (until the end of the free-until day). */
  readonly personalFree = computed(() => {
    const until = this.personal().freeUntil;
    return !!until && Date.now() <= Date.parse(`${until}T23:59:59`);
  });

  /** "14 Feb" / "14 фев." / "14 shk" in the visitor's language. */
  readonly freeUntilShort = computed(() => this.formatDate(this.personal().freeUntil, 'short'));
  readonly freeUntilLong = computed(() => this.formatDate(this.personal().freeUntil, 'long'));

  /** The owner's Google review link, or null: then nothing about Google reviews is shown anywhere. */
  readonly googleReviewUrl = computed(() => this.settings()?.googleReviewUrl?.trim() || null);
  readonly reviewCoins = computed(() => this.settings()?.coinsForReview ?? REVIEW_COINS);
  readonly reviewPhotoCoins = computed(() => this.settings()?.coinsForPhotoReview ?? REVIEW_PHOTO_COINS);
  readonly signupCoins = computed(() => this.settings()?.signupBonusCoins ?? 20);
  /** Coin rules for the copy: 1 coin per `per` ден, 1 coin = `value` ден, spend from `min`. */
  readonly coinRules = computed(() => {
    const s = this.settings();
    const per100 = s?.coinsPer100Den ?? 10;
    return {
      per: per100 > 0 ? Math.round(100 / per100) : 10,
      value: s?.coinValueDen ?? 1,
      min: s?.coinsMinimumToSpend ?? 300,
      signup: s?.signupBonusCoins ?? 20,
      review: s?.coinsForReview ?? REVIEW_COINS,
    };
  });
  readonly deliveryFee = computed(() => this.settings()?.deliveryFee ?? 170);
  readonly freeDeliveryOver = computed(() => this.settings()?.freeDeliveryOver ?? null);
  readonly promoAvailable = computed(() => !!this.settings()?.promoActiveNow);

  /** The shop-wide sale while it's live, in the visitor's language. */
  readonly sale = computed(() => {
    const s = this.settings();
    if (!s?.saleEnabled) return null;
    const now = Date.now();
    if (s.saleStartsAt && now < Date.parse(s.saleStartsAt)) return null;
    if (s.saleEndsAt && now >= Date.parse(s.saleEndsAt)) return null;
    const name = resolveLocalizedText(this.translation.currentLocale(), s.saleName, s.saleNameEn, s.saleNameSq) || 'Sale';
    return { name, percent: s.salePercent, endsAt: s.saleEndsAt, categories: s.saleCategories };
  });

  /** The owner's DM greeting (Settings › Instagram & ads) in the visitor's language, if set. */
  readonly dmGreeting = computed(() => {
    const s = this.settings();
    return s?.dmGreeting ? resolveLocalizedText(this.translation.currentLocale(), s.dmGreeting, s.dmGreetingEn ?? null, s.dmGreetingSq ?? null) : '';
  });

  /**
   * When an order placed today arrives (ELS Kargo, 3–7 days): the first home-delivery day from 3
   * days on, and from 7 days on. Sundays, Saturdays (office pickup) and closed dates are skipped.
   */
  /** For the copy: { a: "28", b: "31 дек" }, or { a: "30 дек", b: "4 јан" }. */
  arrivalWords(today = new Date()): { a: string; b: string } {
    const w = this.arrivalWindow(today);
    return { a: w.from.getMonth() === w.to.getMonth() ? String(w.from.getDate()) : this.dayMonth(w.from, 'short'), b: this.dayMonth(w.to, 'short') };
  }
  arrivalWindow(today = new Date()): { from: Date; to: Date } {
    return arrival(today, this.deliveryRules());
  }

  /**
   * The delivery line under a total (product page, after adding, bag). Free delivery is a reward
   * for big orders, so it is only promised close to the limit:
   *  reached → 'free'; 1,000 ден or less missing → 'near' with what's left;
   *  further → 'coins': coins this order earns and how many pay for the next delivery
   *  (delivery fee ÷ coin value, never typed). No limit set → coins.
   */
  deliveryNudge(total: number): { kind: 'free' } | { kind: 'near'; left: number; pct: number } | { kind: 'coins'; earn: number; payNext: number } {
    const over = this.freeDeliveryOver();
    if (over && total >= over) return { kind: 'free' };
    if (over && over - total <= 1000) return { kind: 'near', left: Math.ceil(over - total), pct: Math.round((total / over) * 100) };
    const r = this.coinRules();
    const per100 = this.settings()?.coinsPer100Den ?? 10;
    return { kind: "coins", earn: Math.round((total * per100) / 100), payNext: Math.ceil(this.deliveryFee() / (r.value || 1)) };
  }

  /** Fees and coins for the bag's sums (bagPlan), the same numbers the API uses. */
  readonly bagRules = computed<BagRules>(() => {
    const r = this.coinRules();
    return { freeOver: this.freeDeliveryOver(), fee: this.deliveryFee(), coinsPer100: this.settings()?.coinsPer100Den ?? 10, coinValue: r.value, coinsMin: r.min };
  });
  /** The owner's delivery days as the date maths wants them (shared/src/logic/dates.ts). */
  readonly deliveryRules = computed<DeliveryRules>(() => ({ weekdays: this.settings()?.weekdays, closed: this.settings()?.closedDates, from: 3, to: 7 }));
  /** "5 февруари" in the visitor's language. */
  dayMonth(d: Date, month: 'short' | 'long' = 'long'): string {
    return `${d.getDate()} ${(MONTHS[this.translation.currentLocale()] ?? MONTHS['en'])[month][d.getMonth()]}`;
  }

  /** 'home' | 'office' | 'none' for a date under the owner's weekday plan and closed dates. */
  dayKind(d: Date): 'home' | 'office' | 'none' {
    const dow = d.getDay();
    if (dow === 0) return 'none';
    const s = this.settings();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (isHoliday(d) || s?.closedDates.includes(iso)) return 'none';
    const plan = s?.weekdays;
    const k = plan?.length === 6 ? plan[dow - 1] : dow === 6 ? 'office' : 'home';
    return k ?? 'home';
  }

  validatePromo(code: string): Observable<PromoResult> {
    return this.http.post<PromoResult>(`${environment.apiUrl}/promo/validate`, { code });
  }

  logDmLead(productId: string): void {
    this.http.post(`${environment.apiUrl}/dm-leads`, { productId }).subscribe({ error: () => {} });
  }

  private formatDate(iso: string | null, month: 'short' | 'long'): string {
    if (!iso) return '';
    const [, m, d] = iso.split('-').map(Number);
    const names = MONTHS[this.translation.currentLocale()] ?? MONTHS['en'];
    const name = names[month][m - 1] ?? '';
    return `${d} ${name}`;
  }
}

// Browsers often lack Macedonian/Albanian month names, so they live here.
const MONTHS: Record<string, { short: string[]; long: string[] }> = {
  en: {
    short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    long: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
  mk: {
    short: ['јан', 'фев', 'мар', 'апр', 'мај', 'јун', 'јул', 'авг', 'сеп', 'окт', 'ное', 'дек'],
    long: ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'],
  },
  sq: {
    short: ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'korr', 'gush', 'sht', 'tet', 'nën', 'dhj'],
    long: ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'],
  },
};
