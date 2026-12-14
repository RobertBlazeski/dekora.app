# 11 · Reading the prototype files

`prototype/*.dc.html` are the exact source of every preview screen. They're written in a small template format; this is all you need to know to translate them to Angular.

## Structure of a file
```html
<x-dc>
  <helmet> <link fonts> <style> …page CSS, @keyframes… </style> </helmet>
  …markup with inline styles…
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>
class Component extends DCLogic {
  constructor(p){ super(p); this.state = {…}; }   // initial UI state
  componentDidMount(){…}  componentWillUnmount(){…}  // timers (countdowns, toasts)
  renderVals(){ … return { key: value, handler: () => this.setState({…}) }; }
}
</script>
```

## Template syntax → Angular
| Prototype | Meaning | Angular |
|---|---|---|
| `{{name}}`, `{{item.field}}` | value from `renderVals()` (or loop item) | `{{ name() }}` / signal or computed |
| `style="{{x.style}}"` | style string computed in JS | `[ngStyle]` or classes with modifiers (preferred) |
| `onClick="{{fn}}"` | click handler | `(click)="fn()"` |
| `onInput="{{fn}}"` | input handler, receives the event | `(input)="fn($event)"` |
| `<sc-for list="{{items}}" as="p">…</sc-for>` | repeat children for each item | `@for (p of items(); track p.id)` |
| `<sc-if value="{{flag}}">…</sc-if>` | render children if truthy | `@if (flag())` |
| `hint-placeholder-*` attributes | editor hints only | ignore |
| `data-picture-slot` | where a real photo goes | `<img>` with the real image |
| `[PRICE]`, `[N]`, `[DATE]`, `[NAME]` … | placeholders | real API data |
| `this.setState({...})` | state change → re-render | update signals |
| `later(ms, fn)` / `setTimeout` | animation sequencing | `setTimeout` (clear on destroy) or animation events |

Many styles are built in `renderVals()` as strings (e.g. selected vs unselected chip). Read the JS to see both states, then express them as CSS classes in Angular.

## Admin phone copies
`AdminXxxPhone.dc.html` files are generated copies of `AdminXxx.dc.html` at 390px — same markup. The responsive behaviour comes from the CSS at the top of each owner file (`@media (max-width:760px)` rules: `.ad-side` hidden, `.ad-tabs` shown, `.ad-hide-s` hidden, `.ad-stack` / `.pp-grid` stacked rows, order detail becomes a full-screen sheet).

## Shared snippets
- Save heart markup + CSS (`.hrt`, `.hrt-on`, `.hrt-fx`, `.hrt-ring`, `.hrt-dot`) appears in Main, Home, Wishlist.
- Dekora coin SVG (`.dk-coin`, `.dk-coin-spin`, `.dk-coin-drop`) appears in Main, Home, Checkout, Success, Account, Cart, Sign in, AdminPeople; clean version in `assets/icons/dekora-coin.svg`.

## Viewing them
Open `website-preview/customer.html` and `website-preview/owner.html` in any browser: they bundle these exact files with a tiny runtime (template rendering + DOM morphing), so every animation and interaction works. Use them and the screenshots for side-by-side checks. With Playwright you can screenshot your build and the preview at the same route and diff them.
