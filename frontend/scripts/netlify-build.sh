#!/usr/bin/env bash
# Static build (Cloudflare Pages / Netlify) for the shop or the owner dashboard (browser-rendered versions).
#   Base directory: frontend
#   Build command:  bash scripts/netlify-build.sh shop     (or: admin)
#   Publish:        frontend/dist/customer-app/browser      (or: frontend/dist/admin-app/browser)
# Environment variables (Netlify › Site configuration › Environment variables):
#   API_URL   e.g. https://dekora-api.onrender.com/api      (both sites)
#   SITE_URL  the shop's address, e.g. https://dekora-shop.netlify.app (both sites)
#   TEST_SITE true while testing: keeps the site out of Google (remove for a real launch)
set -euo pipefail
app="${1:?usage: netlify-build.sh shop|admin}"
: "${API_URL:?Set API_URL in the Netlify environment variables}"
SITE_URL="${SITE_URL:-https://dekora.mk}"
SITE_URL="${SITE_URL%/}"

if [ "$app" = "shop" ]; then
  sed -i "s|__API_URL__|${API_URL}|g; s|__SITE_URL__|${SITE_URL}|g" projects/customer-app/src/environments/environment.ts
  npx ng build customer-app --configuration spa
  out=dist/customer-app/browser
elif [ "$app" = "admin" ]; then
  sed -i "s|__API_URL__|${API_URL}|g; s|https://dekora.mk|${SITE_URL}|g" projects/admin-app/src/environments/environment.ts
  npx ng build admin-app --configuration production
  out=dist/admin-app/browser
else
  echo "Unknown app: $app" >&2
  exit 1
fi

# Every address opens the app (it handles its own pages).
echo "/*  /index.html  200" > "$out/_redirects"

if [ "$app" = "shop" ] && [ "${TEST_SITE:-}" != "true" ]; then
  # A static host has no server for these: write them from the live catalogue.
  node scripts/static-seo.mjs "$out"
fi

if [ "$app" = "admin" ] || [ "${TEST_SITE:-}" = "true" ]; then
  # Not for search engines: the owner dashboard always, the shop while it's a test.
  printf 'User-agent: *\nDisallow: /\n' > "$out/robots.txt"
  printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > "$out/_headers"
fi
echo "Built $app → $out"
