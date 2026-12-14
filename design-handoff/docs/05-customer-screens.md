# 05 · Customer screens

Designed at **390px wide**; must work from 360px to 430px (fluid widths, no horizontal scroll). The computer layout exists for Home (`HomeDesktop.dc.html`); other pages on computer: centre the phone layout up to 480px **only as a temporary fallback**, and build proper computer layouts later (Phase 6).

For each screen: prototype file, screenshot(s), what's on it top to bottom, behaviour, data. Copy in the prototype is final English copy; MK and AL translations come from the i18n files.

Common elements on every page:
- **Header is sticky**: it stays at the top while scrolling (cream `rgba(247,241,234,.96)` + 10px backdrop blur, z-index 30). On Home the category pills stay with it. See `states/Home__sticky-header-after-scroll.png`, `Checkout__sticky-header-after-scroll.png`.
- **Header** (61px): back or menu (44px) · wordmark (30px tall, centred, links Home) · saved-gifts heart (links Saved gifts) · bag icon with count badge (links Bag). Bottom border `#DDCFC4`.
- **Language switch** MK / EN / AL in the footer and Account. Remember the choice.
- Tap targets ≥ 40px, text ≥ 11px (see 02).

---

## 1. Home · `prototype/Home.dc.html` · `screenshots/customer/01-home.png`
Top to bottom:
1. **Countdown strip** (burgundy): "Valentine's early orders · [X]% off" + live countdown pill `Dd HH:MM:SS`. Text and end time come from Storefront → Top strip / Sale. No end date = restart every 24h (old `PromoBannerCycleAnchor` logic). Tappable → link set in Storefront.
2. **Header** with menu + search icons on the left (sticky together with the pills).
   - **Menu** (`states/Home__menu-open.png`): drawer slides in from the left (86% wide, max 340px, radius 0 28 28 0, `.45s` sheet easing, scrim fades in); SHOP links in Playfair 21px with → (staggered slide-in), YOU links (Saved gifts, Track my order, My account & coins, Sign in, Help & contact), MK / EN / AL buttons, "Message us on Instagram" button, "Tetovo · online only · @dekora.mk". Close with × or the scrim.
   - **Search** (`states/Home__search-open.png`, `Home__search-results.png`): panel drops from the top (radius 0 0 28 28); focused input "Search bouquets, balloons, boxes…" + Cancel; before typing: "Popular right now" chips; while typing: live results (photo, name, from price, →) searching name + tags + category in the current language.
