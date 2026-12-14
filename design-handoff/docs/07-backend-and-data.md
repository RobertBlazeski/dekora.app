# 07 · Backend and data changes

Project: `backend/Dekora.Api` (ASP.NET Core 9, EF Core, PostgreSQL). Every change needs an EF migration. **Never drop columns with data** — migrate values first. Keep existing endpoints working (the old admin may run in parallel until the new one is live).

## Existing entities (as found) and what changes

### Order (`Entities/Order.cs`)
Existing: Id, OrderNumber, CustomerId, CustomerName, Phone, Email, DeliveryCity, DeliveryAddress, Subtotal, DeliveryFee, PointsDiscount, Total, PointsEarned, PointsSpent, PaymentMethod, Status, Note, IsManualEntry, ViewedByAdminAt, CreatedAt, StatusUpdatedAt, Items.
Add:
| Field | Type | Notes |
|---|---|---|
| `DeliveryMethod` | enum `ElsAsap`, `ElsPreferredDate`, `ElsOfficePickup`, `TetovoPickup` | Saturday preferred date ⇒ `ElsOfficePickup` |
| `PreferredDate` | `DateOnly?` | Validate server-side: not Sunday, not a closed date, ≥ earliest possible date |
| `IsTetovo` | `bool` | Derived from checkout choice; drives fee 0 and pickup statuses |
| `Source` | enum `Website`, `InstagramDm`, `Phone`, `InPerson`, `Other` | Manual orders choose; website = Website |
| `IsPaid` | `bool` | "Already paid" for manual orders |
| `ConfirmationCalledAt` | `DateTimeOffset?` | Set when owner ticks "Confirmed by phone" (also moves status to `Confirmed`) |
| `PromoCode` | `string?`, `PromoDiscount` `decimal` | |
| `SaleDiscount` | `decimal` | Shop-wide sale amount applied |
| `PersonalisationFee` | `decimal` | 0 while free |
| `MakeChecklist` | `jsonb` (`Dictionary<string,bool>`) | Tick-off state per item line (`"{itemId}:lettering"`, `":card"`, `":extras"`) |
| `CancelledAt` | `DateTimeOffset?` | Restore clears it |

Status mapping (keep `OrderStatus` enum):
| Enum | ELS label | Tetovo label |
|---|---|---|
| PendingConfirmation | New | New |
| Confirmed | New + "Confirmed by phone" ✓ | same |
| Preparing | Wrapping | Wrapping |
| Shipped | Handed to ELS | Ready for pickup |
| Delivered | Delivered | Picked up |
| Cancelled | Cancelled | Cancelled |
Customer email on each change (existing email sender), with wording per delivery method.

### OrderItem
Existing: ProductNameSnapshot, Quantity, SelectedSize, SelectedColors, CustomText, SelectedExtras, ExtraCustomTexts, UnitPrice, LineTotal, SelectedImageUrl.
Add: `LetteringType` (`None`, `Ribbon`, `Balloon`), `LetteringText` (string?, max per settings), `CardMessage` (string?), `CustomQuantity` (int?, for the "how many" calculator), `ImageUrlSnapshot` (main photo for the order detail). Keep `CustomText` for the "describe what you want" box (old meaning).

### Product
Existing includes DiscountedPrice, SizesEnabled, CustomSize* (calculator), ExtrasEnabled, CustomTextEnabled, IsTrending/TrendingOrder, IsFeatured, SoldOut, Tags, Categories, ShowcaseCategories, ColorGroups, Extras, Images.
Add: `LetteringType` (None/Ribbon/Balloon), `CardEnabled` (bool), `SaleType` (Percent/FixedPrice), `SalePercent` (decimal?), `SaleEndsAt` (DateTimeOffset?), `IsTopPick` (bool) + `TopPickOrder` (int?), `IsVisible` (bool, draft = false), `Slug` (string, unique; for deep links `/p/{slug}`), `NameEnIsManual` / `NameSqIsManual` / `DescriptionEnIsManual` / `DescriptionSqIsManual` (bools — auto-translation must not overwrite manual edits).
ProductSize: add `SalePrice` (decimal?). ProductColor: add `SoldOut` (bool) if missing, `ImageId` (link a photo to a colour). ProductExtra: add `AsksForText` (bool) if missing.

### Category
Add `NameEnIsManual`, `NameSqIsManual`. Keep the occasion/type flag. Auto-translate on create/rename.

### Review
Add `Status` (`Waiting`, `Approved`, `Hidden`), `ApprovedAt`, `CoinsAwarded` (bool). Public endpoints return Approved only. Setting `AutoApproveReviews` (default false). Migration: existing reviews → Approved.

### HomepageContent
Existing banner + promo banner fields stay (BannerTitle…, FeaturedProductId, PromoBanner*, PromoBannerEndsAt, PromoBannerCycleAnchor). Add: `HeroProductId` (if different from FeaturedProductId, otherwise reuse), `TopPicksOrder` (int[] or use Product.TopPickOrder), `ValentineBlockEnabled` (bool).

### New: `Sale` (shop-wide campaign)
Id, Name (+En/Sq), Percent, StartsAt, EndsAt, IsActive (switch), CategoryIds (jsonb), PromoCode (string?, unique), PromoCodePercent or PromoCodeAmount. Only one active at a time. Price calculation: product sale (if any) vs shop sale → apply the better for the customer, never both (confirm with owner).

