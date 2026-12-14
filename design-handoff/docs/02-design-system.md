# 02 · Design system

All values are in `design-tokens/` (`tokens.css`, `_tokens.scss`, `tokens.json`). This page explains how to use them.

## Colour

| Token | Hex | Use |
|---|---|---|
| `paper` | `#F7F1EA` | Page background everywhere |
| `paper-2` | `#FBF6F1` | Owner sidebar |
| `card` | `#FFFDF9` | Cards, inputs, sheets' inner cards |
| `sand` / `sand-2` | `#EFE5DB` / `#F3E9E1` | Summary panels, segmented-control tracks, chart tracks |
| `ink` | `#2B1E21` | Main text |
| `ink-2` | `#4E4042` | Secondary body text |
| `muted` | `#6E5F61` | Captions, labels, hints |
| `faint` | `#9C8E90` | Disabled, placeholder, "cancelled" |
| `burgundy` | `#8E1330` | **All primary actions**, selected states, prices, links |
| `burgundy-deep` | `#6B0E24` | Footer background, hover on links |
| `burgundy-ink` | `#5A1A2A` | Text on blush backgrounds, card-message text |
| `blush` | `#F3E3DE` | Info boxes, selected-light chips, badges |
| `blush-2` / `blush-3` | `#F8EDE8` / `#FBF4EE` | Selected table row / soft panels |
| `line` / `line-2` | `#E8DCD2` / `#F0E6DE` | Card borders / row dividers |
| `line-strong` | `#D6C6BC` | Input and secondary-button borders |
| `line-rose` | `#C9A9A6` | Dashed "add" buttons, decorative ribbons |
| `gold` / `gold-2` | `#B8925A` / `#C9A36A` | Stars, coin, gold accents on burgundy |
| `photo-1…4` | `#D9C3B8`… | Placeholder tints where real photos go |

Rules:
- **No dark-brown buttons.** Primary = burgundy fill + paper text. Secondary = transparent + 1px `line-strong` border + ink text, or burgundy outline + burgundy text.
- Burgundy only for things you can press or that are selected/important. Don't use it for big decorative areas except the deliberate burgundy blocks (Valentine block, coins card, footer, sale card, toast).
- Text on burgundy: `#F7F1EA`; secondary text on burgundy: `#F3DCD5`; gold accents `#C9A36A`.

## Typography

| Role | Font | Size / line height | Notes |
|---|---|---|---|
| Display H1 | Playfair Display 400 | 34–40px / 1.05–1.1 | One word in *italic* for charm ("Saved *gifts*", "Your *bag*") |
| H2 / section | Playfair Display 400 | 22–28px | Same italic accent rule |
| Card title | Playfair Display 400 | 16–20px | Product names |
| Body | Instrument Sans 400 | 14–16px / 1.5–1.6 | 16px inside inputs (prevents iOS zoom) |
| Label / caption | Instrument Sans 400–600 | 12–13px | `muted` colour |
| Eyebrow | Instrument Sans 400 | 11px, letter-spacing .12–.16em, UPPERCASE | e.g. "THE ONE EVERYONE'S ORDERING" |
| Price | Instrument Sans 600 | 14–22px | Burgundy for sale price, struck-through `faint` for old price |
| Lettering preview | Playfair Display *italic* | 16–22px | Gold `#E9CB92` on burgundy ribbon |

Load fonts with Cyrillic and Latin-ext subsets (Macedonian and Albanian). Use `font-display: swap`.

### Phone readability (minimums, enforced in the redesign)
- **Nothing below 11px.** Eyebrows and tiny badges are 11px; captions 12px; body 14px+; inputs 16px.
- **Tap targets ≥ 40px tall, ideally 44px.** Primary CTAs 52–56px. Icon buttons 40–44px square.
- Text links that act as buttons (Edit, Remove, Forgot password) get padding to reach a 40px hit area.
- Contrast: `muted` on `paper` passes AA for 12px+; never put `faint` text on `paper` for anything the user must read.
- On phones, owner tables become stacked rows (see 03-components → Data rows).

## Spacing
4px base. Common: 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28. Phone page side padding 18–22px; cards inside 14px gutters. Owner main area padding `clamp(16px, 3vw, 40px)`.

## Radii (soft everywhere)
| Thing | Radius |
|---|---|
| Images / product cards | 16–24px (hero 28px) |
| Cards / panels | 20–22px |
| Bottom sheets | 28px top corners |
| Inputs | 12–14px |
| Buttons | 12–16px |
| Chips / pills / badges | 999px |
| Phone artboard frame (preview only) | 36px |

## Shadows
Used sparingly: CTA `0 8px 20px rgba(142,19,48,.22)`, floating heart `0 4px 12px rgba(43,30,33,.12)`, owner toast `0 10px 26px rgba(142,19,48,.25)`, handwritten card `0 12px 26px rgba(43,30,33,.08)`. Ordinary cards use a 1px border, not a shadow.

## Iconography
Thin line icons, 1.5–1.7px stroke, round joins, `currentColor`, 18–22px. The prototype uses inline SVG paths; reuse those paths (open the prototype file) or a matching line-icon set (Lucide is close). Special icons: `assets/icons/dekora-coin.svg`, `heart-outline.svg`, `heart-filled.svg`.

## Logo
`assets/logos/`: wordmark (header, 22–30px tall), emblem (owner sidebar, login, favicon), badge (social). Never redraw, recolour or stretch.

## Voice
Warm, short, honest. Second person. Playful italics on one word. Never over-promise delivery. Examples: "Gifts they'll *keep* talking about." · "*Wrapped* & in your bag" · "This ribbon *came undone*" (404).
