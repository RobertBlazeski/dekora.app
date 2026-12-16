# 03 · Components

Build these once (shared library or one per app) before building pages. File names point to where each is visible in the prototype.

| Component | Spec | Seen in |
|---|---|---|
| **Primary button** | Burgundy fill, paper text, 600 weight, radius 14–16px, height 52–56 (CTA) or 44 (normal). Active: `scale(.97)`. Optional right-side arrow or price. Shadow on main CTAs | Main, Checkout, Cart |
| **Secondary button** | Transparent, 1px `line-strong`, ink text, radius 12px, height 40–44 | everywhere |
| **Outline button** | 1px burgundy, burgundy text (e.g. DM, Print slip, "Tell me when it's back") | Main, Orders, Wishlist |
| **Dashed add button** | 1px dashed `line-rose`, burgundy text, "+ Add …" | Settings, Product wizard |
| **Chip / pill** | Height 40–44, radius 12 (filters) or 999 (tags). Selected = burgundy fill; light-selected = blush + rose border | Shop, Orders, wizard |
| **Segmented control** | Track `sand-2` with 4px padding, radius 12–14; selected segment = card bg + burgundy text + tiny shadow | People tabs, Sign in, Legal, sale kind |
| **Switch** | 48–50×28–30, radius 15, track burgundy when on / `#E3D6CC` off; knob 20–22px card colour; knob slides with spring `cubic-bezier(.3,1.4,.5,1)` .25s | Settings, wizard, Checkout coins |
| **Radio card** | Full-width card, 64px min height, radio dot that grows a 6px burgundy border when selected | Checkout delivery modes |
| **Date chip** | 76×86, radius 16, weekday eyebrow + Playfair date + small tag. Selected burgundy and lifts 2px. Disabled = dashed border, faint, not clickable (Sunday) | Checkout |
| **Input** | Height 44 (owner) / 50 (customer), radius 12–14, 1px `line-strong`, card bg, 16px text; focus: burgundy border + `0 0 0 3px rgba(142,19,48,.12)` | everywhere |
| **Card** | Card bg, 1px `line`, radius 20 | everywhere |
| **Bottom sheet** | Absolute bottom, radius 28 28 0 0, paper bg, drag handle 40×5; scrim `rgba(34,23,25,.42)` fades in; sheet slides up `.5s cubic-bezier(.16,1,.3,1)`, down `.3s ease-in` | Main (bag, DM, review) |
| **Modal (owner)** | Scrim `rgba(43,30,33,.45)`; panel max-width 560, radius 24; on phone becomes full-screen fixed | Orders → New order |
| **Save heart** | See below | Main header, Home top picks, Saved gifts |
| **Dekora coin** | See below | Account, Checkout, Cart, Main, Success, Sign in, owner Customers |
| **Countdown strip** | Burgundy top bar, message + pill with live `Dd HH:MM:SS` | Home |
| **Marquee** | Horizontal auto-scroll of product cards, duplicated list, `translateX(-50%)` over 30s linear, pauses on hover | Home top picks, Main trending |
| **Product card** | Tinted photo 4:5 radius 20, optional tag pill top-left, heart top-right, Playfair name, price | Home, Shop, Main, Wishlist |
| **Ribbon preview** | Burgundy band with gold Playfair italic text, updates live as the customer types | Main, Orders "To make" |
| **Stepper (owner wizard)** | Pills with numbered dot (✓ when done), progress bar 4px under them, sticky Back / Next bar at bottom | Add product |
| **Status stepper (owner order)** | 4 equal buttons; current = burgundy, done = blush, future = outline | Orders |
| **Tick-off checklist** | Row button with 26px rounded box that turns burgundy ✓ and strikes the text | Orders "To make" |
| **Data rows (owner)** | Desktop: grid table. Phone (<760px): stacked; header hidden, columns marked `ad-hide-s` hidden, important info moved under the name | Orders, Customers |
| **Owner shell** | Desktop: 230px sidebar (logo, nav with order-count badge, "View shop", signed-in name) + fluid main. Phone (<760px): sidebar hidden, small top bar (wordmark + View shop), sticky bottom tab bar with 6 tabs (Home, Orders, Products, Shop, People, Settings), active tab on blush | all owner pages |
| **Toast (owner)** | Burgundy card slides in at top of Overview: pulsing dot, "New order #… · name · total", tap → order, × dismiss | AdminDash |
| **Empty state** | Line illustration, Playfair line with italic word, short hint, primary CTA | Cart, Wishlist |

## Save heart
- Shape: `assets/icons/heart-*.svg`, stroke 1.7, burgundy.
- Container: circle, cream `rgba(255,253,249,.94)` with `0 4px 12px rgba(43,30,33,.12)` on photos; transparent in headers.
- Sizes: 34–44px hit area; icon 15–20px.
- Off: outline. On: filled burgundy.
- **When it turns on** (only then): the icon pops (`hrtPop` .5s spring), a burgundy ring expands and fades (`hrtRing` .5s), and 8 dots (burgundy / gold alternating) burst outward 19px (`hrtDot` .55s). Turning off has no burst.
- Saved gifts page: tapping a saved heart un-saves it but keeps the card with "Removed · tap the heart to keep it"; tapping again re-saves with the burst. Items disappear on next visit.
- `aria-pressed` reflects state. Motion reference: `motion/saved-gifts-heart.gif`.

## Dekora coin
- `assets/icons/dekora-coin.svg`: gold coin (radial gradient face `#F6E2B4 → #D7B477 → #B38A4C`, darker rim gradient, dotted reeded edge, inner ring, top-left shine) with the **Dekora emblem "d"** struck in burgundy with a soft shadow.
- Sizes: 18px inline with text (never smaller), 22–28px in rows/toggles, 34–56px as a feature.
- Animations: `coinSpin` (rotateY 360° over 2.4s, infinite, on feature coins only), `coinDrop` (drops in with a bounce when coins are earned, e.g. Success).
- Gradient ids must be unique per instance if inlined (or use the SVG file as an `<img>`/sprite).
- Motion reference: `motion/account-coin-spin.gif`.