### New: `ShopSettings` (single row; replaces appsettings BusinessRules)
DeliveryFee (170 now), FreeDeliveryOver?, UsualDeliveryText ("3–7 days"), Weekdays (jsonb: Mon–Sat each `Home|OfficePickup|None`, Sun always None), ClosedDates (date[]), LastOrderTime, CoinsPer100Den (from PointsEarnRate 0.05 ⇒ 5), CoinValueDen (0.6), CoinsForReview, CoinsMinimumToSpend (300), PersonalisationFreeUntil (2027-02-14), PersonalisationPrice (100), RibbonMaxLetters (28), BalloonMaxLetters (16), InstagramUsername, DmTemplate, MetaPixelId, ReplyHours, AutoApproveReviews, DailySummaryEnabled.
Seed from current `BusinessRulesOptions` values.

### NotificationSettings
Keep Email/WhatsApp/Telegram fields. Add `DailySummaryEnabled`. Test endpoint returns per-channel results (exists for email + Telegram; add WhatsApp "not connected").

### ApplicationUser / Team
Add `Role` for admins: `OrdersOnly`, `OrdersAndProducts`, `Owner`. Authorise endpoints by role. Existing admins ⇒ Owner.

### New: `BackInStockRequest`
Id, ProductId, CustomerId?, Email?, Phone?, CreatedAt, NotifiedAt. Send email when product/colour comes back.

### New: `DmLead`
Id, ProductId, Options (jsonb), CreatedAt. Logged from the product DM button. Shown on Overview.

### New: `CoinAdjustment`
Id, CustomerId, Amount (+/−), Reason, AdminId, CreatedAt. Owner can adjust coins with a reason.

### LegalPage
Key (`terms`, `privacy`, `refunds`), Body (MK/EN/AL), UpdatedAt.

### DeliveryCity
Keep only as a suggestion list for the City field. Fees come from ShopSettings.

## Endpoints to add / change
- `GET /api/delivery/availability?from=` → next 14 days with `home | officePickup | none` and reasons (Sunday, closed). Used by checkout.
- `POST /api/orders` accepts DeliveryMethod, PreferredDate, IsTetovo, PromoCode, lettering/card per item; server recalculates all prices and rejects invalid dates.
- `POST /api/promo/validate`.
- `GET /api/orders/track?number=&phone=` (no auth, rate-limited).
- `PATCH /api/admin/orders/{id}/status`, `/confirm-call`, `/checklist`, `/cancel`, `/restore`, `DELETE` (cancelled only).
- `POST /api/admin/orders/parse-dm-link` → product + options from a pasted URL.
- `GET /api/admin/orders/{id}/packing-slip` (HTML for print).
- Products: `POST /api/admin/products/{id}/duplicate`, `PATCH …/flags` (sold out, top pick, trending, featured, visible).
- `POST /api/admin/colors` (saved colour gallery) — also called from the wizard's "Add & save to gallery".
- Reviews: `PATCH /api/admin/reviews/{id}/status`.
- Settings: `GET/PUT /api/admin/settings` (ShopSettings), team CRUD with roles, legal pages CRUD.
- Translation: on save, call the existing TranslationController/MyMemory service server-side for fields whose `*IsManual` flag is false. Remove per-field "translate" buttons from the UI.
- Analytics: add conversion rate, average order value, total customers, DM leads, visitors (existing DailyMetric).
- Real-time new-order event (SignalR hub or 15s polling) for the owner toast and unread badge.

## Deep link format
`https://dekora.mk/p/{slug}?size={sizeName}&c.{groupName}={colourName}&text={lettering}&card=1` — URL-encode; the parse endpoint and product page both read it (product page pre-selects options).


## ProductImage (photos)
Add `OriginalUrl` (string, the uncropped upload, for lossless re-cropping), `WebpUrl` (string), `ThumbUrl` (string). Keep the original URL. Full rules: `12-product-photos.md`.


## Reviews and coins (motivation flow)
- **Who can review**: one review per delivered order item. Signed-in customers from Account; anyone from a **review link**.
- **Review link**: `/r/{token}`. Token = random 24 chars stored on `OrderItem.ReviewToken` (new, unique, nullable). Opens the product page with the review sheet open and the order item attached (coins go to the order's customer account if it has one). Owner gets it via `POST /api/admin/orders/{id}/review-link` → `{ url, message }` (message in the order's language, e.g. "Hi [Name], we hope they loved it! Would you leave us a few words? [url]").
- **Reminder email**: background job, 2 days after status becomes Delivered / Picked up, if the item has no review and the customer has an email: one email with the review link. Never more than one reminder per order. Setting `ReviewReminderDays` (default 2, 0 = off).
- **Submit**: `POST /api/reviews` { orderItemId or token, stars 1–5, text (max 600), tags[] } → creates Review with `Status = Waiting` (or Approved if `AutoApproveReviews`). Add `Tags` (string[]) and `OrderItemId` to Review.
- **Coins**: on submit, create a **pending** coin entry (`CoinAdjustment` with new `Status` = `Pending`, Reason `Review`, Amount = `CoinsForReview`). Approving the review turns it `Granted` (adds to balance, sets `Review.CoinsAwarded`); hiding it turns it `Cancelled`. Account shows pending coins as "+[N] on the way".
- **Order coins**: earned coins for an order are also `Pending` until the order is Delivered / Picked up, then `Granted`; cancelled orders cancel them. Checkout shows the earn amount and the next-reward progress: `GET /api/account/coins` → { balance, pending, nextRewardAt, valuePerCoin }.
- **Customer's own reviews**: `GET /api/account/reviews` (all statuses). The product page shows the signed-in customer's own Waiting review at the top of the list, only to them.
