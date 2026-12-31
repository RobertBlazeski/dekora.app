import { OwnBouquetService } from '../../core/own-bouquet.service';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, NgZone, PLATFORM_ID, ViewEncapsulation, afterRenderEffect, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Category, ListSize, ProductListItem, fitsIn, recommend, resolveAssetUrl, resolveProductName, setFit, sizesOf, teddyCm } from '@dekora/shared';
import { BottomSheet, EmText, ProductCard } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { formatDen } from '../../core/money';
import { PeopleService, Rel } from '../../core/people.service';
import { SeoService } from '../../core/seo.service';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { REL_TEXT, WhoService } from '../../shell/who.service';
import { texts } from '../../core/texts';
import { ribbonTone } from '../../ui/ribbon';
import { NAMES } from '../teddies/teddies.data';
import { drawScene, drawingReady, loadDrawing, widthOf } from '../../../../../../shared/bouquet/bouquet-drawing';
import { BouquetShape, FOR, LOOKS, PAIRS, SAY, SIZE_ROSES, SizeKey, sizeKey, teddyWidth } from './bouquets.data';
import { roses, orList, says } from './bouquet-words';
import { OwnEntry } from '../../ui/own-entry';

export const BOUQUETS = 'Букети';
const ZS: SizeKey[] = ['S', 'M', 'L', 'X'];
/** The shop's price sheet, dearest first; the same keys as in the shop (`?price=`). */
const BANDS = [
  { key: '2500+', min: 2500.01, max: Infinity },
  { key: '1000-2500', min: 1000, max: 2500 },
  { key: 'u1000', min: 0, max: 999.99 },
];
type Sort = 'rec' | 'desc' | 'asc';

/** One way a bouquet can be bought: a size, or its one price. */
export interface Opt { size: ListSize | null; price: number; z: SizeKey | null; roses: number | null }
interface Card { p: ProductListItem; name: string; photo: string | null; srcset: string | null; y: number; fit: Opt[]; shown: Opt; sub: string | null; price: string; old: string | null; tag: string | null; query: Record<string, string> | null; many: boolean }
interface Pair { key: string; b: ProductListItem; opt: Opt; t: ProductListItem; total: number; name: string; detail: string; photo: string | null; bear: string | null; w: number; say: string | null; tone: string; light: boolean; query: Record<string, string> }

/** The satin of a ribbon: dark, middle and light. */
export const SATIN: Record<string, [string, string, string]> = {
  red: ['#8f0f22', '#b81730', '#d8485a'], wine: ['#4f0716', '#74102a', '#a03a50'], pink: ['#d98fa2', '#edb0be', '#fbd9e0'], mauve: ['#84475e', '#a5627a', '#c791a4'],
  cream: ['#d3bf9f', '#e8d7ba', '#f8eedb'], white: ['#d9d0c6', '#efe8df', '#fffdf9'], hot: ['#a92e68', '#d04a86', '#ea86b1'], blue: ['#3f6fa8', '#6a9bd6', '#a9c9ef'],
  gold: ['#9c7a3c', '#c9a36a', '#ead2a4'], violet: ['#5b3f86', '#8466b3', '#b9a6d8'], beige: ['#b89f80', '#d4bfa3', '#ecdcc6'], brown: ['#5e3a24', '#8a5a3c', '#b88a68'],
};
export const satin = (c: string): string => { const [a, b, l] = SATIN[c] ?? SATIN['wine']; return `--a:${a};--b:${b};--l:${l}`; };
export const isLight = (c: string): boolean => /pink|cream|white|gold|beige/.test(c);

/** A bouquet in the shop: in the category, or a bouquet by what it is. */
export const isBouquet = (p: ProductListItem): boolean => p.categories.includes(BOUQUETS);
/** Already has a soft toy in it: no teddy is offered with it. */
export const hasToy = (p: ProductListItem): boolean => !!LOOKS[p.slug ?? '']?.toy || p.categories.includes('Мечиња');
/** Its shape: the owner's word, or a heart when the name says so. */
export const shapeOf = (p: { slug?: string | null; name: string }): BouquetShape =>
  LOOKS[p.slug ?? '']?.shape ?? (/букет срце|облик на срце/i.test(p.name) ? 'heart' : 'round');

