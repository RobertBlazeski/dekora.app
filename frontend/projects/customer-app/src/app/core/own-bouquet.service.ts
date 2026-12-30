import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Injectable, NgZone, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { ProductListItem, arrival, orderBy, resolveProductName, toneFit } from '@dekora/shared';
import { filter, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { roses } from '../pages/bouquets/bouquet-words';
import { CartService } from './cart/cart.service';
import { CartItem } from './cart/cart.model';
import { FlyToCartService } from './cart/fly-to-cart.service';
import { QuickAddService } from './cart/quick-add.service';
import { CatalogueStore } from './catalogue.store';
import { MarketingTagsService } from './marketing-tags.service';
import { formatDen } from './money';
import { PeopleService } from './people.service';
import { PicksService } from './picks.service';
import { ShopSettingsStore } from './shop-settings.store';
import { TranslationService } from '../i18n/translation.service';

/** GET /api/bouquet-builder */
export interface BuilderInfo {
  productId: string | null;
  /** Customers can use it. */
  on: boolean;
  /** The owner is signed in: she may try it while it is off. */
  preview: boolean;
  settings: unknown;
}
export interface CheckedBouquet { code: string; price: number | null; lines: { text: string; price: number }[]; problem: string | null }

/** The builder's teddies: its own short ids and the shop's products. */
const TEDDIES: Record<string, string> = { t30: 'belo-meche-30cm', t40: 'meche-crveno-40cm', h40: 'meche-so-srce-40cm', k40: 'meche-krem-40cm', p40: 'roze-meche-40cm' };
/** The builder's rose colours (by their number) as the shop's colour families, for matching. */
const TONE = ['red', 'pink', 'cream', 'cream', 'gold', 'blue', 'purple', 'purple', 'pink', 'gold', 'pink', 'pink', 'pink', 'gold', 'beige', 'gold', 'cream', 'blue', 'blue', 'blue', 'blue', null, 'brown', null];
/** Who the visitor is buying for, in the words the builder knows. */
const REL: Record<string, string> = { gf: 'Девојка', wife: 'Сопруга', mom: 'Мама', daughter: 'Ќерка', sis: 'Сестра', friend: 'Другарка', him: 'За него' };

type Sostavi = ReturnType<typeof import('../../../../../shared/bouquet/own-bouquet').makeSostavi>;

/**
 * „Составете свој букет“ in the shop: loads the builder only when it is opened, gives it what the
 * shop decides (prices from the server, teddies, fees, delivery, the visitor's person) and puts the
 * finished bouquet in the bag. Each step has its own address; the phone's Back goes a step back.
 */
/** The delivery lines under the finished bouquet, in the three languages (the same promises as checkout). */
const DV = {
  mk: { m: ['јан', 'фев', 'мар', 'апр', 'мај', 'јун', 'јул', 'авг', 'сеп', 'окт', 'ное', 'дек'], arrives: 'Стигнува', cur: 'ден', freeOver: 'бесплатно над', cash: 'Плаќате во готово', cashText: 'Кога ќе го добиете. Прво ве повикуваме да потврдиме.', tetovo: 'Тетово: без трошок за достава', tetovoText: 'Ќе ве повикаме да договориме време и место.' },
  en: { m: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], arrives: 'Arrives', cur: 'den', freeOver: 'free over', cash: 'You pay in cash', cashText: 'When it arrives. We call you first to confirm.', tetovo: 'Tetovo: no delivery fee', tetovoText: 'We’ll call you to arrange a pickup time and place.' },
  sq: { m: ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'kor', 'gus', 'sht', 'tet', 'nën', 'dhj'], arrives: 'Arrin', cur: 'den', freeOver: 'falas mbi', cash: 'Paguani me para në dorë', cashText: 'Kur ta merrni. Së pari ju telefonojmë për ta konfirmuar.', tetovo: 'Tetovë: pa kosto dërgese', tetovoText: 'Do t’ju telefonojmë për të caktuar kohën dhe vendin.' },
};

