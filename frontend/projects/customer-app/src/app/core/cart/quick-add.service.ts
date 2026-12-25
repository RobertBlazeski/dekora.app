import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Match, ProductDetail, ProductListItem, bestNext, kindOf, setFit, resolveAssetUrl, resolveProductName } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { asPhotoGroups, defaultChoice } from '../../components/gift-addons/addon-quick-view';
import { TranslationService } from '../../i18n/translation.service';
import { ProductsApi } from '../api/products.api';
import { CatalogueStore } from '../catalogue.store';
import { MarketingTagsService } from '../marketing-tags.service';
import { ShopSettingsStore } from '../shop-settings.store';
import { PeopleService } from '../people.service';
import { buildPersonalNote, inferLetteringType } from '../personalisation';
import { CartService } from './cart.service';
import { FlyToCartService } from './fly-to-cart.service';

/** Words for the ribbon and the card of the first gift that takes them. */
export interface Personal { lettering?: string; card?: string }

export interface Moment {
  /** What's written on the ribbon, when something is. */
  lettering?: string;
  /** The bag lines that were just added. */
  lines: string[];
  title: string;
  photos: string[];
  /** The gift itself, when it was one product: its sizes can be changed right there. */
  detail: ProductDetail | null;
  size: string | null;
}

/**
 * One tap into the bag from any card, exactly as shown: the price on the card, the colours in the
 * photo. Then a small "bag moment" says what happened, lets the size be changed on the spot and
 * offers the one thing that goes with it best (with the reason).
 */
@Injectable({ providedIn: 'root' })
export class QuickAddService {
  private readonly api = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly fly = inject(FlyToCartService);
  private readonly shop = inject(ShopSettingsStore);
  private readonly catalogue = inject(CatalogueStore);
  private readonly marketing = inject(MarketingTagsService);
  private readonly translation = inject(TranslationService);

  private readonly people = inject(PeopleService);
  private readonly router = inject(Router);

  readonly busy = signal<string | null>(null);
  readonly moment = signal<Moment | null>(null);
  /** What goes with it best (colours that belong together), the closest first. */
  readonly suggestions = computed<Match<ProductListItem>[]>(() => {
    if (!this.moment()) return [];
    const bag = this.catalogue.things(this.cart.cartItems());
    const mains = new Set(['bouquet', 'box', 'sweets']), hasMain = bag.some((b) => mains.has(kindOf(b)));
    const best = bestNext(bag, this.catalogue.products(), { subtotal: this.cart.subtotal(), freeOver: this.shop.freeDeliveryOver(), occasions: this.catalogue.occasions() }, 12).filter((m) => !(hasMain && kindOf(m.item) === 'bouquet')).slice(0, 6);
    if (best.length >= 3 || !bag.length) return best;
    // Not enough of a perfect match: something smaller in the same colours.
    const has = new Set([...bag, ...best.map((m) => m.item)].map((p) => p.id)), most = Math.max(600, this.cart.subtotal() * 0.5), tones = bag.map((b) => b.colorFamily);
    const kinds = new Set(bag.map((b) => kindOf(b)));
    const more = this.catalogue.products().filter((p) => !p.soldOut && !kinds.has(kindOf(p)) && !(hasMain && p.lowestPrice > 1000 && kindOf(p) === 'bouquet') && !has.has(p.id) && p.lowestPrice <= most && setFit([...tones, p.colorFamily]) > 0);
    return [...best, ...more.sort((a, b) => b.lowestPrice - a.lowestPrice).map((item) => ({ item, score: 0, why: [] }) as unknown as Match<ProductListItem>)].slice(0, 6);
  });

  /** While lettering is free, the name of the person this is for goes on the ribbon by itself (it can be changed right after). */
  private own(): Personal {
    return this.shop.personalFree() && this.people.name() ? { lettering: this.people.name() } : {};
  }

  add(p: { id: string }, source: HTMLElement | null, place = 'card', words: Personal = this.own()): void {
    if (this.busy()) return;
    this.busy.set(p.id);
    this.catalogue.load();
    this.api.getById(p.id).subscribe({
      next: (d) => {
        this.busy.set(null);
        const { line, name, image, c, lettering } = this.put(d, place, words);
        const photo = resolveAssetUrl(environment.apiUrl, image, 640);
        const show = () => !this.inBag() && this.moment.set({ lines: [line], title: name, photos: photo ? [photo] : [], detail: d, size: c.size, lettering });
        this.moment.set(null);
        this.fly.wrap(source, [photo], show);
      },
      error: () => this.busy.set(null),
    });
  }

