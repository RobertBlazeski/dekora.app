import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order, OrderStatus, ProductListItem, TrackedOrder } from '@dekora/shared';
import { Coin, EmText } from '@dekora/ui';
import { GiftRow } from '../../components/gift-row/gift-row';
import { OrdersApi } from '../../core/api/orders.api';
import { AuthService } from '../../core/auth/auth.service';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { CatalogueStore } from '../../core/catalogue.store';
import { MyOrdersService } from '../../core/my-orders.service';
import { PeopleService, Person, daysTo, nextDate } from '../../core/people.service';
import { PicksService } from '../../core/picks.service';
import { formatDay } from '../../core/dates';
import { productNames } from '../../core/product-name';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { fill, texts } from '../../core/texts';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { NavService } from '../../shell/nav.service';
import { MONTHS_LONG, WhoService } from '../../shell/who.service';
import { Icon } from '../../ui/icon';
import { carry } from '../../ui/photo-tap';
import { MINE } from './mine.texts';

const STEP: Record<OrderStatus, number> = { PendingConfirmation: 0, Confirmed: 0, Preparing: 1, Shipped: 2, Delivered: 3, Cancelled: -1 };
interface Row { number: string; name: string; more: number; img: string | null; status: string; step: number; own?: boolean }

/** My people and orders: names with their dates and a suggestion, the orders, coins and account, what was saved. For guests too. */
@Component({
  selector: 'app-mine',
  imports: [RouterLink, TranslatePipe, EmText, Icon, GiftRow, Coin],
  templateUrl: './mine.html',
  styleUrl: './mine.scss',
})
export class Mine {
  protected readonly nav = inject(NavService);
  protected readonly people = inject(PeopleService);
  protected readonly picks = inject(PicksService);
  protected readonly who = inject(WhoService);
  protected readonly auth = inject(AuthService);
  protected readonly tr = inject(TranslationService);
  private readonly api = inject(OrdersApi);
  private readonly mine = inject(MyOrdersService);
  private readonly wishlist = inject(WishlistService);
  private readonly catalogue = inject(CatalogueStore);
  protected readonly rules = inject(ShopSettingsStore).coinRules;
  protected readonly t = texts(MINE);
  protected readonly months = texts(MONTHS_LONG);
  protected readonly fill = fill;
  protected readonly carry = carry;
  protected readonly dm = INSTAGRAM_DM_URL;
  protected readonly first = computed(() => (this.auth.currentUser()?.fullName ?? '').trim().split(/\s+/)[0]);

  /** Nearest day first, then those without one; each with another gift. */
  protected readonly cards = computed(() => {
    const used = new Set<string>();
    return this.people.all()
      .map((p) => ({ p, days: p.day && p.month ? daysTo(nextDate(p.day, p.month)) : null }))
      .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
      .map((c) => {
        const idea = this.picks.forPerson(c.p.rel, c.p.id).find((g) => !used.has(g.id)) ?? null;
        if (idea) used.add(idea.id);
        const gave = (c.p.gave ?? []).slice(0, 3).map((g) => this.picks.ordered().find((p) => p.id === g.id)).filter((p) => !!p).map((p) => this.picks.name(p!)).join(', ');
        return { ...c, idea, gave };
      });
  });
  protected kind(p: Person): string {
    return this.t()[p.kind === 'anniv' ? 'anniv' : p.kind === 'other' ? 'other' : 'bday'];
  }
  protected inDays(n: number): string {
    return n === 0 ? this.t().today : n === 1 ? this.t().tomorrow : fill(this.t().inN, { n });
  }

  protected readonly saved = computed(() => {
    const by = this.catalogue.byId();
    this.wishlist.count();
    return this.wishlist.idsSnapshot().map((id) => by.get(id)).filter((p): p is ProductListItem => !!p).reverse().slice(0, 8);
  });

  // ---------- orders: the account's, or the ones placed on this device ----------
  private readonly nameOf = productNames();
  private readonly account = signal<Order[]>([]);
  private readonly tracked = signal<Record<string, TrackedOrder>>({});
  protected readonly orders = computed<Row[]>(() => {
    if (this.auth.isLoggedIn() && this.account().length)
      return this.account().slice(0, 3).map((o) => ({ number: o.orderNumber, name: this.nameOf(o.items[0]?.productNameSnapshot ?? '', o.items[0]?.productId), more: o.items.length - 1, img: o.items[0]?.imageUrl ?? null, status: word(o.status, !!o.isTetovo), step: STEP[o.status], own: true }));
    return this.mine.list().map((m) => {
      const o = this.tracked()[m.number];
      return o
        ? { number: m.number, name: this.nameOf(o.firstItemName), more: o.itemCount - 1, img: o.firstItemImageUrl, status: word(o.status, o.isTetovo), step: STEP[o.status] }
        : { number: m.number, name: '', more: 0, img: null, status: '', step: -1 };
    });
  });

  // ---------- decorations asked for from this device (written down by the designer) ----------
  private readonly asked = signal(readAsked(isPlatformBrowser(inject(PLATFORM_ID))));
  protected readonly decor = computed(() =>
    this.asked().map((d) => ({ ref: d.ref, title: d.title, when: [/^\d{4}-\d{2}-\d{2}/.test(d.date) ? formatDay(d.date.slice(0, 10), this.tr.currentLocale(), { weekday: 'short', month: 'long' }) : d.date, d.city].filter(Boolean).join(', ') })),
  );

  constructor() {
    this.catalogue.load();
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    if (this.auth.isLoggedIn()) this.auth.refreshCurrentUser();
    effect(() => {
      const logged = this.auth.isLoggedIn();
      untracked(() => {
        if (logged) this.api.getMine().subscribe({ next: (o) => this.account.set(o), error: () => {} });
        else this.account.set([]);
        for (const m of this.mine.list()) this.api.track(m.number, m.phone).subscribe({ next: (o) => this.tracked.update((t) => ({ ...t, [m.number]: o })), error: () => {} });
      });
    });
  }
}
/** The same words as on the tracking page. */
const word = (s: OrderStatus, tetovo: boolean): string => (s === 'Cancelled' ? 'ui.ac.sCancelled' : 'ui.tr.' + ['received', 'wrapping', tetovo ? 'ready' : 'withEls', tetovo ? 'pickedUp' : 'delivered'][STEP[s]]);

interface Asked { ref: string; date: string; city: string; title: string }
function readAsked(browser: boolean): Asked[] {
  if (!browser) return [];
  try {
    const v: unknown = JSON.parse(localStorage.getItem('dekora.decorRequests') ?? '[]'), s = (x: unknown) => (typeof x === 'string' ? x : '');
    if (!Array.isArray(v)) return [];
    return v.filter((x) => x && typeof x.ref === 'string').sort((a, b) => (+new Date(b.at) || 0) - (+new Date(a.at) || 0)).slice(0, 5).map((x) => ({ ref: x.ref, date: s(x.date), city: s(x.city), title: s(x.title) }));
  } catch {
    return [];
  }
}