@Injectable({ providedIn: 'root' })
export class OwnBouquetService {
  private readonly http = inject(HttpClient);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly cart = inject(CartService);
  private readonly fly = inject(FlyToCartService);
  private readonly quick = inject(QuickAddService);
  private readonly catalogue = inject(CatalogueStore);
  private readonly people = inject(PeopleService);
  private readonly picks = inject(PicksService);
  private readonly shop = inject(ShopSettingsStore);
  private readonly tags = inject(MarketingTagsService);
  private readonly locale = inject(TranslationService).currentLocale;
  /** The language the builder was made in: another one makes it again (its words are set when it is made). */
  private madeIn = '';

  readonly info = signal<BuilderInfo | null>(null);
  /** The builder can be opened here: switched on, or the owner trying it. */
  readonly available = computed(() => !!this.info()?.productId && (this.info()!.on || this.info()!.preview));
  readonly productId = computed(() => this.info()?.productId ?? null);

  private module: Promise<Sostavi> | null = null;
  private api: Sostavi | null = null;
  private loading: Promise<BuilderInfo | null> | null = null;
  private lastStep = 0;
  private editing: string | null = null;

  constructor() {
    if (!this.browser) return;
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(() => this.follow());
  }

  /** The settings, once (the server keeps them for a minute). */
  load(): Promise<BuilderInfo | null> {
    if (!this.browser) return Promise.resolve(null);
    return (this.loading ??= firstValueFrom(this.http.get<BuilderInfo>(`${environment.apiUrl}/bouquet-builder`)).then(
      (i) => (this.info.set(i), i),
      () => ((this.loading = null), null),
    ));
  }

  /** Check bouquets in the bag against today's settings. */
  check(codes: string[]): Promise<CheckedBouquet[]> {
    return firstValueFrom(this.http.post<CheckedBouquet[]>(`${environment.apiUrl}/bouquet-builder/check`, { codes }));
  }

  /** From the page or the bag: opens with these choices; the address gets ?own=1 (one Back closes it again). */
  start(o: { n?: number; sh?: string } = {}, from = 'sizes'): void {
    if (!this.browser) return;
    this.pending = { o, from };
    if (this.query()['own']) void this.open();
    else void this.router.navigate([], { queryParams: { own: 1 }, queryParamsHandling: 'merge', state: { sv: 1 } });
  }

  /** „Сменете“ in the bag: the builder with this bouquet, which then replaces the same line. */
  edit(item: CartItem): void {
    if (!item.design) return;
    this.editing = item.id;
    this.start({ b: item.design, at: this.cart.cartItems().findIndex((i) => i.id === item.id) } as never, 'bag');
  }

  private pending: { o: Record<string, unknown>; from: string } | null = null;
  private opening = false;

  /** Opens the builder for the address as it is now (?own=1, ?b=…). */
  private async open(): Promise<void> {
    if (!this.browser || this.opening || this.api?.isOpen) return;
    const q = this.query(), p = this.pending ?? { o: q['b'] ? { b: String(q['b']) } : {}, from: q['b'] ? 'link' : 'address' };
    this.pending = null;
    this.opening = true;
    try {
      const info = await this.load();
      if (!info?.productId || !(info.on || info.preview)) {
        // Switched off: the address loses ?own and ?b quietly, the page stays as it is.
        this.editing = null;
        if (q['own'] || q['b']) void this.router.navigate([], { queryParams: { own: null, step: null, b: null }, queryParamsHandling: 'merge', replaceUrl: true });
        return;
      }
      const s = await this.ready(info);
      this.lastStep = 0;
      if (q['step']) void this.router.navigate([], { queryParams: { step: null }, queryParamsHandling: 'merge', replaceUrl: true });
      this.zone.runOutsideAngular(() => s.open(p.o));
      this.tags.track('bouquet_own_opened', { from: p.from });
    } catch {
      this.editing = null;
    } finally {
      this.opening = false;
    }
  }

