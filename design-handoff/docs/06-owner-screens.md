# 06 · Owner (admin) screens

Every owner page is **one fluid layout** that works from 360px to wide screens. The prototype has a computer file (`Admin*.dc.html`, 1280px) and an identical phone copy (`Admin*Phone.dc.html`, 390px) generated from the same source, so you can see both. Screenshots: `screenshots/owner-computer/`, `screenshots/owner-phone/`, states in `screenshots/states/Admin*`.

Design goals: anyone can use it, one obvious action per area, plain words ("Handed to ELS", not "Shipped"), big targets, nothing hidden behind hover.

## Shell
- **≥760px**: left sidebar (230px, `paper-2`, right border): emblem + wordmark; nav **Overview, Orders [count badge], Products, Storefront, Customers & reviews, Settings** (44px rows, radius 12, active = burgundy fill); bottom: "View shop →", "Signed in as [name]".
- **<760px**: sidebar hidden; top bar (wordmark + View shop); **sticky bottom tab bar** with 6 tabs (Home, Orders, Products, Shop, People, Settings), icons 20px + 11px label, active tab blush background; Orders tab shows a red dot when there are unopened orders.
- Main padding `28px clamp(16px,3vw,40px) 60px`.
- Role-based access (Team): "Orders only" users see Overview + Orders only; "Orders & products" adds Products; "Everything" sees all.

## Sign in · `AdminLogin.dc.html` · `owner-phone/00-sign-in.png`
Emblem, drawn ribbon, "Welcome *back*", email, password, "Keep me signed in on this device", Sign in, Forgot password. Same JWT auth as today.

## Overview · `AdminDash.dc.html` · `owner-computer/01-overview.png`, `owner-phone/01-overview.png`, `states/AdminDash__new-order-popup.png`
1. "Monday, 14 December" + "Good morning, *[Name]*" (greeting by time of day); quick actions: **+ New order**, **+ Add product**, **Edit sale & banner**.
2. **New order toast** (burgundy, pulsing dot): appears live when an order arrives; tap → that order; × dismisses. Several stack (old order-toast-stack behaviour).
3. **Stat tiles** (auto-fit grid, min 190px): Sales today (without delivery fees) · This week (vs last week) · Orders to ship (new + wrapping) · Visitors today · Visitors who order (%) · Average order (ден) · Customers (with account). Old analytics KPIs all kept: revenue, orders, visitors, conversion rate, average order value, pending orders, total customers.
4. **Needs *attention*** (each row clickable, count on the right): New orders you haven't opened (pulsing dot) · Orders that need a confirmation call · Orders to hand to ELS Kargo today · Tetovo pickups to arrange (call them) · Products sold out · Reviews waiting for approval.
5. **Sale card** (burgundy): sale name + on/off switch, explanation, Discount / Orders so far / Ends, link "Change dates or discount →".
6. **Chart**: segmented Sales / Orders / Visitors + range 7 days / 30 days / Year; bars grow in; today highlighted burgundy.
7. **Top products** (photo, name, N sold) and **By category** (bars with amounts).
8. Telegram line: "Telegram alerts are on… ask the bot for /today, /week or /month" (existing Telegram webhook commands).
Optional: DM leads count (from product DM button clicks).

## Orders · `AdminOrdersDesk.dc.html` · `owner-computer/02-orders.png`, `owner-phone/02-orders.png` + states
- Title + **+ New order**.
- **Status tabs** with counts: All · New · Wrapping · Sent / ready · Delivered · Cancelled ("All" hides cancelled).
- Search (name, phone, order number) + filter chips: ASAP · Preferred date · Valentine's · ELS office pickup · Tetovo pickup.
- **List** (desktop table / phone stacked rows): unread dot, customer name, "product · delivery date · added by hand" (manual orders), delivery date + city, amount to collect + source (Website / Instagram DM / Phone / In person), status pill.
- **Order detail** (right panel on desktop; full-screen sheet with "← All orders" on phone):
  - Order number · time · source badge; customer name (Playfair 28px).
  - Delivery box (burgundy outline): "ELS Kargo · arrive by Fri 12 Feb" / "as soon as possible (3–7 days)" + city · address; **or** "Tetovo pickup · arrange by phone" + "Call the customer to agree when and where to hand it over."
  - **Confirmation call** row: "Needs a confirmation call" (blush, burgundy border, "!") → tap → "Confirmed by phone" (✓). Maps to status `Confirmed`.
  - Call [PHONE] · Viber buttons (`tel:` and `viber://chat?number=`).
  - **To make · tick each one when done**: for each item: **product photo** (110px, 4:5), name, qty, option pills with colour dots (Size, Ribbon, Paper / Balloons), then a checklist: lettering ("Vinyl lettering on the ribbon/balloon · exactly as typed, N letters" in **big italic burgundy**), handwritten card message (big italic), extras. Ticks are saved per order (so a helper can continue).
  - Customer's note. Money: Products, Delivery fee (or "None (pickup)"), Coins used, Payment, **Courier collects / Collect at pickup [TOTAL]** (bold, 18px).
  - **Status** buttons (customer gets an email at each step): ELS orders New → Wrapping → Handed to ELS → Delivered; Tetovo New → Wrapping → Ready for pickup → Picked up.
  - **Delivered / Picked up orders**: blush row "**Ask for a review.** We email them a link in 2 days. Ordered by DM? Send the link yourself." + **Copy review link** → "Copied ✓" (copies a short message + the personal review link, ready to paste in Instagram). `states/AdminOrdersDesk__delivered-copy-review-link.png`.
  - Actions: Print packing slip · Copy details for ELS (Tetovo: Call to arrange pickup) · Edit order · Cancel order (inline confirm "Cancel #… for … ? The customer gets an email." → Yes, cancel it / Keep order) · cancelled orders: Restore it · Delete for good (old "Delete order").
  - Opening an order marks it viewed (`ViewedByAdminAt`).
