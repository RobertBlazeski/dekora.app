// Anyone can review; coins only go to an account with a delivered order of the product.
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
  /** Approved photos only (/uploads/rv-….jpg). */
  photos?: string[] | null;
  /** Only in the answer to the writer: coins this review brings them (0 = none). */
  coins?: number;
  /** Only in the answer to the writer: their photos wait for the owner. */
  photosWaiting?: boolean;
  /** Only in the answer to the writer: the coins come once their order is delivered. */
  coinsAfterDelivery?: boolean;
}

export type ReviewStatus = 'waiting' | 'approved' | 'hidden';

export interface ReviewAdmin extends Omit<Review, 'photos'> {
  productName: string;
  productNameEn?: string | null;
  productNameSq?: string | null;
  status: ReviewStatus;
  hasAccount: boolean;
  coinsAwarded: boolean;
  /** "Купено": the account has a delivered order of this product. */
  bought?: boolean;
  /** Coins given for this review so far. */
  coins?: number;
  photos?: ReviewPhotoAdmin[] | null;
}

export interface ReviewPhotoAdmin {
  id: string;
  /** Signed link: works for the owner before the photo is approved. */
  url: string;
  status: ReviewStatus;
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