/** Every way a bouquet comes, with its size group (S up to 15 roses, M 25, L 50, X above; only 7 roses or more count). */
export function optsOf(p: ProductListItem): Opt[] {
  const own = LOOKS[p.slug ?? '']?.size ?? null, l = sizesOf(p);
  const z = (r: number | null | undefined) => (r && r >= 7 ? sizeKey(r) : own);
  return l.length ? l.map((s) => ({ size: s, price: s.price, roses: s.roseCount ?? null, z: z(s.roseCount) })) : [{ size: null, price: p.lowestPrice, roses: null, z: own }];
}

let memory: { list: ProductListItem[]; cats: Category[] } | null = null;
/** Where the visitor was on the page (address + scroll), so Back from a bouquet lands there again. */
let place: { url: string; y: number } | null = null;

/**
 * Букети: who it is for (a name on the ribbon, a chip), three filters in the address, the bouquets
 * two in a row, „Колку голем?“ with four women of 170 cm, and bouquets paired with a teddy.
 */
@Component({
  selector: 'app-bouquets',
  imports: [RouterLink, NgTemplateOutlet, TranslatePipe, ProductCard, BottomSheet, EmText, OwnEntry],
  templateUrl: './bouquets.html',
  styleUrl: './bouquets.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Bouquets {
  private readonly api = inject(ProductsApi);
  private readonly http = inject(HttpClient);
  private readonly tr = inject(TranslationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly zone = inject(NgZone);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly marketing = inject(MarketingTagsService);
  protected readonly people = inject(PeopleService);
  protected readonly who = inject(WhoService);
  protected readonly quick = inject(QuickAddService);
  protected readonly wishlist = inject(WishlistService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly rm = this.browser && matchMedia('(prefers-reduced-motion: reduce)').matches;
  protected readonly locale = this.tr.currentLocale;
  protected readonly zs = ZS;
  protected readonly rels: Rel[] = ['gf', 'wife', 'mom', 'daughter', 'sis', 'friend', 'kid', 'him'];
  protected readonly rt = texts(REL_TEXT);
  protected readonly bands = BANDS;
  protected readonly dm = INSTAGRAM_DM_URL;

  private readonly list = signal<ProductListItem[]>(memory?.list ?? []);
  private readonly cats = signal<Category[]>(memory?.cats ?? []);
  protected readonly loaded = signal(!!memory);
  protected readonly season = signal<{ category: string; daysLeft: number } | null>(null);
  protected readonly sheet = signal<'o' | 'z' | 'p' | null>(null);
  /** The occasion coming up, when there are bouquets for it. */
  protected readonly soon = computed(() => { const s = this.season(); return s && this.occasions().some((o) => o.c.name === s.category) ? s : null; });
  /** The made-to-order bouquet (part C) is there: „Составете свој“ shows. */
  private readonly own = inject(OwnBouquetService);
  protected readonly ownReady = this.own.available;
  private readonly q = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  // ---- the address ----
  protected readonly z = computed<SizeKey | null>(() => { const s = this.q().get('size') as SizeKey; return ZS.includes(s) ? s : null; });
  protected readonly band = computed(() => { const k = this.q().get('price') ?? ''; return this.bands.find((b) => b.key === k) ?? null; });
  protected readonly occ = computed(() => { const c = this.q().get('category') ?? ''; return c && c !== BOUQUETS ? c : null; });
  protected readonly sort = computed<Sort>(() => { const s = this.q().get('sort'); return s === 'desc' || s === 'asc' ? s : 'rec'; });
  protected readonly on = computed(() => !!(this.z() || this.band() || this.occ()));

  // ---- the bouquets ----
  protected readonly all = computed(() => this.list().filter(isBouquet));
  private readonly teddies = computed(() => this.list().filter((p) => p.kind === 'bear' && !p.soldOut));
  protected readonly occasions = computed(() =>
    this.cats().filter((c) => !c.isProductType && c.name !== BOUQUETS).map((c) => ({ c, n: this.all().filter((p) => p.categories.includes(c.name)).length })).filter((x) => x.n > 0),
  );
  private readonly fitOf = (p: ProductListItem): Opt[] => {
    const b = this.band(), z = this.z();
    if (this.occ() && !p.categories.includes(this.occ()!)) return [];
    return optsOf(p).filter((o) => (!z || o.z === z) && (!b || (o.price >= b.min && o.price <= b.max)));
  };
  /** The shop's own order: the owner's pins, then the approved order, then the rest; sold out last. */
  private readonly base = computed(() => {
    const all = this.all(), cat = this.cats().find((c) => c.name === BOUQUETS), order = Object.keys(LOOKS);
    const rest = recommend(all, { pins: cat?.pinnedProductIds ?? [], occasions: this.cats().filter((c) => !c.isProductType).map((c) => c.name), season: this.season()?.category });
    const pins = new Set(cat?.pinnedProductIds ?? []), at = (p: ProductListItem) => (pins.has(p.id) ? -1 : order.includes(p.slug ?? '') ? order.indexOf(p.slug ?? '') : 100 + rest.indexOf(p));
    return [...all].sort((a, b) => +a.soldOut - +b.soldOut || at(a) - at(b));
  });
  protected readonly cards = computed<Card[]>(() => {
    const rel = this.people.rel(), first = rel && FOR[rel] ? FOR[rel].first : [], s = this.sort();
    const at = (p: ProductListItem) => (first.includes(p.slug ?? '') ? first.indexOf(p.slug ?? '') : 50);
    const L = this.base().map((p) => ({ p, fit: this.fitOf(p) })).filter((x) => x.fit.length);
    const low = (x: { fit: Opt[] }) => x.fit[0].price;
    const ord = s === 'desc' ? [...L].sort((a, b) => +a.p.soldOut - +b.p.soldOut || low(b) - low(a)) : s === 'asc' ? [...L].sort((a, b) => +a.p.soldOut - +b.p.soldOut || low(a) - low(b)) : [...L].sort((a, b) => +a.p.soldOut - +b.p.soldOut || at(a.p) - at(b.p));
    return ord.map(({ p, fit }) => this.card(p, fit));
  });
  /** The first one is large only when that leaves no hole in the last row. */
  protected readonly big = computed(() => this.cards().length % 2 === 1);
  /** After which card the pairs and the size helper go. */
  /** Four bouquets first (a big one counts as one), then „Составете свој букет“ and who it is for. */
  protected readonly midAt = computed(() => (this.big() ? 4 : 3));
  protected readonly pairsAt = computed(() => (this.on() ? Math.min(this.midAt() + 4, this.cards().length - 1) : this.midAt() + 8));
  protected readonly sizerAt = computed(() => (this.on() ? -1 : this.midAt() + 4));

  // ---- „Колку голем?“ ----
  protected readonly sizeFrom = computed(() =>
    Object.fromEntries(ZS.map((k) => [k, Math.min(...this.all().filter((p) => !p.soldOut).flatMap((p) => optsOf(p).filter((o) => o.z === k).map((o) => o.price)), Infinity)])) as Record<SizeKey, number>,
  );
  protected readonly sizeRoses = SIZE_ROSES;

  // ---- Букет и мече ----
  protected readonly pairs = computed<Pair[]>(() => {
    const all = this.all().filter((p) => !p.soldOut), ted = this.teddies(), l = this.locale();
    const out: Pair[] = [], seen = new Set<string>();
    const make = (b: ProductListItem, opt: Opt | undefined, t: ProductListItem | undefined) => {
      if (!opt || !t) return;
      const key = `${b.slug}|${opt.size?.name ?? ''}|${t.slug}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(this.pair(b, opt, t, key, l));
    };
    for (const [slug, r, bear] of PAIRS) {
      const b = all.find((p) => p.slug === slug), o = b ? optsOf(b) : [];
      make(b!, r === null ? (o.length === 1 ? o[0] : undefined) : o.find((x) => x.roses === r), ted.find((t) => t.slug === bear));
    }
    // A bouquet that is not in the list gets one by itself: the 40 cm teddy whose colour suits it best.
    const forty = ted.filter((t) => teddyCm(t) === 40);
    for (const b of all) {
      if (hasToy(b) || PAIRS.some((x) => x[0] === b.slug)) continue;
      const o = optsOf(b), opt = o[o.length >= 3 ? Math.floor((o.length - 1) / 2) : 0];
      const t = [...forty].sort((x, y) => setFit([b.colorFamily, y.colorFamily]) - setFit([b.colorFamily, x.colorFamily]))[0];
      make(b, opt, t);
    }
    return out;
  });
  protected readonly shownPairs = computed(() => {
    const b = this.band(), z = this.z(), inB = (p: Pair) => !b || (p.total >= b.min && p.total <= b.max);
    let L: Pair[] = [];
    for (const f of [(p: Pair) => inB(p) && (!z || p.opt.z === z), inB]) {
      if (L.length > 2) break;
      L = [...L, ...this.pairs().filter((p) => f(p) && !L.includes(p))];
    }
    return L.slice(0, 10);
  });
  protected readonly pairAt = signal(0);

  // ---- who it is for ----
  protected readonly typing = signal<string | null>(null);
  protected readonly name = computed(() => this.people.name());
  protected readonly ribbonText = computed(() => {
    const t = this.typing();
    if (t !== null) return t;
    const n = this.name();
    return n ? this.t('forName', { name: n }).replace(/\*/g, '') : '';
  });
  protected readonly ribbonSize = computed(() => { const n = this.ribbonText().length; return n > 16 ? Math.max(15, Math.round((22 * 16) / n)) : 22; });
  protected readonly heading = computed(() => {
    if (this.on()) return this.many(this.cards().length);
    const n = this.name(), r = this.people.rel();
    if (n) return this.t('forName', { name: n.replace(/\*/g, '') });
    if (r && r !== 'other') return this.t('for.' + r);
    return this.tr.translate('ui.shop.ourPick');
  });
  /** The words for the ribbon on the large photo and on the pairs. */
  protected readonly firstSay = computed(() => {
    const r = this.people.rel(), n = this.name(), w = says(this.locale(), r && FOR[r] ? FOR[r].says : ['Те сакам']);
    return n && (w[0] + ', ' + n).length < 29 ? `${w[0]}, ${n}` : w[0];
  });

  constructor() {
    const seo = inject(SeoService);
    effect(() => {
      this.locale();
      const filtered = !!(this.z() || this.band() || this.sort() !== 'rec');
      seo.set({ title: this.t('seoTitle'), fullTitle: true, description: this.t('seoDesc'), path: 'bouquets', share: 'bouquets', noindex: filtered });
    });
    if (!memory) {
      this.api.getAll().subscribe({ next: (p) => { this.list.set(p); this.loaded.set(true); this.keep(); }, error: () => this.loaded.set(true) });
      inject(CategoriesApi).getAll().subscribe({ next: (c) => { this.cats.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)); this.keep(); }, error: () => {} });
    } else if (this.browser) {
      // Back from a bouquet: the same list at once, then quietly the fresh one.
      this.api.getAll().subscribe({ next: (p) => { this.list.set(p); this.keep(); }, error: () => {} });
    }
    this.http.get<{ category: string; daysLeft: number }[]>(`${environment.apiUrl}/season`).subscribe({ next: (s) => this.season.set(s[0] ?? null), error: () => {} });
    // „Составете свој“ shows once the owner has switched it on (or she is signed in, to try it).
    if (this.browser) void this.own.load();

    // Drawings and ribbons, after every change of what is shown.
    afterRenderEffect(() => {
      this.cards();
      this.sheet();
      this.shownPairs();
      this.typing();
      untracked(() => this.paint());
    });
    if (this.browser) {
      let rt: ReturnType<typeof setTimeout> | undefined;
      const resize = () => { clearTimeout(rt); rt = setTimeout(() => this.paint(true), 120); };
      this.zone.runOutsideAngular(() => addEventListener('resize', resize));
      this.doc.fonts?.ready.then(() => this.fitRibbons());
      inject(DestroyRef).onDestroy(() => { removeEventListener('resize', resize); this.io?.disconnect(); this.bloomIo?.disconnect(); cancelAnimationFrame(this.raf); });
      this.holdPlace();
    }
  }
  /** Back from a bouquet: the same spot on the page, held until the router has finished its own scrolling. */
  private holdPlace(): void {
    const nav = this.router.getCurrentNavigation();
    const url = nav?.finalUrl ? this.router.serializeUrl(nav.finalUrl) : this.router.url;
    if (nav?.trigger === 'popstate' && memory && place && place.url === url && place.y > 0) {
      const y = place.y;
      let tries = 0, touched = false;
      const stop = () => (touched = true);
      addEventListener('touchstart', stop, { once: true, passive: true });
      addEventListener('wheel', stop, { once: true, passive: true });
      const hold = () => {
        if (touched) return;
        if (Math.abs(scrollY - y) > 2) scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        if (++tries < 16) setTimeout(hold, 50);
      };
      setTimeout(hold, 0);
    }
    // Kept while scrolling: by the time the page is left the router already shows the next address.
    let at = { url, y: 0 };
    const onScroll = () => (at = { url: location.pathname + location.search, y: scrollY });
    addEventListener('scroll', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => { removeEventListener('scroll', onScroll); place = at; });
  }
  private keep(): void {
    if (this.list().length && this.cats().length) memory = { list: this.list(), cats: this.cats() };
  }

  // ---- cards ----
  private card(p: ProductListItem, fit: Opt[]): Card {
    const l = this.locale(), z = this.z(), b = this.band();
    const shown = z ? fit[fit.length - 1] : fit[0], many = !z && fit.length > 1;
    const all = fit.map((o) => o.roses).filter((r): r is number => !!r && r >= 7);
    const sub = (b || z) && all.length > 1 ? orList(l, all) : z && shown.roses ? this.t('rosesCm', { roses: roses(l, shown.roses), cm: widthOf(shown.roses, shapeOf(p)) }) : null;
    const old = shown.price === p.lowestPrice && p.isDiscounted && p.basePrice > p.lowestPrice ? this.price(p.basePrice) : null;
    const tag = p.isDiscounted && p.discountPercent && shown.price === p.lowestPrice ? `−${p.discountPercent}%` : p.isFeatured ? this.tr.translate('ui.common.bestseller') : null;
    return {
      p, fit, shown, sub, old, tag, many,
      name: resolveProductName(l, p),
      photo: this.img(p.primaryImageUrl, 640),
      srcset: this.srcset(p.primaryImageUrl),
      y: LOOKS[p.slug ?? '']?.y ?? 40,
      price: this.tr.translate(many ? 'ui.common.fromPrice' : 'ui.common.price', { price: formatDen(shown.price) }),
      query: shown.size && (z || b) ? { size: shown.size.name } : null,
    };
  }
  protected link(p: { slug?: string | null; id: string }): (string | number)[] {
    return ['/', this.locale(), 'product', p.slug || p.id];
  }
  protected add(c: Card, el: HTMLElement): void {
    // One size: straight into the bag. Several: the bouquet opens, in the size that fits.
    if (optsOf(c.p).length === 1) this.quick.add(c.p, el, 'bouquets');
    else this.router.navigate(this.link(c.p), { queryParams: c.query ?? {} });
  }

  // ---- pairs ----
  private pair(b: ProductListItem, opt: Opt, t: ProductListItem, key: string, l: string): Pair {
    const ribbon = b.letteringType === 'ribbon', base = SAY[b.slug ?? ''], n = this.name();
    const word = base ? says(l, [base])[0] : null;
    const say = ribbon && word ? (n ? ((word + ', ' + n).length < 16 ? `${word}, ${n}` : n) : word) : null;
    const tone = LOOKS[b.slug ?? '']?.ribbon ?? ribbonTone(b.colorFamily);
    const nm = NAMES[t.slug ?? ''], cm = teddyCm(t) ?? 40;
    const bear = nm ? this.t('teddyOf', { c: (nm[l as 'mk' | 'en' | 'sq'] ?? nm.mk).replace(/^./, (c) => c.toLowerCase()), size: this.cm(cm) }) : resolveProductName(l, t);
    return {
      key, b, opt, t, say, tone, light: isLight(tone),
      total: opt.price + t.lowestPrice,
      name: this.t('pairName', { name: resolveProductName(l, b) }),
      detail: opt.roses && opt.roses >= 7 ? `${roses(l, opt.roses)}, ${bear.replace(/^./, (c) => c.toLowerCase())}` : bear,
      photo: this.img(b.primaryImageUrl, 640),
      bear: this.img(t.primaryImageUrl, 320),
      w: teddyWidth(cm),
      query: { ...(opt.size ? { size: opt.size.name } : {}), with: t.id },
    };
  }
  /** Crawlers see the bouquet's own address; the teddy that goes with it is added on the tap (fewer copies for Google). */
  protected openPair(p: Pair, e: MouseEvent): void {
    if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      void this.router.navigate(this.link(p.b), { queryParams: p.query });
    }
    this.marketing.track('bouquet_pair_opened', { item_id: p.b.id, teddy_id: p.t.id, value: p.total });
  }
  protected onPairs(e: Event): void {
    const sl = e.target as HTMLElement, w = (sl.children[0] as HTMLElement | undefined)?.offsetWidth ?? 1;
    const end = sl.scrollLeft + sl.clientWidth > sl.scrollWidth - 8;
    const i = end ? sl.children.length - 1 : Math.round(sl.scrollLeft / (w + 14));
    if (i !== this.pairAt()) this.pairAt.set(i);
  }
  protected goPairs(d: number, sl: HTMLElement): void {
    const w = (sl.children[0] as HTMLElement | undefined)?.offsetWidth ?? 280;
    sl.scrollBy({ left: d * (w + 14), behavior: this.rm ? 'auto' : 'smooth' });
  }

  // ---- filters ----
  protected go(params: Record<string, string | null>, kind?: string): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: false });
    if (kind) for (const v of Object.values(params)) this.marketing.track('bouquet_filter', { kind, value: v ?? 'off' });
    // Back to the top of the list, so what changed is in view.
    if (this.browser) setTimeout(() => {
      const bar = this.host.nativeElement.querySelector<HTMLElement>('.bq-fb');
      if (bar && scrollY > bar.offsetTop) scrollTo({ top: bar.offsetTop - 60, behavior: 'auto' });
    });
  }
  protected pickZ(k: SizeKey): void {
    this.sheet.set(null);
    this.go({ size: this.z() === k ? null : k }, 'size');
  }
  protected pickOcc(name: string | null): void {
    this.sheet.set(null);
    this.go({ category: this.occ() === name ? null : name }, 'occasion');
  }
  protected pickBand(k: string | null): void {
    this.go({ price: this.band()?.key === k ? null : k }, 'price');
  }
  protected pickSort(s: Sort): void {
    this.go({ sort: s === 'rec' ? null : s }, 'sort');
  }
  protected occName(name: string): string {
    const c = this.cats().find((x) => x.name === name);
    return c ? resolveProductName(this.locale(), c) : name;
  }
  protected zName(k: SizeKey): string {
    return this.t('z.' + k);
  }
  protected bandName(k: string): string {
    return this.tr.translate('ui.shop.band.' + k);
  }

  // ---- who ----
  protected chip(r: Rel): void {
    const now = this.people.rel() === r ? null : r, cur = this.people.current();
    if (cur) this.people.patch(cur.id, { rel: now });
    this.people.early.set(now);
    this.marketing.track('bouquet_filter', { kind: 'who', value: now ?? 'off' });
  }
  private mine: string | null = null;
  private nt: ReturnType<typeof setTimeout> | undefined;
  protected focusName(e: Event): void {
    this.typing.set(this.name());
    queueMicrotask(() => (e.target as HTMLInputElement).select?.());
  }
  protected typeName(v: string): void {
    this.typing.set(v);
    clearTimeout(this.nt);
    this.nt = setTimeout(() => this.saveName(v), 450);
  }
  protected blurName(): void {
    clearTimeout(this.nt);
    if (this.typing() !== null) this.saveName(this.typing()!);
    this.typing.set(null);
  }
  private saveName(v: string): void {
    const n = v.trim();
    if (!n) { this.people.choose(null); this.mine = null; return; }
    // While typing, the one person is renamed, not a new one for every letter.
    const cur = this.people.current();
    if (this.mine && cur?.id === this.mine && !this.people.all().some((p) => p.id !== cur.id && p.name.toLowerCase() === n.toLowerCase())) this.people.patch(cur.id, { name: n });
    else { this.people.nameIt(n); this.mine = this.people.current()?.id ?? null; }
  }

  // ---- the drawings, outside Angular ----
  private io?: IntersectionObserver;
  private bloomIo?: IntersectionObserver;
  private bloomed: 'idle' | 'wait' | 'run' | 'done' = 'idle';
  private raf = 0;
  private paint(force = false): void {
    if (!this.browser) return;
    const root = this.host.nativeElement, cs = [...root.ownerDocument.querySelectorAll<HTMLCanvasElement>('canvas[data-r]')];
    this.fitRibbons();
    if (!cs.length) return;
    // A sheet slides in: draw again once it stands.
    if (this.sheet() && !force) setTimeout(() => this.paint(true), 380);
    const draw = () => this.zone.runOutsideAngular(() => {
      if (this.bloomed === 'idle' && !this.rm && root.querySelector('.bq-zm')) this.bloom(root);
      else if (this.bloomed === 'wait') { this.row(0); this.watchBloom(root); }
      else if (this.bloomed === 'run') return;
      else this.row(1);
    });
    if (drawingReady()) return draw();
    // Load the pictures only when the first drawing comes near the screen.
    this.io?.disconnect();
    this.io = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      this.io?.disconnect();
      loadDrawing().then((ok: boolean) => ok && draw());
    }, { rootMargin: '600px 0px' });
    cs.forEach((c) => this.io!.observe(c));
  }
  /** Draws every woman; `k` (how far the bloom is) only for the ones in the list, not in the sheet. */
  private row(k: number): void {
    this.host.nativeElement.ownerDocument.querySelectorAll<HTMLCanvasElement>('canvas[data-r]').forEach((c, i) => {
      const live = this.bloomed === 'done' || this.bloomed === 'idle' || !c.closest('.bq-zm') ? 1 : k;
      drawScene(c, +c.dataset['r']!, 'round', 'red', { top: 2, foot: 4, her: '#d2a49e', k: Math.max(0, Math.min(1, live * 1.9 - (i % 4) * 0.3)) });
    });
  }
  /** The four bouquets bloom once, the first time they come into view. */
  private bloom(root: HTMLElement): void {
    this.bloomed = 'wait';
    this.row(0);
    this.watchBloom(root);
  }
  private watchBloom(root: HTMLElement): void {
    this.bloomIo?.disconnect();
    const z = root.querySelector('.bq-zm');
    if (!z) return;
    this.bloomIo = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      this.bloomIo?.disconnect();
      this.bloomed = 'run';
      const t0 = performance.now(), f = (t: number) => {
        const k = Math.min(1, (t - t0) / 1100);
        this.row(k);
        if (k < 1) this.raf = requestAnimationFrame(f);
        else this.bloomed = 'done';
      };
      this.raf = requestAnimationFrame(f);
    }, { threshold: 0.5 });
    this.bloomIo.observe(z);
  }
  /** The words on a pair always end before the teddy, whatever the text, the name or the teddy's size. */
  private fitRibbons(): void {
    if (!this.browser) return;
    const g = (this.fg ||= this.doc.createElement('canvas').getContext('2d'));
    if (!g) return;
    g.font = 'italic 500 16.5px Lora';
    for (const e of this.host.nativeElement.querySelectorAll<HTMLElement>('.bq-cs .bq-rm')) {
      const b = e.parentElement?.querySelector<HTMLElement>('.bq-be');
      if (!b) continue;
      const room = b.offsetLeft - b.offsetHeight * 0.027 - e.offsetLeft - 15 - 7;
      e.style.fontSize = Math.min(16.5, (16.5 * room) / (g.measureText(e.textContent ?? '').width || 1)) + 'px';
    }
  }
  private fg: CanvasRenderingContext2D | null = null;

  // ---- words ----
  protected t(key: string, p?: Record<string, string | number>): string {
    return this.tr.translate('bouquets.' + key, p);
  }
  protected many(n: number): string {
    // Macedonian: „1 букет, 21 букет“ but „11 букети“; English and Albanian: only 1 is singular.
    const one = this.locale() === 'mk' ? n % 10 === 1 && n % 100 !== 11 : n === 1;
    return this.t(one ? 'one' : 'many', { n });
  }
  protected price(n: number): string {
    return this.tr.translate('ui.common.price', { price: formatDen(n) });
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected cm(cm: number): string {
    return cm >= 100 ? `${String(cm / 100).replace('.', ',')} ${this.locale() === 'mk' ? 'м' : 'm'}` : `${cm} ${this.locale() === 'mk' ? 'см' : 'cm'}`;
  }
  protected zAria(k: SizeKey): string {
    return this.t('zAria', { name: this.zName(k), cm: widthOf(SIZE_ROSES[k], 'round') });
  }
  protected satin = satin;
  private tone(p: ProductListItem): string {
    return LOOKS[p.slug ?? '']?.ribbon ?? ribbonTone(p.colorFamily);
  }
  protected ribbonStyle(p: ProductListItem): string {
    return satin(this.tone(p));
  }
  protected isLightRibbon(p: ProductListItem): boolean {
    return isLight(this.tone(p));
  }
  protected img(u: string | null | undefined, w: number): string | null {
    return resolveAssetUrl(environment.apiUrl, u, w);
  }
  private srcset(u: string | null | undefined): string | null {
    const a = this.img(u, 320), b = this.img(u, 640), c = this.img(u, 960);
    return a && b && c && a !== b ? `${a} 320w, ${b} 640w, ${c} 960w` : null;
  }
}
