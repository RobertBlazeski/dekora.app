import { PeopleTabs } from '../../components/people-tabs/people-tabs';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ReviewAdmin, ReviewStats, ReviewStatus, ShopSettings } from '@dekora/shared';
import { ReviewsApi } from '../../core/api/reviews.api';
import { ShopSettingsApi } from '../../core/api/shop-settings.api';

type View = 'waiting' | 'approved' | 'hidden' | 'all';

/**
 * Reviews (docs/06 › Customers & reviews): new reviews wait here until the owner approves them;
 * approving gives a signed-in reviewer their review coins.
 */
@Component({
  selector: 'app-reviews',
  imports: [PeopleTabs, DatePipe, DecimalPipe],
  templateUrl: './reviews.html',
  styleUrl: './reviews.scss',
})
export class Reviews {
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly settingsApi = inject(ShopSettingsApi);

  protected readonly reviews = signal<ReviewAdmin[]>([]);
  protected readonly stats = signal<ReviewStats | null>(null);
  protected readonly settings = signal<ShopSettings | null>(null);
  protected readonly minRating = signal(0);
  protected readonly view = signal<View | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly confirmId = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  protected starString(n: number): string {
    const r = Math.max(0, Math.min(5, Math.round(n)));
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }

  protected readonly counts = computed(() => {
    const list = this.reviews();
    return {
      waiting: list.filter((r) => r.status === 'waiting').length,
      approved: list.filter((r) => r.status === 'approved').length,
      hidden: list.filter((r) => r.status === 'hidden').length,
      all: list.length,
    };
  });
  /** Opens on "Waiting" when something needs approving, otherwise on everything. */
  protected readonly activeView = computed<View>(() => this.view() ?? (this.counts().waiting ? 'waiting' : 'all'));

  protected readonly filteredReviews = computed(() => {
    const v = this.activeView();
    return this.reviews().filter((r) => r.rating >= this.minRating() && (v === 'all' || r.status === v));
  });

  protected readonly maxBreakdownCount = computed(() => Math.max(1, ...(this.stats()?.breakdown.map((b) => b.count) ?? [1])));
  protected readonly roundedAverage = computed(() => Math.round(this.stats()?.averageRating ?? 0));
  protected readonly coinsForReview = computed(() => this.settings()?.coinsForReview ?? 20);

  constructor() {
    this.reload();
    this.settingsApi.get().subscribe({ next: (s) => this.settings.set(s), error: () => {} });
  }

  private reload(): void {
    this.reviewsApi.getAll().subscribe((reviews) => this.reviews.set(reviews));
    this.reviewsApi.getStats().subscribe((stats) => this.stats.set(stats));
  }

  protected setMinRating(rating: number): void {
    this.minRating.set(rating);
  }

  protected setStatus(r: ReviewAdmin, status: ReviewStatus): void {
    this.busyId.set(r.id);
    this.reviewsApi.setStatus(r.id, status).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.reviews.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.reviewsApi.getStats().subscribe((stats) => this.stats.set(stats));
        const coins = status === 'approved' && updated.coinsAwarded && !r.coinsAwarded;
        this.flash(
          status === 'approved'
            ? coins
              ? `Approved. ${r.reviewerName} got +${this.coinsForReview()} coins.`
              : 'Approved. It shows in the shop now.'
            : status === 'hidden'
              ? 'Hidden from the shop.'
              : 'Moved back to waiting.',
        );
      },
      error: () => {
        this.busyId.set(null);
        this.flash('Could not change it. Try again.');
      },
    });
  }

  protected delete(review: ReviewAdmin): void {
    this.busyId.set(review.id);
    this.reviewsApi.delete(review.id).subscribe(() => {
      this.busyId.set(null);
      this.confirmId.set(null);
      this.flash('Review deleted.');
      this.reload();
    });
  }

  /** "New reviews go live: after I approve / straight away" (ShopSettings.AutoApproveReviews). */
  protected toggleAutoApprove(): void {
    const s = this.settings();
    if (!s) return;
    const next = { ...s, autoApproveReviews: !s.autoApproveReviews };
    this.settings.set(next);
    this.settingsApi.update(next).subscribe({
      next: (saved) => {
        this.settings.set(saved);
        this.flash(saved.autoApproveReviews ? 'New reviews now go live straight away.' : 'New reviews now wait for your approval.');
      },
      error: () => {
        this.settings.set(s);
        this.flash('Could not save. Try again.');
      },
    });
  }

  private timer: ReturnType<typeof setTimeout> | undefined;
  private flash(msg: string): void {
    this.toast.set(msg);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.toast.set(null), 3200);
  }
}
