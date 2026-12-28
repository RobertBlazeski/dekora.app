/** The drawing of a box beside its sizes: the owner's choices, never a photo. */
export type BoxShape = 'heart' | 'round';
export type BoxSweet = 'ferrero' | 'raffaello' | 'chocolate';
export type BoxPattern = 'half' | 'diagonal' | 'rows' | 'middle' | 'band' | 'mixed';
/** x, y in a 100 × 100 picture around 0,0; 0 = rose, 1 = chocolate. */
export type BoxCell = [number, number, 0 | 1];
export interface BoxLook {
  shape: BoxShape;
  sweet: BoxSweet;
  pattern: BoxPattern;
  /** Roses and chocolates change sides. */
  flip: boolean;
  /** The colour of the box, #rrggbb. */
  box: string;
  /** Rose colour; null = the product's own. */
  tone?: string | null;
  /** Per size, by its name. `cells`: arranged by hand. */
  sizes: { name: string; r: number; s: number; cells?: BoxCell[] | null }[];
}

export type LetteringType = 'ribbon' | 'balloon' | 'none';

import { ProductCategory } from './enums';

export interface ProductImage {
  id: string;
  url: string;
  colorTag: string | null;
}

export interface ProductSize {
  id: string;
  name: string;
  description: string | null;
  // Absolute price for this size — NOT added on top of basePrice. Picking this size replaces
  // the price outright (e.g. Small = 450 ден total, not basePrice + 450).
  price: number;
  discountedPrice: number | null;
  nameEn?: string | null;
  nameSq?: string | null;
  descriptionEn?: string | null;
  descriptionSq?: string | null;
  /** The shop-wide sale skips this size. */
  noShopSale?: boolean;
  /** Roses in this size (owner's number or read from "25 рози"); null = not a rose count. */
  roseCount?: number | null;
  /** Owner views: the size's own sale price. */
  ownDiscountedPrice?: number | null;
}

/** Customer-chosen amount: the fee for amounts up to `upTo` (the last step covers anything bigger). */
export interface CustomSizeStep {
  upTo: number;
  fee: number;
}

export interface ProductColor {
  id: string;
  name: string;
  nameEn?: string | null;
  nameSq?: string | null;
  hexValue: string;
  soldOut: boolean;
}

// Owner-defined named group of swatches (e.g. "Box color", "Rose color", "Balloon color") —
// a product has only the groups the owner actually added, not a fixed set.
export interface ProductColorGroup {
  id: string;
  name: string;
  nameEn?: string | null;
  nameSq?: string | null;
  sortOrder: number;
  colors: ProductColor[];
}

export interface ProductExtra {
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  price: number;
  // Opt-in per extra — when true, the product page shows a text box once the customer picks
  // this extra (e.g. "Personalized name tag"), for what to actually put on it.
  customTextEnabled: boolean;
}

/** A size as the lists know it: its price now and what's in it. */
export interface ListSize {
  name: string;
  nameEn?: string | null;
  nameSq?: string | null;
  price: number;
  roseCount?: number | null;
  note?: string | null;
  noteEn?: string | null;
  noteSq?: string | null;
}

export interface ProductListItem {
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  basePrice: number;
  lowestPrice: number;
  isDiscounted: boolean;
  discountPercent: number | null;
  categories: ProductCategory[];
  soldOut: boolean;
  isTrending: boolean;
  isFeatured: boolean;
  primaryImageUrl: string | null;
  trendingOrder?: number | null;
  /** Readable web address part, e.g. "buket-blagodaram". */
  slug?: string | null;
  /** A small gift offered in "Complete the gift" (teddy, chocolates, a card...). */
  isAddon?: boolean;
  /** More than one price: only then the shop writes "од". */
  hasPriceRange?: boolean;
  /** One thing in several colours (the 40 cm teddies) is one card in the shop. */
  familyKey?: string | null;
  familyLabel?: string | null;
  familyLabelEn?: string | null;
  familyLabelSq?: string | null;
  colorFamily?: string | null;
  /** Two or more fixed sizes, the smallest price first; absent when there is nothing to choose. */
  sizes?: ListSize[] | null;
  /** bear | bouquet | box | sweets | … */
  kind?: string | null;
  /** ribbon | balloon | none; null when the owner hasn't said. */
  letteringType?: 'ribbon' | 'balloon' | 'none' | null;
}

/** One card in the "Complete the gift" row (GET /products/addons). */
export interface AddonSuggestion {
  /** Adding it reaches free delivery. */
  closesFreeDelivery?: boolean;
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  slug: string | null;
  basePrice: number;
  lowestPrice: number;
  isDiscounted: boolean;
  primaryImageUrl: string | null;
  isAddon: boolean;
  /** More than one size or colour to choose: the card opens the quick view. */
  hasOptions: boolean;
  /** Real orders that had this together with what's in the bag. */
  orderedTogether: number;
  /** The size that fits the gift best (its price is lowestPrice). */
  suggestedSize?: string | null;
}

