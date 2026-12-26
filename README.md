# Dekora

A complete e-commerce platform for Dekora, a handmade gift shop in Tetovo, North Macedonia
(satin rose bouquets, gift boxes, sweet gifts and eternal roses). Two sides, one codebase:
a trilingual storefront customers order from, and a dashboard the owner runs the business with.

## Architecture

- **Backend:** ASP.NET Core 9 Web API (C#), Entity Framework Core 9 + PostgreSQL (Npgsql),
  ASP.NET Core Identity with JWT auth, role-based team access
- **Frontend:** Angular 21 with signals, as two apps sharing one workspace:
  - `customer-app`: the storefront, server-side rendered (Angular SSR) for speed and SEO
  - `admin-app`: the owner dashboard
  - `shared`: models, utilities, design tokens and UI components used by both
- **Languages:** Macedonian (default), English and Albanian, with locale-prefixed routes; the owner
  writes in Macedonian and everything is translated automatically on save
- **Hosting:** Docker Compose behind Caddy (HTTPS, compression, security headers), or a free test
  setup on Netlify + Render + Neon. See [DEPLOYMENT.md](./docs/DEPLOYMENT.md).

## Folders

| Folder / file | What is in it |
|---|---|
| `backend/` | The API (`Dekora.Api`) and its tests (`Dekora.Api.Tests`) |
| `frontend/` | The Angular workspace: `projects/customer-app`, `projects/admin-app`, `shared` |
| `design-handoff/` | The approved design: prototype pages, tokens, screenshots, motion and docs |
| `docs/` | Deployment guide and the earlier product and UI specs |
| `scripts/` | One-off helper scripts (database copy, designer translations) |
| `docker-compose.yml`, `Caddyfile` | The production server setup |
| `render.yaml`, `neon.ts` | The earlier free test hosting |

## Storefront

- Shop by type and occasion, with illustrated occasion tiles
- Search that understands Cyrillic and Latin typing and all three languages ("kutija" = "кутија" = "box")
- Product pages: photo gallery, sizes, colours (with photo per colour), a "how many" price calculator,
  extras, live ribbon / balloon lettering preview, handwritten card, Instagram DM ordering
- Bag and checkout: cash on delivery, ELS Kargo across North Macedonia or arranged pickup in Tetovo,
  preferred delivery dates (owner-defined weekdays and closed dates), promo codes, free delivery over
  a threshold, stock checks before ordering
- Dekora coins: earned per order (credited on delivery), welcome and review bonuses, spendable at
  checkout; progress meter and celebration when the next reward is reached
- "Add something small" suggestions that show what each item unlocks (free delivery, coins)
- Accounts, order tracking without an account, saved gifts with back-in-stock emails, reviews
- Customer emails in their language for every order step
- SEO: per-page titles and descriptions, hreflang, Open Graph, schema.org (Store, Product, FAQ,
  breadcrumbs), readable product URLs, sitemap.xml and robots.txt

## Owner dashboard

- Overview: sales, orders, visitors, conversion, needs-attention list, sale switch, top products
- Orders: status workflow per delivery method, confirmation calls, "to make" checklist, packing slip,
  manual orders from DMs and phone, review links
- Products: six-step product wizard (photos with cropping, categories, sizes and sales, colour sets
  and gallery, personal touches, publish), category manager, stock and top-pick switches
- Storefront editor with a live phone preview: sale and countdown, promo code, personalisation price,
  top strip, home banner, hero product, top picks order, category photos
- Customers & reviews: order history, coin adjustments with reasons, review approval
- Settings: delivery days and fees, coins, order alerts (email, Telegram), team members with access
  levels, contact and FAQ, legal pages, Instagram/ads/Search Console, colour gallery

## Engineering notes

- Server-side authority for prices, sales (the better of product and shop sale, never both), promo
  codes, delivery rules, coins and stock
- EXIF-aware image processing (SkiaSharp); photos stored in PostgreSQL so one backup holds everything
- Every schema change is an EF Core migration; existing data is migrated, never dropped
- Rate limiting on public endpoints, forwarded-header handling behind the proxy, HTML-encoded emails,
  verified Telegram webhook
- Accessibility: reduced-motion support, minimum tap target and text sizes, labelled controls

## Local development

Requirements: .NET 9 SDK, Node 22, PostgreSQL.

```bash
# API (http://localhost:5297) — set ConnectionStrings:Default and Jwt:Key with dotnet user-secrets
cd backend/Dekora.Api
dotnet run --launch-profile http

# Storefront (http://localhost:4200) and dashboard (http://localhost:4201)
cd frontend
npm install
npx ng serve customer-app --port 4200
npx ng serve admin-app --port 4201
```

## Deployment

See [DEPLOYMENT.md](./docs/DEPLOYMENT.md): a free test deployment (Netlify + Render + Neon) and the
production Docker setup.
