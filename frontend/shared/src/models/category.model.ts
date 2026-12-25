export interface Category {
  id: string;
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  sortOrder: number;
  // Splits the homepage (and the shop page's filter chips) into two separate groups — "Shop by
  // occasion" (false, the default) and "Shop by type" (true) — editable any time.
  isProductType: boolean;
  // The homepage tile photo the owner picked for this category (see CategoriesApi.setShowcase);
  // null = automatic: the shop shows a gift from the category (see covers()).
  sampleImageUrl: string | null;
  /** Offered in the menu (phone drawer, computer menu, home pills). */
  showInMenu: boolean;
  /** The one category featured first in the menu, with its own design. */
  isFeatured: boolean;
  /** Products in it; the shop leaves out categories with none. */
  productCount?: number;
  /** The owner's first products in this category, in order. */
  pinnedProductIds?: string[] | null;
  /** Id of an icon in the shop's pack (@dekora/ui › CATEGORY_ICONS); null = guessed from the name. */
  icon?: string | null;
}

export interface UpdateCategoryMenuRequest {
  order: string[];
  hidden: string[];
  featuredId: string | null;
}

export interface CreateCategoryRequest {
  name: string;
  nameEn?: string | null;
  nameSq?: string | null;
  isProductType?: boolean;
  /** Left out or null = automatic. */
  icon?: string | null;
}

export interface SetCategoryIconRequest {
  icon: string | null;
}

export interface UpdateCategoryRequest {
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  isProductType: boolean;
}
