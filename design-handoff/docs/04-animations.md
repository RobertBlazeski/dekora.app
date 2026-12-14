# 04 · Animations

Exact keyframes and classes: `docs/animations-extracted.md` (51 keyframes, copied from the prototype). This page describes the **choreography**: what plays, in what order, and why.

Global rules:
- Easing vocabulary: spring `cubic-bezier(.3,1.4,.5,1)`, strong spring `(.3,1.5,.5,1)`, out `(.2,.8,.2,1)`, sheet `(.16,1,.3,1)`, draw `(.6,0,.2,1)`.
- Respect `prefers-reduced-motion: reduce`: replace movement with a 150ms fade, stop marquees and spinning coins.
- Animate only `transform` and `opacity` (and `stroke-dashoffset` for drawn lines).

## Customer

### Add to bag: the parcel (Main.dc.html)
Button label changes to "Wrapping it…" while running. Total ≈ 2.1s.
| t (ms) | What |
|---|---|
| 0 | A parcel box rises from the button: `pcRise` .42s strong spring (from `translateY(40px) scale(.6) rotate(-6deg)`, opacity 0) |
| 450 | Vertical ribbon band draws down: `pcBandV` .28s draw easing, origin top |
| 620 | Horizontal band draws across: `pcBandH` .28s, origin left |
| 820 | Bow pops on top: `pcBow` .4s spring (scale 0 → 1.2 → 1, slight rotate) |
| 950 | Parcel flies to the bag icon in an arc: X `pcX` .62s ease-in-ish `(.55,0,.85,.55)`, Y `pcY` .62s `(.15,.65,.35,1)` on separate wrappers, while `pcShrink` scales it to .22 and rotates 18° |
| 1560 | Parcel gone; bag icon squashes (`bagHit` .55s spring); item count flips in (`cntFlip` .35s) |
| 1900 | Bag sheet slides up (`shUp` .5s sheet easing) with scrim fade; inside, divider line draws (`lineIn` .7s at +250ms), item row rises (`itemIn` .45s at +300ms), add-ons at +420ms |

The X/Y distances in the prototype (171px, −494px) are for a 390×844 screen. In the build, **measure** from the button to the bag icon at runtime.

### Add-on gets wrapped (bag sheet → "Make it a set")
Tapping an add-on: card presses (`awPress` .5s spring), a ribbon wraps it: vertical band (`aw-v`, .25s at 100ms), horizontal band (`aw-h`, .25s at 250ms), bow (`aw-bow`, .4s at 420ms); label becomes "Wrapped ✓".

### Save heart
See 03-components → Save heart (`hrtPop`, `hrtRing`, `hrtDot`).

### Dekora coin
`coinSpin` 2.4s infinite (Account card, Home banner, Sign in); `coinDrop` .6s spring once (Success, Home banner second coin).

### Home
- Hero ribbon draws itself (`hmDraw`, stroke-dashoffset 900 → 0).
- Sections rise in as they enter the viewport (`hmRise` 18px + fade) — use IntersectionObserver, once.
- Shop-by-type icons sway gently (`hmSway` ±3°).
- Top picks marquee (`hmMarq`, 30s linear infinite), pause on hover / touch.
- Countdown updates every second.

### Product page
- Personalise box: ribbon preview updates live; card toggle rotates "+" 45° and slides the paper note open.
- Sheets: `shUp` / `shDown`, scrim `fadeIn` / `fadeOut`.
- Trending marquee like Home.

### Reviews → thank-you → coins (Main + Account) · motion/review-thanks-coins.gif, motion/review-appears.gif
All CSS is in `Main.dc.html` / `Account.dc.html` (block starting `@keyframes rvEnv`). Sequence after **Send review**:
1. Button says "Sending…" (700ms, real request).
2. Sheet content swaps to the thank-you: envelope pops in (`rvEnv` .7s, overshoot); burgundy wax seal with a gold tick stamps down at 550ms (`rvSeal`, scale 2.4 → 1); 10 small gold/burgundy stars burst out of the seal at 800ms (`rvSpark`).
3. Title and text rise (`rv-t1` 0.9s, `rv-t2` 1.05s).
4. Five coins fall in from above, staggered 160ms from 1.2s, and drop into the burgundy pill (`rvCoinFall` 1s); the pill bumps (`rvPill`) and **+[N]** counts in at 2.1s (`rvCount`).
5. Note + "See my review" rise (1.9s / 2.3s).
6. "See my review" closes the sheet, scrolls to Reviews, and **their review appears first** with a blush glow that fades (`rvMine` 1.6s) and a "Waiting to go live" pill.
- Stars pop when picked (`rvStarPop` / `rvStarPopB`, alternate classes so it replays every tap). The "Write a review" button gently pulses (`rvPulse` 2.4s infinite).
- Account: the "+[N] on the way" chip pours into the coins card (`ck-pour`); the new review card in "Your reviews" uses `rvMine`.

### Checkout coins · motion/checkout-coins.gif
- **Coin meter** under the total: coin + "You'll earn +[N] Dekora coins", a bar (gold = coins you have, striped burgundy = this order, fills in with `ckFill` .9s) and a smart line: "This order reaches your next reward ✓" or "After this order: [N] to your next reward".
- **Every change that moves the total** (delivery mode, date, Tetovo, promo code, coins switch) makes the coin hop and flip (`ckHopA` / `ckHopB` alternate, .7s). Bar widths animate (.6s).
- **Use my Dekora coins** on: three coins pour into the "Coins" line one by one (`ckPour`, 120ms apart), the amount pops in, the line and the total row flash blush (`ckFlash`). Turning it off reverses the meter.

- Section reveals and the Tetovo / date panels pop in (`ckPop` .3s, −6px → 0).
- Selected date chip lifts 2px.

### Order confirmed (Success.dc.html)
Gift box assembles and wraps (box rises, ribbons draw, bow pops), then headline "It's being *wrapped*" and lines rise in sequence (`ok-up`, `ok-up2`…). Coins panel (motion/order-coins-earned.gif): five coins fall into the burgundy coin circle from 2.0s (`rvCoinFall`), circle bumps (`rvPill` at 1.9s), "+[N]" counts in at 2.9s. Under it, the review hint row ("review it and earn +[N] more").

### Account
Coins progress bar fills (`acFill` 1.4s at 300ms). The current tracking step pulses (`acDot` 1.8s infinite).

### Track order, Sign in, Help
Result card / answer rises in (`cuIn` .5s), progress bar fills (`cuFill`), FAQ "+" rotates 45° when open.

## Owner
- Cards and rows enter with `adIn` (.5s, 10px rise), staggered 50–70ms.
- Order detail panel slides in from the right (`adSlide` .45s). On phone it opens as a full-screen sheet.
- "New order" dot pulses (`adPulse` 1.8s).
- Sales bars grow from the bottom (`adBar` .9s, staggered 60ms).
- Switch knobs spring; status buttons and chips transition `all .2s`.
- Wizard: each step slides in (`adSlide`); progress bar width transitions .4s out easing.
- Publish: confirmation strip rises in.
- New-order toast slides in on Overview 1.8s after load in the preview; in the build, show it when a real new order arrives (SignalR or polling, as the old site's order toasts did).

### Reduced motion
All review/coin animations switch off under `prefers-reduced-motion: reduce` (falling coins and sparks are hidden; everything shows in its end state).
