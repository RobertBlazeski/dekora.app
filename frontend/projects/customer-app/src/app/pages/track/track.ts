import { OwnPicture } from '../../ui/own-picture';
import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { MyOrdersService } from '../../core/my-orders.service';
import { SeoService } from '../../core/seo.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderStatus, TrackedOrder, resolveAssetUrl } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { OrdersApi } from '../../core/api/orders.api';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDay } from '../../core/dates';
import { formatDen } from '../../core/money';
import { texts } from '../../core/texts';
import { productNames } from '../../core/product-name';
import { Icon } from '../../ui/icon';
import { GoogleReview } from '../../components/google-review/google-review';

const STEP: Record<OrderStatus, number> = {
  PendingConfirmation: 0,
  Confirmed: 0,
  Preparing: 1,
  Shipped: 2,
  Delivered: 3,
  Cancelled: -1,
};

/** Track order without an account (prototype Track.dc.html). */
@Component({
  selector: 'app-track',
  imports: [RouterLink, TranslatePipe, EmText, Icon, GoogleReview, OwnPicture],
  templateUrl: './track.html',
  styleUrl: './track.scss',
})
export class Track {
  private readonly seoInit = (() => {
    const tr = inject(TranslationService);
    inject(SeoService).set({ title: tr.translate('ui.seo.trackTitle'), description: tr.translate('ui.seo.trackDesc'), path: 'track' });
    return true;
  })();

  private readonly api = inject(OrdersApi);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly translation = inject(TranslationService);
  protected readonly number = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('number') ?? '');
  protected readonly phone = signal('');
  protected readonly loading = signal(false);
  protected readonly notFound = signal(false);
  protected readonly order = signal<TrackedOrder | null>(null);

  protected readonly step = computed(() => (this.order() ? STEP[this.order()!.status] : 0));
  protected readonly steps = computed(() =>
    this.order()?.isTetovo
      ? ['ui.tr.received', 'ui.tr.wrapping', 'ui.tr.ready', 'ui.tr.pickedUp']
      : ['ui.tr.received', 'ui.tr.wrapping', 'ui.tr.withEls', 'ui.tr.delivered'],
  );
  protected readonly titleKey = computed(() => {
    const o = this.order();
    if (!o) return '';
    if (o.status === 'Cancelled') return 'ui.tr.tCancelled';
    const s = this.step();
    if (o.isTetovo) return ['ui.tr.tReceived', 'ui.tr.tWrapping', 'ui.tr.tReady', 'ui.tr.tPickedUp'][s];
    return ['ui.tr.tReceived', 'ui.tr.tWrapping', 'ui.tr.tWithEls', 'ui.tr.tDelivered'][s];
  });
  protected readonly fill = computed(() => [12, 40, 72, 100][Math.max(0, this.step())]);
  protected readonly dateText = computed(() => {
    const d = this.order()?.preferredDate;
    if (!d) return '';
    const l = this.translation.currentLocale();
    return formatDay(d, l);
  });

  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected img(u: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, u, 320);
  }

  // ---------- orders looked up or placed on this device (nothing is sent anywhere) ----------
  private readonly orders = inject(MyOrdersService);
  protected readonly nameOf = productNames();
  protected readonly mine = this.orders.list;
  protected readonly others = computed(() => this.mine().filter((m) => m.number !== this.order()?.orderNumber));
  protected readonly t = texts({ mk: { another: 'Друга нарачка' }, en: { another: 'Another order' }, sq: { another: 'Porosi tjetër' } });
  protected open(m: { number: string; phone: string }): void {
    this.number.set(m.number);
    this.phone.set(m.phone);
    this.find();
  }
  /** Where the box is on the road, in % of the drawing. */
  protected readonly spot = computed(() => [{ x: 11, y: 52 }, { x: 40, y: 20 }, { x: 72, y: 56 }, { x: 88, y: 24 }][Math.max(0, this.step())]);

  constructor() {
    // Straight from "order received": their own order opens by itself.
    const m = this.mine().find((x) => x.number === this.number());
    if (this.browser && m) queueMicrotask(() => this.open(m));
  }

  protected find(): void {
    if (!this.number().trim() || !this.phone().trim()) {
      this.notFound.set(true);
      return;
    }
    this.loading.set(true);
    this.notFound.set(false);
    this.api.track(this.number().trim(), this.phone().trim()).subscribe({
      next: (o) => {
        this.order.set(o);
        this.orders.remember({ number: o.orderNumber, phone: this.phone().trim() });
        this.loading.set(false);
        if (this.browser) scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: () => {
        this.order.set(null);
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }
}
