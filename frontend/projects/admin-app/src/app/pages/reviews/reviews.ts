import { PeopleTabs } from '../../components/people-tabs/people-tabs';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ReviewAdmin, ReviewStats } from '@dekora/shared';
import { ReviewsApi } from '../../core/api/reviews.api';

@Component({
  selector: 'app-reviews',
  imports: [PeopleTabs, DatePipe, DecimalPipe],
  templateUrl: './reviews.html',
  styleUrl: './reviews.scss',
})
export class Reviews {
  private readonly reviewsApi = inject(ReviewsApi);

  protected readonly reviews = signal<ReviewAdmin[]>([]);
  protected readonly stats = signal<ReviewStats | null>(null);
  protected readonly minRating = signal(0);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly confirmId = signal<string | null>(null);

  protected starString(n: number): string {
    const r = Math.max(0, Math.min(5, Math.round(n)));
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }

  protected readonly filteredReviews = computed(() =>
    this.reviews().filter((r) => r.rating >= this.minRating()),
  );

  protected readonly maxBreakdownCount = computed(() =>
    Math.max(1, ...(this.stats()?.breakdown.map((b) => b.count) ?? [1])),
  );

  protected readonly roundedAverage = computed(() => Math.round(this.stats()?.averageRating ?? 0));

  constructor() {
    this.reload();
  }

  private reload(): void {
    this.reviewsApi.getAll().subscribe((reviews) => this.reviews.set(reviews));
    this.reviewsApi.getStats().subscribe((stats) => this.stats.set(stats));
  }

  protected setMinRating(rating: number): void {
    this.minRating.set(rating);
  }

  protected delete(review: ReviewAdmin): void {
    this.deletingId.set(review.id);
    this.reviewsApi.delete(review.id).subscribe(() => {
      this.deletingId.set(null);
      this.confirmId.set(null);
      this.reload();
    });
  }
}