  private query(): Record<string, unknown> {
    return this.router.parseUrl(this.router.url).queryParams;
  }

  // ---------------------------------------------------------------- the module
  private ready(info: BuilderInfo): Promise<Sostavi> {
    if (this.module && this.madeIn !== this.locale() && !this.api?.isOpen) this.module = null;
    return (this.module ??= (async () => {
      const [{ makeSostavi }, { OWN_CSS }, drawing, { OWN_TEXTS }] = await Promise.all([
        import('../../../../../shared/bouquet/own-bouquet'),
        import('../pages/bouquets/own/own-bouquet.css'),
        import('../../../../../shared/bouquet/bouquet-drawing'),
        import('../../../../../shared/bouquet/own-texts'),
      ]);
      if (!document.getElementById('sv-css')) {
        const st = document.createElement('style');
        st.id = 'sv-css';
        // The cookie question waits while the builder is open: it would cover its buttons.
        st.textContent = OWN_CSS + 'body:has(#sv) app-consent-banner{display:none!important}';
        document.head.append(st);
      }
      // The letters of gypsophila are Onest 700, the ribbon Lora italic 600: wait, or they come out in another font.
      await Promise.all([drawing.loadDrawing(), document.fonts?.load('700 20px Onest', 'АБ'), document.fonts?.load('italic 600 20px Lora', 'АБ')].map((p) => Promise.resolve(p).catch(() => null)));
      this.catalogue.load();
      this.madeIn = this.locale();
      const s = makeSostavi(this.shopFor(OWN_TEXTS)) as Sostavi;
      s.configure(info.settings);
      this.api = s;
      return s;
    })().catch((e) => {
      this.module = null;
      throw e;
    }));
  }

  /** Everything the builder takes from the shop, and nothing else (see SHOP in the design's head.js). */
  private shopFor(texts: Record<string, [string, string]>): Record<string, unknown> {
    const l = this.locale(), cur = l === 'mk' ? 'ден' : 'den';
    const nb = (n: number) => formatDen(n), fm = (n: number) => `${formatDen(n)} ${cur}`;
    const product = (k: string) => this.catalogue.products().find((p) => p.slug === TEDDIES[k] && !p.soldOut) ?? null;
    const shop = {
      fm, nb, rz: (n: number) => roses(l, n),
      lang: () => l,
      texts,
      teddies: {} as Record<string, [string, number]>,
      teddy: (k: string): [string, number] | null => {
        const p = product(k);
        return p ? [resolveProductName(l, p), p.lowestPrice] : null;
      },
      src: (k: string) => this.picks.img(product(k)?.primaryImageUrl, 320) ?? '',
      person: () => ({ r: REL[this.people.rel() ?? ''] ?? '', n: this.people.name() }),
      fees: () => (this.shop.personalFree() ? { ribbon: 0, card: 0 } : { ribbon: this.shop.personal().price, card: this.shop.cardPrice() }),
      orderBy: (d: Date) => orderBy(d, new Date(), this.shop.deliveryRules()),
      DV: () => this.delivery(l),
      put: (x: OwnItem, at: number) => this.zone.run(() => this.put(x, at)),
      show: () => {},
      bag: () => this.fly.target,
      waiting: (v: boolean) => this.zone.run(() => this.fly.wrapping.set(v)),
      landed: () => this.zone.run(() => this.landed()),
      nav: (n: number) => this.zone.run(() => this.nav(n)),
      closed: (byBack: boolean) => this.zone.run(() => this.closed(byBack)),
      shared: () => this.zone.run(() => this.tags.track('bouquet_own_shared', { roses: (this.api?.F as OwnDesign | undefined)?.n ?? 0 })),
    };
    // The teddies with the shop's real names and prices; one that is sold out or missing isn't offered,
    // and neither is one whose colour doesn't suit the first roses (the same rule as the bag: no red teddy by violet roses).
    Object.defineProperty(shop, 'teddies', {
      get: () => {
        const f = this.api?.F as OwnDesign | undefined, t: Record<string, [string, number]> = {}, tone = TONE[f?.c?.[0] ?? -1] ?? null;
        for (const k of Object.keys(TEDDIES)) {
          const p = product(k);
          // the teddy already chosen stays, even after the roses changed colour
          if (p && (toneFit(tone, p.colorFamily) > 0 || (f as { be?: string } | undefined)?.be === k)) t[k] = [resolveProductName(l, p), p.lowestPrice];
        }
        return t;
      },
    });
    return shop;
  }

