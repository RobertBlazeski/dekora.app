import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Review } from '@dekora/shared';
import { ReviewPhotoStrip } from '../../components/review-photos/review-photos';
import { ReviewsApi } from '../../core/api/reviews.api';
import { formatDay } from '../../core/dates';
import { fill, texts } from '../../core/texts';
import { TranslationService } from '../../i18n/translation.service';

export interface ReviewedTeddy { id: string; slug: string | null; name: string }

/**
 * What people said about the teddies. Every teddy has its own page only for reviews (the guard
 * sends everything else here), so this is where their reviews are seen: the chosen one first,
 * then the others, each saying which teddy it is about.
 */
@Component({
  selector: 'fr-teddy-reviews',
  imports: [RouterLink, ReviewPhotoStrip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown().length) {
      <section class="tr" aria-labelledby="tr-h">
        <div class="tr-hd">
          <h2 id="tr-h">{{ t().title }}</h2>
          <p><span class="dk-stars" aria-hidden="true">{{ stars(avg()) }}</span> {{ fill(all().length === 1 ? t().sum1 : t().sum, { r: avgText(), n: all().length }) }}</p>
        </div>
        <ul>
          @for (r of shown(); track r.id) {
            <li>
              <div class="tr-top">
                <span class="dk-stars" [attr.aria-label]="fill(t().of5, { r: r.rating })">{{ stars(r.rating) }}</span>
                <span class="tr-when">{{ when(r) }}</span>
              </div>
              @if (r.text) {<p class="tr-tx">{{ r.text }}</p>}
              <dk-review-photo-strip [urls]="r.photos ?? []" />
              <p class="tr-by"><b>{{ r.reviewerName }}</b>@if (about(r); as a) {<span> · {{ a }}</span>}</p>
            </li>
          }
        </ul>
        <div class="tr-ft">
          @if (all().length > shown().length) {
            <button type="button" class="tr-more" (click)="many.set(true)">{{ fill(t().more, { n: all().length - shown().length }) }}</button>
          }
          @if (writeLink(); as w) {
            <a class="tr-write" [routerLink]="w" [queryParams]="{ review: 1 }">{{ t().write }}</a>
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .tr { margin: 30px 0 6px; }
    .tr-hd { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 14px; margin-bottom: 12px; }
    .tr-hd h2 { font: 400 clamp(22px, 5.6vw, 27px)/1.15 var(--font-display); margin: 0; }
    .tr-hd p { margin: 0; font-size: 14px; color: var(--color-muted); }
    .tr-hd .dk-stars { margin-right: 4px; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    @media (min-width: 760px) { ul { grid-template-columns: 1fr 1fr; } }
    li { background: var(--color-card); border-radius: 18px; padding: 14px 16px 13px; box-shadow: 0 1px 0 rgba(43, 30, 33, .04); }
    .tr-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .tr-when { font-size: 12.5px; color: var(--color-muted); }
    .tr-tx { margin: 8px 0 0; font-size: 15px; line-height: 1.45; color: var(--color-ink); text-wrap: pretty; }
    dk-review-photo-strip { display: block; margin-top: 8px; }
    .tr-by { margin: 9px 0 0; font-size: 13.5px; color: var(--color-muted); }
    .tr-by b { color: var(--color-ink); font-weight: 600; }
    .tr-ft { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: center; margin-top: 12px; }
    .tr-more, .tr-write { min-height: 44px; display: inline-flex; align-items: center; font-size: 15px; font-weight: 600; color: var(--color-burgundy); text-decoration: none; }
    .tr-more { padding: 0 18px; border-radius: 22px; background: var(--color-card); box-shadow: inset 0 0 0 1px var(--color-line, rgba(43, 30, 33, .12)); }
    .tr-write { text-decoration: underline; text-underline-offset: 3px; }
  `,
})
export class TeddyReviews {
  /** All the teddies on the page; their reviews are fetched together. */
  readonly teddies = input.required<ReviewedTeddy[]>();
  /** The chosen teddy: its reviews come first, and „write a review“ is for it. */
  readonly chosen = input<string | null>(null);

  private readonly api = inject(ReviewsApi);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly locale = inject(TranslationService).currentLocale;
  protected readonly fill = fill;
  protected readonly t = texts({
    mk: { title: 'Што кажаа за мечињата', sum1: '{r} од 5 · 1 мислење', sum: '{r} од 5 · {n} мислења', of5: '{r} од 5', more: 'Уште {n}', write: 'Купивте мече? Оставете мислење' },
    en: { title: 'What people said about the teddies', sum1: '{r} out of 5 · 1 review', sum: '{r} out of 5 · {n} reviews', of5: '{r} out of 5', more: '{n} more', write: 'Bought a teddy? Leave a review' },
    sq: { title: 'Çfarë thanë për arushët', sum1: '{r} nga 5 · 1 vlerësim', sum: '{r} nga 5 · {n} vlerësime', of5: '{r} nga 5', more: 'Edhe {n}', write: 'Keni blerë një arush? Lini një vlerësim' },
  });

  private readonly reviews = signal<Review[]>([]);
  protected readonly many = signal(false);
  private asked = '';

  constructor() {
    effect(() => {
      const ids = this.teddies().map((x) => x.id).sort().join(',');
      if (!this.browser || !ids || ids === this.asked) return;
      this.asked = ids;
      untracked(() => this.api.getForProducts(ids.split(',')).subscribe({ next: (r) => this.reviews.set(r), error: () => (this.asked = '') }));
    });
  }

  protected readonly all = computed(() => {
    const c = this.chosen();
    return [...this.reviews()].sort((a, b) => +(b.productId === c) - +(a.productId === c) || +(!!b.text) - +(!!a.text) || b.createdAt.localeCompare(a.createdAt));
  });
  protected readonly shown = computed(() => (this.many() ? this.all() : this.all().slice(0, 4)));
  protected readonly avg = computed(() => {
    const r = this.reviews();
    return r.length ? r.reduce((s, x) => s + x.rating, 0) / r.length : 0;
  });
  protected readonly avgText = computed(() => (Math.round(this.avg() * 10) / 10).toLocaleString(this.locale() === 'en' ? 'en' : 'mk'));
  protected readonly writeLink = computed(() => {
    const x = this.teddies().find((t) => t.id === this.chosen());
    return x ? ['/', this.locale(), 'product', x.slug || x.id] : null;
  });

  protected stars(n: number): string {
    const k = Math.round(n);
    return '★★★★★'.slice(0, k) + '☆☆☆☆☆'.slice(0, 5 - k);
  }
  protected when(r: Review): string {
    return formatDay(new Date(r.createdAt), this.locale(), { month: 'short', year: true });
  }
  protected about(r: Review): string | null {
    return this.teddies().find((x) => x.id === r.productId)?.name ?? null;
  }
}