  /** Several things that belong together, in one tap: each its own line, at its own price. */
  addAll(ids: readonly string[], title: string, source: HTMLElement | null, place: string, words: Personal = this.own(), sizes: (string | null)[] = []): void {
    if (this.busy() || !ids.length) return;
    this.busy.set(ids[0]);
    this.catalogue.load();
    forkJoin(ids.map((id) => this.api.getById(id))).subscribe({
      next: (list) => {
        this.busy.set(null);
        let left = words;
        const put = list.map((d, i) => {
          const x = this.put(d, place, left, sizes[i]);
          if (x.lettering || x.card) left = {};
          return x;
        });
        const photos = put.map((x) => resolveAssetUrl(environment.apiUrl, x.image, 640));
        this.moment.set(null);
        this.fly.wrap(source, photos, () => this.showSet(title, photos, put.map((x) => x.line), put.find((x) => x.lettering)?.lettering));
      },
      error: () => this.busy.set(null),
    });
  }

  /** One product into the bag, as in its photo. */
  private put(d: ProductDetail, place: string, words: Personal = {}, size: string | null = null) {
    const c = defaultChoice(d, size);
    const type = d.letteringType ?? inferLetteringType(d, this.catalogue.categories());
    const bear = d.categories.includes('Мечиња') && !d.categories.includes('Букети') && !d.categories.includes('Кутии');
    const lettering = type !== 'none' && !bear ? (words.lettering ?? '').trim().slice(0, type === 'balloon' ? this.shop.personal().balloonMaxLetters : this.shop.personal().ribbonMaxLetters) : '';
    const card = d.cardEnabled !== false && !bear ? (words.card ?? '').trim() : '';
    const fee = this.shop.personalFree() ? 0 : (lettering ? this.shop.personal().price : 0) + (card ? this.shop.cardPrice() : 0);
    const name = resolveProductName(this.translation.currentLocale(), d);
    const image = d.images[0]?.url ?? null;
    this.cart.addItem({
      productId: d.id, productName: name, imageUrl: image, unitPrice: c.price + fee, quantity: 1, selectedSize: c.size,
      selectedColors: Object.entries(c.colors).map(([groupName, colorName]) => ({ groupName, colorName })), asPhoto: asPhotoGroups(d, c.colors),
      customText: buildPersonalNote(type, lettering, card, ''), selectedExtras: [], extraCustomTexts: [], customSizeQuantity: null, lettering: lettering || null, letteringType: lettering ? type : null, cardMessage: card || null,
    });
    this.marketing.addToCart({ id: d.id, name: d.name, price: c.price }, place);
    return { line: this.cart.cartItems().at(-1)!.id, name, image, c, lettering, card };
  }

  /** After a ready-made set went in. */
  showSet(title: string, photos: (string | null)[], lines: string[], lettering?: string): void {
    this.catalogue.load();
    if (this.inBag()) return;
    this.moment.set({ lines, title, photos: photos.filter((p): p is string => !!p), detail: null, size: null, lettering });
  }

  /** A bigger (or smaller) size of what was just added, without leaving the page. */
  pickSize(name: string): void {
    const m = this.moment();
    const s = m?.detail?.sizes.find((x) => x.name === name);
    if (!m || !s) return;
    this.cart.updateItem(m.lines[0], { selectedSize: s.name, unitPrice: s.discountedPrice ?? s.price });
    this.moment.set({ ...m, size: s.name });
    this.marketing.track('select_size', { item_id: m.detail!.id, size: s.name, page: 'after_add' });
  }

  /** Other words on the ribbon of what was just added. */
  setWords(text: string): void {
    const m = this.moment(), it = this.cart.cartItems().find((i) => m?.lines.includes(i.id) && i.lettering);
    const t = text.trim().slice(0, this.shop.personal().ribbonMaxLetters);
    if (!m || !it || !t) return;
    this.cart.updateItem(it.id, { lettering: t, customText: buildPersonalNote(it.letteringType ?? 'ribbon', t, it.cardMessage ?? '', it.personalNote ?? '') });
    this.moment.set({ ...m, lettering: t });
  }

  /** On the bag and checkout pages the list itself shows what happened. */
  private inBag(): boolean {
    return /\/(cart|checkout)(\?|$)/.test(this.router.url);
  }

  close(): void {
    this.moment.set(null);
  }
}
