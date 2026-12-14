# 10 · Build plan

Work in this order. Each phase ends with: run both apps, compare every touched screen with its screenshot at 390px (and 1280px for owner), walk the related stories in 09, tick the boxes, report.

## Phase 0 · Read and audit (no code)
- [ ] Read README, docs 01–11, open every screenshot.
- [ ] Audit current code against `08-feature-parity.md`; list anything in code not mentioned.
- [ ] Reply with a plan, file list per phase, and questions.

## Phase 1 · Foundation
- [ ] Replace `frontend/shared/styles/_tokens.scss` with `design-tokens/_tokens.scss` (legacy aliases keep old pages compiling).
- [ ] Fonts: Playfair Display (400, 500, italic) + Instrument Sans (400, 500, 600), Latin + Latin-ext + Cyrillic, self-hosted or Google with `display=swap`.
- [ ] Global base: paper background, body font, focus ring, `prefers-reduced-motion` handling.
- [ ] Copy `assets/` (logos, coin, hearts) into both apps.
- [ ] Shared components from `03-components.md`: buttons, chips, segmented control, switch, radio card, date chip, input, card, bottom sheet, modal, save heart (with animation), Dekora coin (with spin/drop), countdown strip, marquee, product card, ribbon preview, empty state, toast.
- [ ] A hidden `/dev/components` page in each app showing every component and state (compare with prototype).

## Phase 2 · Backend
- [ ] Migrations and entities from `07-backend-and-data.md` (Order, OrderItem, Product, Review, Sale, ShopSettings, roles, BackInStockRequest, DmLead, CoinAdjustment, LegalPage).
- [ ] Seed ShopSettings from current BusinessRules; existing reviews → Approved; existing admins → Owner.
- [ ] Delivery availability endpoint + server-side validation (no Sundays, Saturday = office pickup, closed dates, Tetovo = pickup, fee 0).
- [ ] Price calculation service: sizes, per-size sale, product sale, shop sale, promo code, personalisation fee (free until date), extras, quantity calculator, coins. Unit tests for each rule and the Valentine dates (Fri 12 Feb last home delivery, Sun 14 Feb none).
- [ ] Auto-translation on save with manual-edit flags.
- [ ] Track-order, DM-link parse, packing slip, checklist, confirm-call, cancel/restore endpoints.
- [ ] Real-time new-order event.
- [ ] Reviews & coins flow from `07` › "Reviews and coins": review tokens + link endpoint, reminder job, pending coins (grant on approve / delivery, cancel on hide / cancel), account coins + reviews endpoints.
- [ ] Photo pipeline from `12-product-photos.md`: keep original + cropped 4:5 file, WebP + thumbnail (ImageSharp, no colour changes), "Photos to re-crop" list.

## Phase 3 · Customer: buying path
- [ ] Header, footer, language switch.
- [ ] Product page (all sections, personalisation ribbon **and** balloon versions, extras, reviews sheet, trending, also ordering).
- [ ] Parcel add-to-bag animation + bag sheet with add-on wrap.
- [ ] DM flow (copy + open Instagram + lead log + deep link pre-selects options).
- [ ] Bag page, Checkout (all rules), Order confirmed.
- [ ] Meta Pixel events, OG tags.
- [ ] Review motivation card, review sheet, thank-you + coins animation, own review at top (`04` › Reviews; compare with `motion/review-thanks-coins.gif`).
- [ ] Checkout coin meter + coins pour; order-confirmed coins panel (`motion/checkout-coins.gif`, `motion/order-coins-earned.gif`).
- [ ] Photo frames everywhere per `12-product-photos.md` §1 (4:5 everywhere, Shop too; blush placeholder).

## Phase 4 · Customer: everything else
- [ ] Home (all 14 sections), Shop, Track order, Account (coins card + "on the way" chip, gifts waiting for your words, tracking, past gifts, your reviews), Saved gifts (+ back-in-stock), Sign in / create / reset, Help & contact, Legal, Not found.

## Phase 5 · Owner dashboard
- [ ] Shell (sidebar ≥760px, bottom tabs <760px), roles.
- [ ] Overview, Orders (detail, checklist, statuses, new/edit order with DM paste, print slip), Products (+ categories), Add/edit product wizard (6 steps, colour gallery), Storefront, Customers & reviews, Settings (7 sections).
- [ ] Wizard Photos step: existing cropper restyled at 4:5 with pinch zoom, live card preview, re-crop from original, photo tips card (`12-product-photos.md` §2, §5).
- [ ] Test every owner page at 390px on a real phone.

## Phase 6 · Computer layouts for customer pages
- [ ] Rebuild Home for computer to mirror the phone sections (start from `HomeDesktop.dc.html`).
- [ ] Shop (3–4 columns + side filters), Product (gallery left, options right, sticky add-to-bag), Bag + Checkout (two columns: form + summary), Account.

## Phase 7 · Polish and launch
- [ ] Every story in 09 ticked.
- [ ] Lighthouse mobile ≥ 90 (images `<img>` with srcset + lazy).
- [ ] Translations reviewed in MK / AL by the owner.
- [ ] Fix README claim that the site is live (if still untrue).