- **New order / Edit order** modal (`states/AdminOrdersDesk__new-order*.png`): "For orders from Instagram DMs, phone or in person." **Paste the Dekora link from the DM** + Fill in → adds the product with size, colours and lettering (✓ message). Customer name, phone, email (optional), city, address; **Products** (search to add; each line: photo, qty, size, colour, lettering, card message, remove); Delivery (ELS ASAP / ELS preferred date + date picker / Tetovo pickup); Came from (Instagram DM / Phone / In person / Other); Payment (Cash on delivery / Already paid); Start as (New / Wrapping / Already delivered); total; note; Create order. Manual orders count toward income, don't earn coins and don't email unless an email is given (old rule).
- Printing: packing slip = A6/A5 page with order no., customer, phone, address/pickup, items with options, lettering and card text large, amount to collect.

## Products · `AdminProductsDesk.dc.html` · `03-products.png`, `states/AdminProductsDesk__categories.png`
- Title, **Categories** button (toggles the manager), **+ Add product**.
- **Category manager**: two columns "Shop by occasion" / "Shop by type"; rows with "EN ✓ · AL ✓" and Rename; "+ Add occasion/type". Write in Macedonian; EN/AL auto. Renaming applies everywhere (old behaviour). Moving between occasion/type allowed in Rename.
- Search + filters: All, Bouquets, Balloons, Gift boxes, Sold out, Top picks (+ Trending, Featured filters from the old page).
- Grid of product cards: photo (faded if sold out, "Sold out" / "Sale" badges), name, "from [PRICE] ден · category", **Mark sold out / Back in stock** toggle, **★ Top pick** toggle, Edit, Duplicate, Delete (confirm).

## Add / edit product · `AdminProduct.dc.html` · `04-add-product-step1.png` + `states/AdminProduct__step*.png`, `AdminProductPhone__step*.png`
"← Products", "New *product*" (or product name when editing), **Start from: Blank / Copy a product**.
**Stepper** (6 pills, ✓ when done, progress bar), one step on screen at a time, sticky **Back / Next: [next step name]** bar. Live preview card on the right (desktop only): photo, name, price, colour dots, "Open full product page →". Can't leave step 1 without a name ("Give the product a name to continue.").
1. **Photos & name**: photo grid, each with ◀ ▶ (reorder), Crop (old image cropper), × remove; first = "Main photo"; "+ Add photos" (multi upload). Name (MK) with live preview; Description; EN / AL auto-translations as chips ("EN · Red rose bouquet ✓ edit"); **Search words** (tags, comma separated).
2. **Category**: "What is it?" type chips + **+ New category** (inline: name in MK → Create → selected, translated, toast "Category "…" created and translated"); "Occasions (pick any)" multi chips + **+ New occasion**. At least one required.
3. **Price & sizes**:
   - Switch **Comes in different sizes**. Off → single Price. On → rows: size name · price · sale price (per size) · ×; "+ Add size". Note: "Each price is the full price for that size."
   - Switch **Customer chooses how many** (old custom size calculator): price per piece, piece name ("rose"), fixed fee; example line "10 roses × 60 + 150 = 750 ден".
   - Switch **Put this product on sale**: segmented % off / New price, value, ends (optional); preview "Customers see: ~~[PRICE]~~ [SALE]".