  /** The shop's own delivery lines, in the builder's style. */
  private delivery(l: string): string {
    const x = DV[l === 'en' || l === 'sq' ? l : 'mk'], m = x.m, d = (x: Date) => `${x.getDate()} ${m[x.getMonth()]}`;
    const a = arrival(new Date(), this.shop.deliveryRules()), fee = this.shop.deliveryFee(), over = this.shop.freeDeliveryOver();
    const when = +a.from === +a.to ? d(a.from) : a.from.getMonth() === a.to.getMonth() ? `${a.from.getDate()}–${d(a.to)}` : `${d(a.from)} – ${d(a.to)}`;
    return `<ul class="dv"><li><span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.500" width="16" height="15" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/></svg></span><div><b>${x.arrives} ${when}</b><p>ELS Kargo · ${formatDen(fee)} ${x.cur}${over ? `, ${x.freeOver} ${formatDen(over)} ${x.cur}` : ''}</p></div></li><li><span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.500" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.500"/></svg></span><div><b>${x.cash}</b><p>${x.cashText}</p></div></li><li><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.500-5.500-6.500-11a6.500 6.500 0 0 1 13 0c0 5.500-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/></svg></span><div><b>${x.tetovo}</b><p>${x.tetovoText}</p></div></li></ul>`;
  }

  // ---------------------------------------------------------------- into the bag
  private lastPut: { ids: string[]; title: string; photos: string[] } | null = null;

  private put(x: OwnItem, at: number): void {
    const s = this.api!, f = s.F as OwnDesign, id = this.productId();
    if (!id) return;
    const bear = x.be ? this.catalogue.products().find((p) => p.slug === TEDDIES[x.be!] && !p.soldOut) ?? null : null;
    const lines = x.d.split(' · ').filter(Boolean);
    const line: Omit<CartItem, 'id'> = {
      productId: id, productName: x.n, imageUrl: x.im, unitPrice: x.p - (bear ? bear.lowestPrice : 0), quantity: 1,
      selectedSize: null, selectedColors: [], customText: null, selectedExtras: [], extraCustomTexts: [], customSizeQuantity: null,
      lettering: f.tx?.t?.trim() || null, letteringType: 'ribbon', cardMessage: f.ms?.trim() || null,
      design: x.f, designLines: lines, designTone: TONE[f.c[0]] ?? null,
    };
    const ids: string[] = [];
    const old = this.editing ? this.cart.cartItems().find((i) => i.id === this.editing) : at >= 0 ? this.cart.cartItems()[at] : undefined;
    if (old?.design) {
      this.cart.updateItem(old.id, { ...line, quantity: old.quantity });
      ids.push(old.id);
    } else {
      this.cart.addItem(line);
      ids.push(this.cart.cartItems().at(-1)!.id);
    }
    this.editing = null;
    // A teddy is its own line at its own price, as on the teddy page.
    if (bear && !this.cart.cartItems().some((i) => i.productId === bear.id && !i.design)) {
      this.cart.addItem(teddyLine(bear));
      ids.push(this.cart.cartItems().at(-1)!.id);
    }
    const n = (s.F as OwnDesign).n;
    this.tags.track('bouquet_own_added', { roses: n, shape: f.sh, extras: [f.gy, f.tx, f.lt, f.bo != null, f.cr, f.fl].filter(Boolean).length, price: line.unitPrice });
    this.tags.addToCart({ id, name: x.n, price: line.unitPrice }, 'own');
    if (bear) this.tags.addToCart({ id: bear.id, name: bear.name, price: bear.lowestPrice }, 'own');
    this.lastPut = { ids, title: x.n, photos: [x.im, ...(bear ? [this.picks.img(bear.primaryImageUrl, 320) ?? ''] : [])].filter(Boolean) };
  }

