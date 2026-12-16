---
name: dekora-business-rules
description: Dekora's delivery, date, pricing, payment, coins and personalisation rules. Use for any work on checkout, orders, prices, delivery dates, Tetovo pickup, promo codes, sales, coins, lettering or the owner Orders page.
---

# Dekora business rules

Full text: `design-handoff/docs/01-brief-and-rules.md`. Data model: `design-handoff/docs/07-backend-and-data.md`. These rules must be enforced **on the server**; the UI only reflects them.

## Delivery
- Courier: ELS Kargo. Copy always says **3–7 days**; never promise faster.
- Modes: `ElsAsap` (3–7 days), `ElsPreferredDate`, `ElsOfficePickup` (any Saturday preferred date), `TetovoPickup`.
- Day rules (from `ShopSettings.Weekdays`): Mon–Fri home delivery by default; **Saturday = office pickup only**; **Sunday = never** (not editable). Closed dates from `ShopSettings.ClosedDates` are unavailable.
- Valentine's 2027: 14 Feb is a Sunday ⇒ **Friday 12 Feb is the last home-delivery day**; Saturday 13 Feb = office pickup.
- Earliest preferred date = today + dispatch lead time (respect `LastOrderTime`).
- **One delivery fee for every city** (`ShopSettings.DeliveryFee`, seeded 170 ден); optional `FreeDeliveryOver`.
- **Tetovo**: no courier, no fee, statuses New → Wrapping → Ready for pickup → Picked up. Customer copy: "We'll call you to arrange a pickup time and place." Owner copy: "Tetovo pickup · arrange by phone".
- There is **no physical shop**. Never write shop address, opening hours or "collect from our shop". Location text: "Tetovo · online only".

## Payment
- Cash only: on delivery (ELS courier) or at pickup (Tetovo). Hide card payment (`PaymentMethod.Card` stays in code unused).
- Manual owner orders may be "Already paid" (`IsPaid`).
- Every cash order needs a **confirmation call** before wrapping (`ConfirmationCalledAt`; status `Confirmed`).
- No recipient / sender fields at checkout.

## Prices (one service, unit-tested)
Order of calculation per line:
1. Base: size price (sizes on) or product price, or quantity calculator `qty × unitPrice + baseFee`.
2. Discount: the per-size sale price, product sale (% or fixed), or active shop-wide `Sale` for that category, whichever is the best for the customer. **Never stack** them (confirm with the owner if unsure).
3. Personalisation fee: lettering and card are free while `today ≤ PersonalisationFreeUntil` (2027-02-14), otherwise `PersonalisationPrice` (100 ден) each.
4. Extras: + each extra's price.
Order level: promo code (validated server side), delivery fee (0 for Tetovo or over the free threshold), then coins.

## Dekora coins (loyalty points)
- UI name: **Dekora coins**, always with `assets/icons/dekora-coin.svg`. DB keeps `Points*` names.
- Earn: `CoinsPer100Den` per 100 ден of products (not delivery); review: `CoinsForReview` once per approved review.
- Spend: only signed-in, balance ≥ `CoinsMinimumToSpend`, value `CoinValueDen` each.
- Manual orders don't earn coins. Owner adjustments go through `CoinAdjustment` with a reason.

## Personalisation
- Product `LetteringType`: `Ribbon` (bouquets, boxes), `Balloon` (balloon products) or `None`. Never show both.
- Max letters: ribbon `RibbonMaxLetters` (28), balloon `BalloonMaxLetters` (16). Lettering is printed exactly as typed.
- Card: optional per product (`CardEnabled`); message shown large on the owner's "To make" checklist.

## Instagram DM orders
Product "DM" button: copy text + deep link `https://dekora.mk/p/{slug}?size=…&c.{group}=…&text=…&card=1`, open `https://ig.me/m/dekora.mk`, log a `DmLead`. Owner pastes the link in New order → `POST /api/admin/orders/parse-dm-link` pre-fills product and options.

## Tests you must have
- Sunday rejected; Saturday becomes office pickup; closed date rejected; Fri 12 Feb 2027 accepted for home delivery.
- Tetovo order has fee 0 and pickup statuses.
- Personalisation free on 2027-02-14, 100 ден on 2027-02-15.
- Sale vs product discount never stack; promo code invalid/expired.
- Coins: earn excludes delivery; can't spend below minimum.
