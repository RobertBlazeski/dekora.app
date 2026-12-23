import { Component, computed, inject, signal } from '@angular/core';
import { SeoService } from '../../core/seo.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderStatus, TrackedOrder, resolveAssetUrl } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { OrdersApi } from '../../core/api/orders.api';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../home/home';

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
  imports: [RouterLink, TranslatePipe, EmText],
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
    return new Date(d + 'T12:00:00').toLocaleDateString(l === 'mk' ? 'mk-MK' : l === 'sq' ? 'sq-AL' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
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
        this.loading.set(false);
      },
      error: () => {
        this.order.set(null);
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }
}
