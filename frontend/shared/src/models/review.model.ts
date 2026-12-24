// Open review system — no login or purchase required, per the approved product-page spec.
export interface CreateReviewRequest {
  productId: string;
  rating: number;
  text: string;
  reviewerName: string | null;
}

export interface Review {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  text: string;
  createdAt: string;
}

export type ReviewStatus = 'waiting' | 'approved' | 'hidden';

export interface ReviewAdmin extends Review {
  productName: string;
  productNameEn?: string | null;
  productNameSq?: string | null;
  status: ReviewStatus;
  hasAccount: boolean;
  coinsAwarded: boolean;
}

export interface RatingBreakdown {
  rating: number;
  count: number;
}

export interface ReviewStats {
  totalReviews: number;
  averageRating: number;
  breakdown: RatingBreakdown[];
  /** Reviews waiting for the owner's approval. */
  waiting: number;
}