  /** It has landed: the shop's own bag moment. The words on this ribbon belong to the drawing, so no lettering here. */
  private landed(): void {
    const p = this.lastPut;
    this.lastPut = null;
    if (p) this.quick.showSet(p.title, p.photos, p.ids);
  }

  // ---------------------------------------------------------------- its own address for every step
  /** How many entries of the builder lie behind this one: each one carries its own number (history.state.sv). */
  private depth(): number {
    const v = (history.state as { sv?: unknown } | null)?.sv;
    return typeof v === 'number' && v > 0 ? v : 0;
  }

  private nav(n: number): void {
    const now = +(this.query()['step'] ?? 0);
    if (n !== this.lastStep) this.tags.track('bouquet_own_step', { step: n });
    this.lastStep = n;
    // The first screen is ?own=1 itself; every later step is its own entry, so Back goes one step back.
    if (now === n || (!n && !now)) return;
    void this.router.navigate([], { queryParams: { step: n || null }, queryParamsHandling: 'merge', state: { sv: this.depth() + 1 } });
  }

  private closed(byBack: boolean): void {
    this.editing = null;
    if (byBack) return;
    // Back to exactly where the builder was opened, its steps out of the way.
    const k = this.depth();
    if (k > 0) history.go(-k);
    else this.strip();
  }

  private strip(): void {
    void this.router.navigate([], { queryParams: { own: null, step: null, b: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** The address changed (a link, Back, Forward): the builder follows it. */
  private follow(): void {
    const s = this.api, q = this.query();
    if (!s?.isOpen) {
      if (!q['own'] && !q['b']) return;
      // Back or Forward onto a step of a builder already closed: the page, not the builder again.
      if (this.router.lastSuccessfulNavigation()?.trigger === 'popstate' && this.api) return this.strip();
      void this.open();
      return;
    }
    if (!q['own'] && !q['b']) return this.zone.runOutsideAngular(() => s.back(null));
    const n = Math.min(5, Math.max(0, parseInt(String([q['step']].flat()[0] ?? 0), 10) || 0));
    if (n !== this.lastStep) {
      this.lastStep = n;
      this.zone.runOutsideAngular(() => s.back(n));
      // Back first closed an open colour panel and stayed on this step: the address says so again.
      if (s.isOpen && s.step !== n) {
        this.lastStep = n;
        this.nav(s.step);
      }
    }
  }

  /** For the admin and the order pages: a bouquet drawn from its code. */
  async picture(cv: HTMLCanvasElement, code: string, front = 1): Promise<boolean> {
    const info = await this.load();
    if (!info) return false;
    const s = await this.ready(info);
    return this.zone.runOutsideAngular(() => s.picture(cv, code, front));
  }
}

interface OwnItem { n: string; d: string; p: number; be: string | null; im: string; f: string }
interface OwnDesign { n: number; sh: string; c: number[]; tx: { t: string } | null; lt: unknown; bo: number | null; gy: boolean; cr: boolean; fl: number; ms: string }

function teddyLine(p: ProductListItem): Omit<CartItem, 'id'> {
  return {
    productId: p.id, productName: p.name, imageUrl: p.primaryImageUrl ?? null, unitPrice: p.lowestPrice, quantity: 1,
    selectedSize: null, selectedColors: [], customText: null, selectedExtras: [], extraCustomTexts: [], customSizeQuantity: null,
  };
}
