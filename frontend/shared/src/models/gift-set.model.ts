export type GiftSetAudience = 'her' | 'mom' | 'kid';

export interface GiftSetItem {
  productId: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  slug: string | null;
  imageUrl: string | null;
  size: string | null;
  price: number;
  /** A colour (or amount) to choose first: the set opens on the product page. */
  needsChoice: boolean;
  soldOut: boolean;
}

export interface GiftSet {
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionSq: string | null;
  audience: GiftSetAudience;
  occasion: string | null;
  active: boolean;
  sortOrder: number;
  items: GiftSetItem[];
  /** Always the sum of the products as priced now. */
  total: number;
}

export interface GiftSetsNow {
  season: string | null;
  daysLeft: number | null;
  sets: GiftSet[];
}

export interface GiftSetRequest {
  name: string;
  description: string | null;
  audience: GiftSetAudience;
  occasion: string | null;
  active: boolean;
  productIds: string[];
  productSizes: string[];
}
