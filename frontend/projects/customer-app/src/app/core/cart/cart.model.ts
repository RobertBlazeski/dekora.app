import { SelectedColorChoice } from '@dekora/shared';

// Client-side only, per the handoff spec — the cart is never persisted server-side, only
// submitted as a whole at checkout (see CreateOrderRequest).
export interface CartItem {
  // Client-generated line id — distinct from productId, since the same product with
  // different size/color/extras is a separate line.
  id: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  selectedSize: string | null;
  selectedColors: SelectedColorChoice[];
  /** Colour groups left alone: made as in the photo ("Рози: како на сликата"). */
  asPhoto?: string[];
  customText: string | null;
  selectedExtras: string[];
  // "{ExtraName}: {what the customer typed}" — only for extras that have their own custom-text
  // box enabled and that the customer actually filled in. Kept separate from selectedExtras
  // since the server matches those against Product.Extras[].Name exactly for pricing.
  extraCustomTexts: string[];
  customSizeQuantity: number | null;
  // Redesign personalisation — shown in the Bag and Checkout. (Sent to the API inside customText
  // until the order API gets its own lettering/card fields.)
  lettering?: string | null;
  letteringType?: 'ribbon' | 'balloon' | 'none' | null;
  cardMessage?: string | null;
  /** The customer's own "anything else" note for this line (customText is rebuilt from these). */
  personalNote?: string | null;
  /**
   * A bouquet from „Составете свој букет“: its code (the server reads and prices it), what it is in
   * words, and the colour of its first roses (so the suggestions see a bouquet in that colour).
   */
  design?: string | null;
  designLines?: string[];
  designTone?: string | null;
}
