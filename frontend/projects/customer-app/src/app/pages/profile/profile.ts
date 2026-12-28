import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { Order, OrderItem, resolveAssetUrl } from '@dekora/shared';
import { Coin, EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
import { OrdersApi } from '../../core/api/orders.api';
import { AuthService } from '../../core/auth/auth.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { Locale, SUPPORTED_LOCALES } from '../../i18n/locale';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { productNames } from '../../core/product-name';
import { texts } from '../../core/texts';
import { formatDay } from '../../core/dates';
import { formatDen } from '../../core/money';

const STEP: Record<string, number> = { PendingConfirmation: 0, Confirmed: 0, Preparing: 1, Shipped: 2, Delivered: 3 };

/** My account & coins (prototype Account.dc.html). */
@Component({
  selector: 'app-profile',
  imports: [TranslatePipe, RouterLink, Coin, EmText],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  protected readonly nameOf = productNames();
  protected readonly t = texts({ mk: { people: 'Моите луѓе и датуми' }, en: { people: 'My people and dates' }, sq: { people: 'Njerëzit dhe datat e mia' } });
  private readonly router = inject(Router);
  /** From Settings: what a review of a gift they got is worth. */
  protected readonly reviewCoins = inject(ShopSettingsStore).reviewCoins;
  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly localeLabel: Record<Locale, string> = { mk: 'MK', en: 'EN', sq: 'AL' };

  protected readonly coinMin = signal(300);
  protected readonly coinValue = signal(0.6);
  protected readonly orders = signal<Order[]>([]);
  protected readonly loaded = signal(false);

  protected readonly firstName = computed(() => (this.auth.currentUser()?.fullName ?? '').trim().split(/\s+/)[0]);
  protected readonly balance = computed(() => this.auth.currentUser()?.points ?? 0);
  protected readonly worth = computed(() => formatDen(this.balance() * this.coinValue()));
  protected readonly progress = computed(() => Math.min(100, (this.balance() / this.coinMin()) * 100));
  protected readonly toNext = computed(() => Math.max(0, this.coinMin() - this.balance()));
  protected readonly pending = computed(() =>
    this.orders()
      .filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled')
      .reduce((s, o) => s + o.pointsEarned, 0),
  );

  protected readonly current = computed(() => this.orders().find((o) => o.status !== 'Delivered' && o.status !== 'Cancelled') ?? null);
  protected readonly past = computed(() => this.orders().filter((o) => o !== this.current()));
  /** Delivered items, one row per product (most recent first). */
  protected readonly toReview = computed(() => {
    const seen = new Set<string>();
    const rows: { item: OrderItem; order: Order }[] = [];
    for (const o of this.orders().filter((x) => x.status === 'Delivered')) {
      for (const it of o.items) {
        if (seen.has(it.productId)) continue;
        seen.add(it.productId);
        rows.push({ item: it, order: o });
      }
    }
    return rows.slice(0, 4);
  });

  constructor() {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/', this.translation.currentLocale(), 'login'], { replaceUrl: true });
      return;
    }
    this.auth.refreshCurrentUser();
    // The page is drawn in the browser after navigation, so land deliberately: on the coins card
    // for "My coins" links (#coins), otherwise at the top, never wherever the last page was.
    const fragment = inject(ActivatedRoute).snapshot.fragment;
    afterNextRender(() => {
      const el = fragment ? document.getElementById(fragment) : null;
      if (el) el.scrollIntoView({ block: 'start' });
      else window.scrollTo({ top: 0 });
    });
    inject(BusinessRulesApi).get().subscribe({
      next: (r) => {
        this.coinMin.set(r.pointsRedemptionMinimum);
        this.coinValue.set(r.pointsRedemptionValue);
      },
      error: () => {},
    });
    inject(OrdersApi).getMine().subscribe({
      next: (o) => {
        this.orders.set(o);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }

  protected link(...p: (string | number)[]): (string | number)[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected img(u: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, u, 320);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected date(iso: string): string {
    const l = this.translation.currentLocale();
    return formatDay(new Date(iso), l, { month: 'short', year: true });
  }
  protected step(o: Order): number {
    return STEP[o.status] ?? 0;
  }
  protected steps(o: Order): string[] {
    return o.isTetovo
      ? ['ui.tr.received', 'ui.tr.wrapping', 'ui.tr.ready', 'ui.tr.pickedUp']
      : ['ui.tr.received', 'ui.tr.wrapping', 'ui.tr.withEls', 'ui.tr.delivered'];
  }
  protected statusKey(o: Order): string {
    if (o.status === 'Cancelled') return 'ui.ac.sCancelled';
    if (o.status === 'Delivered') return o.isTetovo ? 'ui.tr.pickedUp' : 'ui.tr.delivered';
    return this.steps(o)[this.step(o)];
  }
  protected aim(o: Order): string {
    if (o.isTetovo) return this.translation.translate('ui.ac.aimTetovo');
    if (o.preferredDate) {
      const l = this.translation.currentLocale();
      const d = formatDay(o.preferredDate, l);
      return this.translation.translate('ui.ac.aimDate', { d });
    }
    return this.translation.translate('ui.ac.aimAsap');
  }
  /** Their own tap on a star keeps that star; "Leave a review" opens the form with none chosen. */
  protected reviewQuery(stars?: number): Record<string, number | string> {
    return { review: stars ?? 'write' };
  }
  protected switchLanguage(l: Locale): void {
    this.router.navigate(['/', l, 'profile']);
  }
  protected signOut(): void {
    this.auth.logout();
    this.router.navigate(['/', this.translation.currentLocale()]);
  }
}