export interface ProductDetail {
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionSq: string | null;
  basePrice: number;
  discountedPrice: number | null;
  categories: ProductCategory[];
  tags: string[];
  // Subset of categories the owner picked this product's photo to represent on the homepage
  // "shop by occasion" tile — see Category.sampleImageUrl.
  showcaseCategories: string[];
  soldOut: boolean;
  isTrending: boolean;
  isFeatured: boolean;
  /** The owner's drawing of the box beside its sizes; null = none. */
  boxLook?: BoxLook | null;
  sizesEnabled: boolean;
  customSizeEnabled: boolean;
  customSizeUnitPrice: number | null;
  customSizeUnitLabel: string | null;
  customSizeBaseFee: number | null;
  extrasEnabled: boolean;
  // Opt-in per product — shows a free-text box on the product page for the customer to describe
  // exactly what they want (e.g. a specific design/sticker request, which cardstock color, etc).
  customTextEnabled: boolean;
  images: ProductImage[];
  sizes: ProductSize[];
  colorGroups: ProductColorGroup[];
  extras: ProductExtra[];
  /** 'ribbon' | 'balloon' | 'none'; null = decided from the product's type. */
  letteringType: LetteringType | null;
  cardEnabled: boolean;
  slug?: string | null;
  isAddon?: boolean;
  /** Add-ons the owner wants shown first with this product, in order (max 6). */
  addonProductIds?: string[];
  /** Add-ons never offered with this product. */
  addonExcludedIds?: string[];
  customSizeUnitLabelEn?: string | null;
  customSizeUnitLabelSq?: string | null;
  customSizeMin?: number | null;
  customSizeMax?: number | null;
  customSizeSteps?: CustomSizeStep[];
  /** What it's made of (owner's setting and automatic). */
  traits?: ProductTraits;
  /** Products sharing a family show as one card in the shop ("Плишано мече 1 м · 4 бои"). */
  familyKey?: string | null;
  familyLabel?: string | null;
  familyLabelEn?: string | null;
  familyLabelSq?: string | null;
}

export interface UpsertProductImageRequest {
  url: string;
  colorTag: string | null;
}

export interface UpsertProductSizeRequest {
  name: string;
  description: string | null;
  price: number;
  discountedPrice: number | null;
  noShopSale?: boolean;
  /** How many roses this size has; the shop shows "Колку рози?" and the price per rose. */
  roseCount?: number | null;
}

export interface UpsertProductColorRequest {
  name: string;
  hexValue: string;
  soldOut: boolean;
}

export interface UpsertProductColorGroupRequest {
  name: string;
  sortOrder: number;
  colors: UpsertProductColorRequest[];
}

export interface UpsertProductExtraRequest {
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  price: number;
  customTextEnabled: boolean;
}

export interface UpsertProductRequest {
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionSq: string | null;
  basePrice: number;
  discountedPrice: number | null;
  categories: ProductCategory[];
  tags: string[];
  showcaseCategories: string[];
  soldOut: boolean;
  /** Not sent = keep; shape 'none' = no drawing. */
  boxLook?: BoxLook | { shape: 'none' } | null;
  sizesEnabled: boolean;
  customSizeEnabled: boolean;
  customSizeUnitPrice: number | null;
  customSizeUnitLabel: string | null;
  customSizeBaseFee: number | null;
  extrasEnabled: boolean;
  customTextEnabled: boolean;
  images: UpsertProductImageRequest[];
  sizes: UpsertProductSizeRequest[];
  colorGroups: UpsertProductColorGroupRequest[];
  extras: UpsertProductExtraRequest[];
  letteringType?: LetteringType | null;
  cardEnabled?: boolean;
  isAddon?: boolean;
  addonProductIds?: string[];
  addonExcludedIds?: string[];
  customSizeMin?: number | null;
  customSizeMax?: number | null;
  customSizeSteps?: CustomSizeStep[];
  /** Main colour; null = read from the name. Used to match teddies and add-ons. */
  colorFamily?: string | null;
  hasRoses?: boolean | null;
  hasBear?: boolean | null;
  hasSweets?: boolean | null;
}

/** GET /products/authoring-hints: what the editor learns from the owner's own products. */
export interface ColourGroupHint {
  name: string;
  colors: { name: string; hexValue: string }[];
  usedIn: number;
  lastProduct: string;
}
export interface AuthoringHints {
  colourGroups: ColourGroupHint[];
  tags: { tag: string; count: number }[];
}

/** "Направете го посебен": small = Со додаток, big = Голем гест (GET /products/{id}/versions). */
/** "Смени": similar things, bigger ones, or a teddy with sweets; each option replaces the item. */
export interface SwapGroup {
  key: 'similar' | 'bigger' | 'pair';
  options: AddonSuggestion[][];
}

export interface GiftVersion {
  key: 'small' | 'big';
  items: AddonSuggestion[];
}

/** What a gift is made of: the owner's setting (null = automatic) and the automatic value. */
export interface ProductTraits {
  colorFamily: string | null;
  hasRoses: boolean | null;
  hasBear: boolean | null;
  hasSweets: boolean | null;
  autoColorFamily: string | null;
  autoHasRoses: boolean;
  autoHasBear: boolean;
  autoHasSweets: boolean;
}