4. **Colours**: groups (name editable, Remove group). Colour chips with swatch, tap = sold out (struck), × = remove. **+ Add colour** opens the **colour gallery** (saved colours; already-used ones dimmed with ring) + "Not in the gallery? Add a new colour": colour picker + name + **Add & save to gallery** (adds to the group AND the gallery; toast). Quick group buttons: + Balloon colours, + Box colour, + Flower colour, + Custom group. Photos can be linked to a colour (choose in step 1 or here).
5. **Personal touches**: Lettering: On the ribbon / On the balloon / No lettering. Switch: Offer a handwritten card. Switch: Let the customer describe what they want (old "custom text"). **Extras**: rows name (MK) + price + × and checkbox "Ask the customer what to write on it"; "+ Add extra".
6. **Check & publish**: summary rows (Name, Category, Sizes, Colours, Personal touches) each with Edit → jumps to that step. "Where it *shows*": switches Visible in the shop · Sold out · Top pick · Trending · Most ordered (= Featured). **Publish** + Save as draft. After publish a **full-screen "It's *live*!" dialog** appears (`states/AdminProduct__published.png`, `AdminProductPhone__published-its-live.png`): scrim, card rises in, burgundy check pops and the tick draws itself, confetti falls (burgundy/gold/blush), product mini-card with "Live in the shop" badge, **See it in the shop →** (opens the public product page), Add another, All products.

## Storefront · `AdminStorefront.dc.html` · `05-storefront.png`
Save button top right (Saved ✓). Sections:
- **Sale & countdown**: sale name (shown on site), discount %, starts, ends, applies to (category chips), promo code + what it gives; preview of the top-strip text.
- **Personalisation price**: free until (date), then costs (ден); max letters ribbon / balloon; preview.
- **Top strip**: message, opens when tapped (link), countdown end (optional; empty = rolling 24h).
- **Home page banner**: photo (Change photo), headline, small line, button text → target. Auto-translation note.
- **Hero product**: pick one product (radio list with photos) — uses the product's photo and price.
- **Top picks** order with ↑ ↓ (add more with ★ in Products). Trending order similarly (old Trending picks).
- **Category photos**: tile per category → "Pick a product photo"; category without a pick shows a plain colour tile (old rule).

## Customers & reviews · `AdminPeople.dc.html` · `06-customers-reviews.png`, `states/AdminPeople__reviews.png`
- Segmented **Customers / Reviews · N new**.
- Customers: search, Export list (CSV), rows: name + "Customer since", contact, coins (coin icon), orders, spent. Tap → details: contact, orders (number, product, status, total), coins with "+ / − coins" adjust (reason required, logged), Call, **New order for them** (opens New order pre-filled).
- Reviews: summary (average, stars, count, bars per star rating — tap to filter), cards with stars, state pill (Waiting / Approved / Hidden), text, name · product, **Approve**, **Hide**, 🗑 Delete. New reviews wait for approval before showing (new behaviour; old site published immediately — keep an "auto-approve" setting defaulting to off).

## Settings · `AdminSettings.dc.html` · `07-settings-delivery.png` + `states/AdminSettings__*.png`
Section buttons (left column on desktop, wrapping chips on phone): Delivery · Coins · Order alerts · Team & sign-in · Contact, FAQ & legal · Instagram & ads · Colours. "Save changes" (Saved ✓).
- **Delivery · ELS Kargo**: one delivery fee for all cities; Tetovo pickup-by-arrangement explanation; usual delivery time text ("3–7 days"); free delivery over (optional); **Days**: each weekday cycles Home delivery → Office pickup → No delivery; **Sunday locked "No delivery"**; closed dates chips (+ Add date); last order time for next-day dispatch. Replaces the old per-city list (DeliveryCity) — keep the table for city suggestions only.
- **Coins**: coins per 100 ден, value of 1 coin (ден), coins for a review, minimum to spend; preview line. (Old BusinessRules values move from appsettings to the database.)
- **Order alerts**: channel cards **Email** (address), **WhatsApp** (number; note: needs Meta Business/Twilio, saved for later), **Telegram** (chat ID; how to get it), each with a switch and help line; **Daily summary** switch; **Send a test alert** → result lines per channel (✓ sent / failure reason / WhatsApp waiting). Same fields as old NotificationSettings.
- **Team & sign-in**: members (avatar initial, name, email, role, Remove — owner can't be removed); **Add someone**: full name, email, temporary password, role (Orders only / Orders & products / Everything); Change my password; Sign out.
- **Contact, FAQ & legal**: Instagram, email, location shown ("Tetovo · online only"), reply hours, phone numbers (multiple, + Add phone number); **Questions (FAQ)**: rows with ↑ ↓ reorder, Edit (inline question + answer + EN/AL chips), Delete, + Add question; **Legal pages**: Edit Terms / Privacy / Returns (rich text).
- **Instagram & ads**: Instagram username; DM message template; how DM orders work; Meta Pixel ID.
- **Colours**: the saved colour gallery (swatch + name), + add, remove (old SavedColors).