3. **Category pills** (horizontal scroll): Valentine's (selected, burgundy), Bouquets, Balloons, Gift boxes, Weddings, Events, Track order. Height 40. From categories (type + featured occasion).
4. **Hero**: full-width photo card, radius 28, gradient overlay at bottom; a thin ribbon line draws itself across (`hmDraw`); eyebrow "HANDMADE IN TETOVO"; H1 "Gifts they'll *keep* talking about."; buttons "Shop Valentine's →" (cream) and "DM us" (outline on photo). From Storefront → Home page banner (photo, headline, sub line, button label + target).
5. **Hero product** "THE ONE EVERYONE'S ORDERING": big product card with sale tag, name, price, short line "Personalise the ribbon with a name, add a balloon and a handwritten card.", three feature chips (Ribbon text, Balloon add-on, Card) and "Make it theirs" button → product. From Storefront → Hero product.
6. **Top *picks*** + "See all": auto-scrolling marquee of product cards (168px wide, photo 210px tall, radius 20) with optional tag (−X%, New, Bestseller) and the **save heart** (38px circle, top-right; tapping saves without opening the product). From products marked ★ Top pick, in Storefront order.
7. **Shop by *type***: tiles with animated line icons (Bouquets, Balloons, Gift boxes) + Weddings / Events as burgundy tiles. Category photos from Storefront → Category photos (a product's photo).
8. **Personalised for them** (badge "Free until 14 Feb"): live demo input "Try it: type a name" updating a burgundy ribbon preview and a balloon preview. Copy explains ribbon (bouquets & boxes) vs balloon lettering, free until 14 Feb then 100 ден.
9. **For every *occasion***: arch-shaped tiles per occasion category.
10. **Valentine block** (burgundy): "The earlier you order, the *calmer* 14 February is." + honest ELS copy + 4-box countdown (days/hours/min/sec) + "Shop Valentine's". Shown only while a Valentine's sale or campaign is active.
11. **Kind *words***: approved reviews (stars, text, name · product). Real data, newest approved first.
12. **Collect *Dekora coins***: blush banner with two animated coins (one drops, one spins), "Every order and review earns coins. Spend them on your next gift." + "Join" → Sign in (create account). Hide "Join" if signed in; show coin balance instead.
13. **On *Instagram***: grid of recent posts (Instagram embed or manually chosen photos) + "Prefer to order in DM? Message us" → `ig.me/m/dekora.mk`.
14. **Footer** (burgundy-deep): "Every gift *tells a story*.", delivery line ("Shipping across North Macedonia with ELS Kargo, 3–7 days. In Tetovo, we arrange a pickup with you by phone."), links Shop · Track order · FAQ & contact · Sign in, "Tetovo · online only" · phone · @dekora.mk, MK/EN/AL.

## 2. Shop · `Shop.dc.html` · `02-shop.png`
Eyebrow "Shop · N pieces", title + blurb per category, search input, underline filter tabs (All / Bouquets / Balloons / Gift boxes / …), "N results · Sort: popular", 2-column grid of rounded cards (fade in staggered), tag pills, "Show more" (paginate 12), and "Want something you don't see? *Message us* and we'll make it." Old features kept: occasion + type filters, search by name and tags, sold-out label.

## 3. Product · `Main.dc.html` · `03-product.png` (full length) + states `Main__*`
Fixed header and fixed bottom bar; content scrolls between them.
1. Gallery photo (radius 24) with sale tag; 4 thumbnails; photos can be linked to a colour (selecting "Gold" ribbon shows its photo).
2. Category eyebrow, name with italic last word, rating row (tap → reviews), price + struck old price, coin line "You'll earn [N] Dekora coins with this order".
3. Description (MK/EN/AL).
4. **Size**: 3-column cards (name + description like "[N] roses"); hidden if the product has sizes off. Selected = burgundy. If the product uses the quantity calculator, show a stepper "How many roses?" and live price instead.
5. **Colour groups**, one per group ("Ribbon colour · Burgundy", "Wrapping paper · Kraft"): round swatches 44px; sold-out colours shown struck-through and not selectable.
6. **Personalise it** (badge "Free until 14 Feb"): only the lettering type this product has:
   - Ribbon: "Text on the ribbon · N left" (max from settings), live burgundy ribbon preview with gold italic text.
   - Balloon: same, but preview is a balloon and copy says "on the balloon". (Prototype shows ribbon; balloon version is to build — see Home demo for the balloon preview style.)
   - "Handwritten card · free" toggle: rotates +, opens a paper note textarea (card message).
   - After the free date: "+100 ден" shown next to the lettering and card.
7. **Add extras**: checkbox rows with price ("+[PRICE] ден"). If the extra asks for text, show an input when ticked.
8. **Anything else we should know?** textarea (if the product allows "describe what you want", show its own label/placeholder).
9. **Delivery info** box (ELS copy + Tetovo line).
10. **Reviews** (`states/Main__reviews-earn-coins-prompt.png` → `Main__review-sheet.png` → `Main__review-thanks-coins-earned.png` → `Main__review-mine-shown.png`):
   - Header: average + count. **Motivation card** (blush): spinning coin, "Got this gift? *Tell us*", "A few words help the next person choose, and you earn **+[N] Dekora coins**", pulsing **Write a review**. Hidden once they've reviewed this product.
   - **Sheet "How was *it?*"**: coin line "Earn +[N] Dekora coins for your review"; 5 big stars (46px targets) with a word under them (Not great · Could be better · Good · Really nice · Loved it!); text box "What did they say when they opened it?"; quick chips (Beautiful wrapping · Arrived on time · They loved it · Lovely lettering; toggle, saved as tags); **Send review**; note "Shown with your first name. We check every review before it goes live."
   - **Thank-you** (same sheet): envelope + seal + sparks, "Thank you, *it's in!*", coins fall into "+[N] Dekora coins" pill, "They land in your account when your review goes live.", **See my review**.
   - **Their review shows at the top of the list right away** (only to them) with "Waiting to go live" and "+[N] coins land in your account when it goes live."
   - Guests: sheet shows "Sign in to earn +[N] coins" instead of the coin line; review still allowed (no coins).
11. **Trending *now*** marquee, **Customers are *also ordering*** 2×2 grid.
12. **Bottom bar**: "DM" (outline, Instagram icon) + "Add to bag · [TOTAL] ден" (price updates live with size/extras/personalisation).

States (`screenshots/states/`):
- `Main__added-to-bag-sheet.png`: after the parcel animation (04-animations), sheet "*Wrapped* & in your bag": item with options + lettering, "Make it a set" add-ons that get wrapped when tapped, "Bag · N items [TOTAL]", "Early Valentine's price until [DATE] · ships in 3–7 days", Checkout (primary), View bag, Keep shopping.
- `Main__dm-sheet.png`: "Order in *Instagram*": summary card (name, options, ribbon text, deep link), optional message, explanation "Instagram doesn't let websites fill in messages, so we copy it for you…", button "Copy & open Instagram" → copies text + link, label becomes "Copied! Opening Instagram…", opens `https://ig.me/m/dekora.mk`. Log a DM lead (product id, time) for the Overview.
- `Main__review-sheet.png`, `Main__saved-heart.png`.

## 4. Bag · `Cart.dc.html` · `04-bag.png`, `Cart__empty-bag.png`
Sign-in nudge with coin (hidden when signed in). Items: photo, name, options, lettering in italic burgundy, quantity stepper (− 1 +, 40px buttons), line price, Edit (back to product with options) and Remove (40px hit area). Summary panel: products, "Delivery: set at checkout", coin line, "Go to checkout →". Empty state: gift-box line drawing, "Nothing here *yet*", "Browse gifts". Bag persists in localStorage (old behaviour) and syncs to the account when signed in.

## 5. Checkout · `Checkout.dc.html` · `05-checkout.png` + `Checkout__*`
Title "Checkout" (Playfair italic). Sign-in nudge with coin. Numbered sections:
- **01 Your details**: Full name, Phone (placeholder `07x xxx xxx`, validate MK numbers), Email (optional for guests, "for your receipt and updates"). **Where are you?** two big buttons **Tetovo** / **Another city**. Another city → City (free text with suggestions) + Address.
- **02 Delivery**: "Note for us · optional". Tetovo → blush box "Pickup in Tetovo — We don't courier within Tetovo. Once you order, we'll call you to arrange a pickup time and place. No delivery fee." and nothing else. Another city → line "Shipped with ELS Kargo, one price anywhere outside Tetovo. No deliveries on Sundays." + radio cards "As soon as possible · Arrives in 3–7 days" / "Preferred date · We plan the shipment around your day". Preferred date → horizontal date chips (next 14 days from earliest possible date): weekdays normal; **Saturday = "Office pickup"** with note "Saturday: collect it from your nearest ELS Kargo office. Home delivery runs Monday to Friday."; **Sunday disabled "No delivery"**; closed dates disabled. For Valentine's week show the note about Fri 12 Feb.
- **03 Your card** (only if a card was added): tilted paper card with the message, editable.
- **04 Payment**: one locked option "Pay on delivery" (or "Pay at pickup" for Tetovo) with explanation; "Use my Dekora coins" switch with coin icon, balance and value (only signed in and above the minimum).
- **Summary** (sand panel): "Have a promo code?" link → input + Apply (shows Applied ✓ or error), lines: products, Ribbon lettering (Free / 100 ден), sale discount, delivery line (ELS + date label or "Tetovo pickup · we call to arrange") with fee or Free, coins discount, **"To pay on delivery" / "To pay at pickup"** total, **coin meter** (see 04-animations › Checkout coins; `states/Checkout__coin-meter.png`, `Checkout__coins-used.png`), **Place order →**. Coins line when used: three coins pour in, "−[AMOUNT] ден".
- Validation: missing fields scroll to the first one and show inline messages (old "missing fields" alert).
- No recipient / sender fields. No card payment.

## 6. Order confirmed · `Success.dc.html` · `06-order-confirmed.png`
Normal page flow (no absolutely positioned buttons — they must never cover text on short phones). Order: logo, gift box, text, coins/card panel, buttons.
Animated gift box wrap; "Order [#]"; "It's being *wrapped*"; copy: "We'll call you shortly to confirm. Then it goes to ELS Kargo to reach you by **[date]**, and you pay the courier on delivery…" (Tetovo version: "We'll call you shortly to arrange your pickup."; ASAP version: "in 3–7 days"). Panel (`customer/06-order-confirmed.png`): **Coins earned** row (burgundy circle with spinning coin, coins fall in, "+[N] Dekora coins", "Ready to spend once your gift is delivered.") · blush row "After it arrives, review it and earn **+[N] more**. We'll remind you." · Card "Written by hand". Buttons: Track my order (primary) · Back to the shop. Guests: "Create an account to keep your coins" link.

## 7. Track order · `Track.dc.html` · `07-track-order.png`, `Track__order-found.png`
"Where's my *gift?*" No account needed: Order number + Phone → "Find my order". Result card: product, status title ("Being *wrapped*"), progress bar Received → Wrapping → With ELS → Delivered (Tetovo: Received → Wrapping → Ready for pickup → Picked up), date line, amount to pay in cash, "Need to change something? Contact us". Errors: "We couldn't find that order. Check the number and phone."

## 8. Account · `Account.dc.html` · `08-account-coins.png`
"Your account · Hello, *[Name]*". **Dekora coins card** (burgundy, radius 26): spinning coin top-right, balance (Playfair 54px), "Worth [AMOUNT] ден on your next gift", progress bar to next reward, "[N] more coins to your next reward"; after a review, chip "**+[N] on the way** · lands when your review goes live" pours in. **Gifts waiting for your words** (blush card, `states/Account__gifts-waiting-for-review.png`): "2 gifts are waiting for your words · Earn +[N] coins for each review. Tap the stars to start." One row per delivered, unreviewed item with photo + 5 tappable stars; tapping a star opens the review sheet with that rating already set ("How was the *love gift box?*"). Hidden when nothing is left to review. **On its way**: current order with product, number, "Aiming for [date] · ELS Kargo · pay on delivery", 4-step tracker with pulsing current step. **Past gifts**: rows with Order again and "Leave a review · +[N] coins" (once per delivered item) → after sending: "Reviewed ✓". **Your reviews** section lists their reviews with status pills (Waiting to go live / Live / Hidden is shown as "Not shown") (`states/Account__your-reviews-full.png`). Links: Saved gifts, Help & contact, Language, Sign out. Old profile features kept: order history list with status, points redemption note (min coins, value).

## 9. Saved gifts · `Wishlist.dc.html` · `09-saved-gifts.png`, `Wishlist__removed.png`, `motion/saved-gifts-heart.gif`
"Saved *gifts*" + hint. 2-column cards with the **filled save heart** (38px cream circle). Un-save keeps the card with "Removed · tap the heart to keep it". Sold-out items show "Sold out" and the button **"Tell me when it is back"** (stores a back-in-stock request with email/phone; owner sees it; send email when restocked). Others: "Choose options" → product. Guests: saved in localStorage; merged into the account on sign in. Empty: "No saved gifts yet. Browse the shop".

## 10. Sign in · `SignIn.dc.html` · `10-sign-in.png`, `SignIn__create-account.png`, `SignIn__reset-password.png`
Segmented "Sign in / New here?". Sign in: email, password, "Forgot password?" → reset mode (email → "Send link" → confirmation box). Create: full name, phone, email, password. "Why an account?" card with spinning coin. Keep old auth endpoints (login, signup, forgot, reset-password page with token).

## 11. Help & contact · `FAQ.dc.html` · `11-help-contact.png`, `FAQ__answer-open.png`
Two big buttons: Message us (Instagram, burgundy) · Call. "Based in Tetovo · online only · we reply [HOURS]". Track an order link. Accordion questions from Settings → FAQ (order set by owner), "+" rotates 45° when open. Links to Terms / Privacy / Returns.

## 12. Terms, Privacy, Returns · `Legal.dc.html`
Segmented tabs, title, "Last updated [DATE]", rich text from Settings → Legal pages, contact box with email + phone. Routes `/terms`, `/privacy`, `/refund-policy` (old routes) must still work.

## 13. Not found · `NotFound.dc.html`
Drawn ribbon line, "This ribbon *came undone*", explanation, "Back to the home page", "Browse all gifts". Also used for unavailable products.

## 14. Home on computer · `HomeDesktop.dc.html` · `14-home-computer.png`
Older computer layout of the home page (softened, burgundy). **Rebuild it to mirror the phone Home sections** in the same order, using 2–4 column grids, max content width 1240px. Use it as the style reference for computer versions of other pages.

## SEO / sharing (old site gaps to add)
- Open Graph + Twitter tags per page (product photo, name, price).
- Meta Pixel (ID from Settings → Instagram & ads): PageView, ViewContent, AddToCart, InitiateCheckout, Purchase (value + currency MKD).
- `<img>` with `alt`, `loading="lazy"`, responsive `srcset` (old site used background-images).
