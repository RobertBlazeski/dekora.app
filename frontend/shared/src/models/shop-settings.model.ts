export type DayKind = 'home' | 'office' | 'none';

/** Owner-editable shop settings (Storefront + Settings). The public copy has promoCode = null. */
export interface ShopSettings {
  deliveryFee: number;
  freeDeliveryOver: number | null;
  usualDeliveryText: string;
  /** Monday..Saturday. Sunday is always 'none'. */
  weekdays: DayKind[];
  closedDates: string[]; // yyyy-MM-dd
  coinsPer100Den: number;
  coinValueDen: number;
  coinsForReview: number;
  /** A review with an approved photo: this many in total. */
  coinsForPhotoReview?: number;
  coinsMinimumToSpend: number;
  /** Welcome coins for creating an account. */
  signupBonusCoins?: number;
  personalisationFreeUntil: string | null; // yyyy-MM-dd, free up to and including this day
  personalisationPrice: number;
  /** The handwritten card's price once the free period ends. */
  cardPrice?: number;
  ribbonMaxLetters: number;
  balloonMaxLetters: number;
  autoApproveReviews: boolean;
  saleEnabled: boolean;
  saleName: string;
  saleNameEn: string | null;
  saleNameSq: string | null;
  salePercent: number;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  saleCategories: string[];
  promoEnabled: boolean;
  promoCode: string | null;
  promoPercent: number;
  dmGreeting?: string | null;
  dmGreetingEn?: string | null;
  dmGreetingSq?: string | null;
  metaPixelId?: string | null;
  googleAnalyticsId?: string | null;
  googleSiteVerification?: string | null;
  /** The Google review link; empty = nothing about Google reviews is shown. */
  googleReviewUrl?: string | null;
  saleActiveNow?: boolean;
  promoActiveNow?: boolean;
}

export interface PromoResult {
  valid: boolean;
  code: string | null;
  percent: number;
}
