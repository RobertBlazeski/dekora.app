# 01 · Brief and business rules

## The business
Dekora makes hand-wrapped gifts in Tetovo, North Macedonia: bouquets, balloon sets, gift boxes, wedding and event décor. **There is no physical shop**: the team works from home and sells mostly through Instagram (@dekora.mk). The 2nd anniversary is 15 January; the next big push is Valentine's.

## The feel
Charming, soft, elegant, handmade. Not "AI-generated", not template-looking.
- Cream paper backgrounds, burgundy for anything you can press, Playfair Display italic accents.
- Rounded everywhere: no sharp corners on images, buttons or cards.
- **No dark brown** buttons or details. Actions are burgundy `#8E1330`.
- Small, warm motion: ribbons that draw themselves, parcels that wrap, hearts that pop.

## Rules that must never be broken

### Delivery (ELS Kargo)
- Courier is **ELS Kargo**. Usual time **3–7 days**. Copy must never promise faster.
- Customers choose **"As soon as possible" (3–7 days)** or **"Preferred date"**.
- **Sunday: no delivery, ever.** Sundays are shown but disabled.
- **Saturday: only pickup at the customer's nearest ELS Kargo office**, never home delivery.
- Owner can mark extra closed dates (holidays). For Valentine's 2027, **Friday 12 February is the last home-delivery day** (14 Feb is a Sunday).
- **One delivery fee for every city** (set in Settings). Optional free-delivery threshold.

### Tetovo
- Tetovo orders are **not couriered**. The customer is told: *"We'll call you to arrange a pickup time and place."* No delivery fee.
- In the dashboard these orders show **"Tetovo pickup · arrange by phone"**, and their statuses are *New → Wrapping → Ready for pickup → Picked up*.
- Never write "shop", "store address" or "opening hours". Location is shown as **"Tetovo · online only"**.

### Payment
- **Cash only.** Cash on delivery to the ELS courier, or cash at pickup in Tetovo.
- Do not show card payment. (The `PaymentMethod.Card` enum may stay in code, unused.)
- Owner-created orders can be marked "Already paid".
- Every cash order needs a **confirmation call** before wrapping (dashboard flag).

### No gift-recipient fields
Checkout must **not** ask for a recipient name / "from" name. The buyer is the person who pays the courier.

### Personalisation
- **Lettering**: vinyl lettering **on the ribbon** for bouquets and boxes, **on the balloon** for balloon products. Never both. A product's type of lettering is set per product.
- **Handwritten card** with a message (optional per product).
- **Free until 14 February**, then **100 ден** (both dates and price editable in Storefront → Personalisation price).
- Max letters: ribbon 28, balloon 16 (editable).
- Optional "describe what you want" free-text box per product.

### Dekora coins (loyalty points)
- The loyalty points are called **Dekora coins** everywhere customers see them, always shown with the coin icon (`assets/icons/dekora-coin.svg`).
- Existing points fields in the database stay (`Points`, `PointsEarned`, `PointsSpent`, …); only the wording and visuals change.
- Rules are editable in Settings → Coins: earn rate, value per coin, coins for a review, minimum to spend.

### Instagram DM ordering
Instagram can't pre-fill a DM. So "DM" on a product:
1. Builds a message: product, size, colours, lettering, and a **deep link** `https://dekora.mk/p/{slug}?size=…&ribbon=…&paper=…&text=…`.
2. Copies it to the clipboard and opens `https://ig.me/m/dekora.mk`.
3. The customer pastes and sends it.
4. In the dashboard: **Orders → New order → "Paste the Dekora link from the DM"** reads the link and fills in product, options and lettering.
5. Optionally count DM clicks as leads on the Overview.

### Languages
Macedonian (default), English, Albanian. The owner writes in Macedonian; **EN and AL are translated automatically on save** and marked as auto-translated. If the owner edits a translation by hand, mark it as edited and never overwrite it.

### Sales and promotions
- Shop-wide **sale**: name, % off, categories, start / end, optional promo code, countdown in the top strip. Can be paused with one switch.
- **Per-product** sale: % off or fixed sale price, optional end date. Per-size sale price is also possible.
- **Top strip** message with optional link and countdown; if no end date, the countdown restarts every 24 hours.

## Not in scope
Card payments, a physical shop, gift-recipient addresses.
