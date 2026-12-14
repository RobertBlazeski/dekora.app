# 08 · Feature parity: old site → new design

Checked against the old code in `frontend/projects/*` and `backend/Dekora.Api`. Every row must still work. ✚ = new in the redesign.

## Customer site
| Old feature (route / component) | New place |
|---|---|
| Home `/` with hero banner, featured product, promo strip + countdown | Home: countdown strip, hero, hero product |
| Category tiles with product photos | Home: Shop by type / occasion (Storefront → Category photos) |
| Trending carousel (home + product) | Home Top picks marquee ✚ + Product "Trending now" |
| Shop `/shop` filters by occasion & type, search | Shop page |
| Product `/product/:id`: gallery, sizes, colour groups, sold-out colours, extras (+ text), custom text, custom size calculator, reviews, trending | Product page (all kept; calculator shown when enabled) |
| Fly-to-cart animation | Replaced by the parcel animation + bag sheet ✚ |
| Cart `/cart`: items, options, qty ±, subtotal, delivery fee, points earned, sign-in nudge | Bag page |
| Checkout `/checkout`: contact, city select, address, note, pay at delivery (card hidden), redeem points, missing-fields alert, confirmation | Checkout (city → Tetovo / Another city ✚, delivery modes + dates ✚, promo ✚, coins) + Order confirmed page |
| Login / signup / forgot / reset password | Sign in page (three modes) + reset page |
| Profile `/profile`: points, redemption note, order history, leave review, sign out | Account |
| Wishlist `/wishlist` + wishlist toast | Saved gifts (+ animated heart ✚, "Tell me when it's back" ✚) |
| FAQ `/faq` + contact panel | Help & contact |
| Terms / Privacy / Refund policy | Terms, Privacy, Returns page (same routes) |
| 404 `**` | Not found page |
| Language prefix `/:lang` (MK/EN/AL) | Same; switch in footer + Account |
| ✚ | Track order without account, DM ordering, personalisation with ribbon/balloon preview, Dekora coins visuals, Valentine block |

## Owner dashboard
| Old feature | New place |
|---|---|
| Login | Owner sign in |
| Topbar menu + sign out | Sidebar / bottom tabs; Settings → Team & sign-in → Sign out |
| Overview: sales today, pending orders, visitors today, total customers, weekly sales, needs confirmation call | Overview (all kept + more) |
| Analytics: 7/30 days, revenue, orders, visitors, conversion, avg order value, pending, revenue over time, orders/day, visitors/day, revenue by category, top products | Overview: stat tiles, chart (Sales / Orders / Visitors, 7 / 30 / Year), By category, Top products |
| Orders: status filter, table, unread dot, manual tag, details (customer, items with size/colours/extras/custom text, totals, delivery fee, points), status change, delete | Orders (all kept) + confirmation call ✚, tick-off list ✚, photos ✚, print slip ✚, copy for ELS ✚, cancel/restore ✚, Tetovo pickup flow ✚ |
| Manual order form: name, phone, email, city (+ add city), address, payment, starting status, note, items search with sizes & qty | New order modal (all kept) + paste DM link ✚, source ✚, delivery method ✚, lettering/card per item ✚ |
| New-order toast stack | Overview toast + unread badge |
| Products: category filter, trending/featured filters, grid, sale badge, sold out/restock, edit, delete | Products page (+ duplicate ✚, top pick ✚) |
| Manage categories (occasion/type, rename, translations) | Products → Categories |
| Product form: photos (reorder, remove, crop), name + translations, base price, sale price, categories (+ new occasion/type), tags, description + translations, sold out, trending, featured, sizes (price + sale per size), custom size calculator, colour groups (sold out, save to palette), customer text, extras (+ translations, ask for text), live preview | Add product wizard (6 steps), all kept; translations automatic with manual override ✚ |
| Homepage: hero banner (featured product or custom photo, headline, paragraph, button + link, translations), promo banner (message, link, countdown, rolling 24h), category tile photos, trending / featured picks | Storefront (all kept) + shop-wide sale ✚, personalisation price ✚, top picks order ✚ |
| Customers: name, joined, email, phone, points, orders, total spent | Customers (+ details, adjust coins ✚, export ✚, new order for them ✚) |
| Reviews: average, distribution filter, delete | Reviews (+ approve / hide ✚) |
| FAQ: add, edit, delete, reorder ▲▼, translations; contact info: Instagram, email, location, multiple phones | Settings → Contact, FAQ & legal |
| Notifications: Email, WhatsApp (pending), Telegram, test | Settings → Order alerts (+ daily summary ✚) |
| Team access: list, add admin (name, email, password) | Settings → Team (+ roles ✚, remove ✚) |
| Saved colours | Settings → Colours + wizard gallery |
| Delivery cities | City suggestions only; one fee in Settings → Delivery ✚ |
| Business rules in appsettings (delivery fee, points rate, redemption min/value, shipping days) | Settings → Delivery and Coins (editable ✚) |

**Intentionally not carried over:** Card payment option at checkout (cash only), physical shop address/hours.
