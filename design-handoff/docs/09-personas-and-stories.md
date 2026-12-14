# 09 · Personas and stories

These are the acceptance tests. Before a phase is "done", walk each related story on a real phone (390px) and on a computer. Board picture: `personas-and-stories.png`.

## Personas

### Elena · 27 · Skopje · customer
Saw the Valentine's ad on Instagram, orders on her phone in a lunch break. Wants it to arrive on a set day and look special.

Needs: Phone, one hand, Knows exactly what she wants, Worried it arrives late.

### Arben · 34 · Gostivar · customer
Reads in Albanian, short on time. Would rather message on Instagram than fill a form.

Needs: Albanian language, Last-minute, Trusts a person more than a form.

### Vesna · 58 · Tetovo · customer
Buying a birthday gift for her daughter. Not confident online; needs big, clear steps and wants to talk to someone.

Needs: Larger text, simple words, Wants a phone call, Tetovo, so pickup.

### Teuta · 21 · student · customer
On a budget. Saves gifts for later, uses coins and promo codes, compares before buying.

Needs: Price-sensitive, Has an account, Comes back often.

### The owner · Dekora · works from home
Runs everything from the phone between wrapping orders; sets up products and sales on the computer in the evening.

Needs: Phone first, computer second, Many DMs a day, Can't afford a mistake on lettering.

### The helper · part-time · wraps orders
Only needs to know what to make, for whom and by when. Should not touch prices or settings.

Needs: Orders only access, Works with hands full, Ticks things off.

## Stories

| # | Who | Story | Where it happens | Status in design | Done in build |
|---|---|---|---|---|---|
| 1 | Elena | I can pick the day my gift should arrive, and I'm told honestly if that day isn't possible. | Checkout › Preferred date (Sundays off, Sat office pickup, Fri 12 Feb last day) | In the design | ☐ |
| 2 | Elena | I can put a name on the ribbon and see how it will look before I buy. | Product › Personalise it (live ribbon preview, free until 14 Feb) | In the design | ☐ |
| 3 | Elena | After adding to my bag I can add a small extra without leaving the page. | Product › add-to-bag sheet › Make it a set | In the design | ☐ |
| 4 | Elena | I know what I'll pay and how: cash to the courier, no surprises. | Checkout summary › To pay on delivery | In the design | ☐ |
| 5 | Elena | I can check where my order is without an account. | Track order (order number + phone) | In the design | ☐ |
| 6 | Arben | I can read the whole site in Albanian. | Language switch MK / EN / AL on every page (translations automatic) | **Build it** (not drawn in full) | ☐ |
| 7 | Arben | I can send the exact product I want to Dekora on Instagram in one tap. | Product › DM button › message copied with link, Instagram opens | In the design | ☐ |
| 8 | Vesna | I live in Tetovo and get told clearly that someone will call me to arrange pickup. | Checkout › Tetovo › Pickup in Tetovo | In the design | ☐ |
| 9 | Vesna | I can call or message a person easily from any page. | Help & contact (call, Instagram), footer phone | In the design | ☐ |
| 10 | Vesna | Buttons are big enough and the steps are numbered. | All tap targets 44px+, numbered checkout 01–04, body text 14–16px | In the design | ☐ |
| 11 | Teuta | I can save gifts and come back to them. | Heart › Saved gifts | In the design | ☐ |
| 12 | Teuta | I earn coins and can use them at checkout. | Account › coins card, Checkout › Use my coins | In the design | ☐ |
| 13 | Teuta | I can use a promo code. | Checkout › Have a promo code? | In the design | ☐ |
| 14 | Teuta | I'm told when a sold-out gift is back. | Saved gifts › Tell me when it is back | In the design | ☐ |
| 15 | Teuta | I can review a gift I received and get coins for it. | Account › Gifts waiting for your words (tap a star) · Past gifts › Leave a review · Product › Reviews | In the design | ☐ |
| 15a | Teuta | After I send a review I clearly see it worked: a thank-you, my review on the page, and coins on the way. | Review sheet › thank-you + coins · Reviews list › "You · Waiting to go live" · Account › "+[N] on the way" | In the design | ☐ |
| 15b | Elena | At checkout I can see how many coins this order earns me and how close I am to a reward. | Checkout › coin meter | In the design | ☐ |
| 15c | The owner | When a DM order is delivered I can send the customer a review link in one tap. | Order › Delivered › Copy review link | In the design | ☐ |
| 16 | Everyone | If something goes wrong I land somewhere friendly. | Not found page, empty bag, no saved gifts | In the design | ☐ |
| 17 | Everyone | I can read the terms, privacy and returns. | Terms / Privacy / Returns page | In the design | ☐ |
| 18 | The owner | I hear about a new order the moment it comes in, on the app I use. | Settings › Order alerts (Email, WhatsApp, Telegram) + live order popup | In the design | ☐ |
| 19 | The owner | I can see what needs me today in one look. | Overview › Needs attention (unopened, to call, to hand to ELS, Tetovo pickups, sold out, reviews) | In the design | ☐ |
| 20 | The owner | I never get the lettering wrong. | Order › To make: photo, size, colours, big lettering, tick-off list | In the design | ☐ |
| 21 | The owner | Every cash order is confirmed by phone before I wrap it. | Order › Needs a confirmation call | In the design | ☐ |
| 22 | The owner | I can turn a DM into an order by pasting the link. | Orders › New order › Paste link | In the design | ☐ |
| 23 | The owner | I can add a product step by step without a wall of fields. | Add product: 6 steps with live preview | In the design | ☐ |
| 24 | The owner | I can create a new category or colour on the spot, and new colours are saved for next time. | Add product › Category / Colours | In the design | ☐ |
| 25 | The owner | I can run a sale with dates and a countdown, and switch it off fast. | Storefront › Sale & countdown, Overview › sale switch | In the design | ☐ |
| 26 | The owner | I can see how the shop is doing. | Overview › sales / orders / visitors, top products, by category, average order, visitors who order | In the design | ☐ |
| 27 | The owner | I can manage everything from my phone. | All owner pages, phone layout with bottom tabs | In the design | ☐ |
| 28 | The helper | I only see orders and can mark them as I go. | Team › Orders only access, status buttons, tick-off list | In the design | ☐ |
| 29 | The owner | Balloon products ask for lettering on the balloon, not a ribbon. | Product page balloon version (set by Add product › Lettering: On the balloon) | **Build it** (not drawn in full) | ☐ |
| 30 | Everyone | The shop works well on a computer too. | Computer layouts for shop, product, bag, checkout | **Build it** (not drawn in full) | ☐ |

## Checks for everyone
- Tap targets ≥ 40px; text ≥ 11px; inputs 16px.
- Works at 360, 390, 430px and 1280px+.
- Every page in MK / EN / AL with no overflow (Macedonian and Albanian words are longer: test them).
- Reduced motion respected.
- Honest delivery copy everywhere (01-brief-and-rules).