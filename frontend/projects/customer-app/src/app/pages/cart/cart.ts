import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductListItem, bagPlan } from '@dekora/shared';
import { CallLine } from '../../components/call-line/call-line';
import { CoinProgress } from '../../components/coin-progress/coin-progress';
import { GiftFinish } from '../../components/gift-finish/gift-finish';
import { OwnPhotos } from '../../components/own-photos/own-photos';
import { CartItem } from '../../core/cart/cart.model';
import { CartService } from '../../core/cart/cart.service';
import { CartStockService } from '../../core/cart/cart-stock.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { PeopleService } from '../../core/people.service';
import { PicksService } from '../../core/picks.service';
import { names } from '../../core/product-name';
import { RecentlyViewedService } from '../../core/recently-viewed.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { fill, texts } from '../../core/texts';
import { NavService } from '../../shell/nav.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { GiftRow } from '../../components/gift-row/gift-row';
import { EmText } from '@dekora/ui';
import { Ribbon } from '../../ui/ribbon';
import { BagLine } from './bag-line';
import { CART } from './cart.texts';
import { LittleThings } from './little-things';

/** Bag: the gifts with their ribbons, one thing that goes with them, the whole price, one way on. */
@Component({
  selector: 'app-cart',
  imports: [RouterLink, TranslatePipe, EmText, Ribbon, GiftRow, BagLine, LittleThings, GiftFinish, CoinProgress, CallLine, OwnPhotos],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class Cart {
  protected readonly cart = inject(CartService);
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly nav = inject(NavService);
  protected readonly people = inject(PeopleService);
  protected readonly picks = inject(PicksService);
  protected readonly t = texts(CART);
  protected readonly fill = fill;
  protected readonly ids = computed(() => this.cart.cartItems().map((i) => i.productId));
  /** The person's name is said only when one of its ribbons carries it. */
  protected readonly forName = computed(() => (this.cart.cartItems().some((i) => names(i.lettering, this.people.name())) ? this.people.name() : ''));
  /** Everything that will be paid, said here already. */
  protected readonly plan = computed(() => bagPlan(this.cart.subtotal(), this.shop.bagRules()));
  protected readonly when = computed(() => {
    const w = this.shop.arrivalWords();
    return { a: w.a.replace(' ', '\u00a0'), b: w.b.replace(' ', '\u00a0') };
  });
  /** Line ids being removed — they fade before leaving. */
  protected readonly leaving = signal<Set<string>>(new Set());

  protected readonly stock = inject(CartStockService);
  /** Whether the summary's checkout button is on screen (then the phone bar steps aside). */
  protected readonly goVisible = signal(false);
  private readonly goBtn = viewChild<ElementRef<HTMLElement>>('go');

  // ---------- an empty bag: a name, and what would suit them ----------
  private readonly catalogue = inject(CatalogueStore);
  private readonly viewed = inject(RecentlyViewedService);
  private readonly draft = signal<string | null>(null);
  protected readonly name = computed(() => this.draft() ?? this.people.name());
  protected readonly ideas = computed(() => this.picks.forNow().slice(0, 8));
  protected readonly seen = computed(() => {
    const by = this.catalogue.byId();
    return this.viewed.ids().map((id) => by.get(id)).filter((p): p is ProductListItem => !!p && !!p.primaryImageUrl).slice(0, 8);
  });
  private hand: ReturnType<typeof setTimeout> | undefined;
  protected write(v: string): void {
    this.draft.set(v);
    clearTimeout(this.hand);
    this.hand = setTimeout(() => this.keep(), 1100);
  }
  protected keep(): void {
    clearTimeout(this.hand);
    const v = this.draft();
    if (v === null) return;
    const cur = this.people.current(), n = v.trim();
    // Fixing a name just typed changes that person; a different name is another person.
    if (n && cur && !cur.day && (cur.name.startsWith(n) || n.startsWith(cur.name))) this.people.patch(cur.id, { name: n.slice(0, 24) });
    else this.people.nameIt(n);
    this.draft.set(null);
  }

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    if (isBrowser && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(([e]) => this.goVisible.set(e.isIntersecting));
      effect(() => {
        io.disconnect();
        const el = this.goBtn()?.nativeElement;
        if (el) io.observe(el);
      });
      const root = document.documentElement;
      root.classList.add('has-bar');
      inject(DestroyRef).onDestroy(() => {
        clearTimeout(this.undoTimer);
        this.keep();
        io.disconnect();
        root.classList.remove('has-bar');
      });
    }
    this.stock.refresh();
  }

  /** The line just removed: "Отстрането · Врати" for 6 seconds. */
  protected readonly undo = signal<{ item: CartItem; index: number } | null>(null);
  private undoTimer: ReturnType<typeof setTimeout> | undefined;

  protected restore(): void {
    const u = this.undo();
    if (!u) return;
    this.cart.restoreItem(u.item, u.index);
    this.closeUndo();
  }

  protected closeUndo(): void {
    clearTimeout(this.undoTimer);
    this.undo.set(null);
  }

  protected remove(item: CartItem): void {
    const index = this.cart.cartItems().findIndex((i) => i.id === item.id);
    this.leaving.update((s) => new Set(s).add(item.id));
    clearTimeout(this.undoTimer);
    this.undo.set({ item, index });
    this.undoTimer = setTimeout(() => this.undo.set(null), 6000);
    setTimeout(() => {
      this.cart.removeItem(item.id);
      this.leaving.update((s) => {
        const n = new Set(s);
        n.delete(item.id);
        return n;
      });
    }, 260);
  }

  protected setQty(item: CartItem, q: number): void {
    if (q < 1) this.remove(item);
    else this.cart.updateQuantity(item.id, q);
  }
}
