import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, NgZone, PLATFORM_ID, ViewEncapsulation, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ProductDetail, ProductListItem, resolveAssetUrl, resolveProductName } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { asPhotoGroups, defaultChoice } from '../../components/gift-addons/addon-quick-view';
import { Marquee } from '@dekora/ui';
import { ProductCard } from '../../components/product-card/product-card';
import { ProductsApi } from '../../core/api/products.api';
import { CartService } from '../../core/cart/cart.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { formatDen } from '../../core/money';
import { buildPersonalNote } from '../../core/personalisation';
import { SeoService } from '../../core/seo.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { GIFT, HEART, bearHolder, bearScene } from './bear';
import { GIFTS, NAMES, SIZES, Size, colourOf, orderOf, sizeOf } from './teddies.data';
import { ReviewedTeddy, TeddyReviews } from './teddy-reviews';

type Step = 1 | 2 | 3 | 4;
interface Teddy { p: ProductListItem; cm: Size; name: string; photo: string | null }
interface Gift { p: ProductListItem; art: 'rose' | 'heart' | 'dome'; name: string; photo: string | null }

const NAME_MAX = 18, MSG_MAX = 110, OWN = 3;

/**
 * Мечиња: one question per screen (size, teddy, the card, something for his paws), then the gift is
 * wrapped and the bear brings the name tag. Every step has its own address, so the phone's Back
 * button goes one step back. The name and message stay in memory only.
 */
@Component({
  selector: 'app-teddies',
  imports: [RouterLink, TranslatePipe, Marquee, ProductCard, TeddyReviews],
  templateUrl: './teddies.html',
  styleUrl: './teddies.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Teddies {
  private readonly api = inject(ProductsApi);
  private readonly cart = inject(CartService);
  private readonly marketing = inject(MarketingTagsService);
  protected readonly shop = inject(ShopSettingsStore);
  private readonly tr = inject(TranslationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly zone = inject(NgZone);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly rm = this.browser && matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly sizes = SIZES;
  protected readonly nameMax = NAME_MAX;
  protected readonly msgMax = MSG_MAX;
  protected readonly own = OWN;

  private readonly list = signal<ProductListItem[]>([]);
  protected readonly loaded = signal(false);
  private readonly q = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly locale = this.tr.currentLocale;

  // ---- the teddies and the gifts, from the shop ----
  protected readonly teddies = computed<Teddy[]>(() => {
    const l = this.locale();
    return this.list()
      .filter((p) => p.kind === 'bear')
      .map((p) => ({ p, cm: sizeOf(p) }))
      .filter((x): x is { p: ProductListItem; cm: Size } => !!x.cm)
      .sort((a, b) => orderOf(a.p) - orderOf(b.p) || a.p.name.localeCompare(b.p.name))
      .map(({ p, cm }) => ({ p, cm, name: NAMES[p.slug ?? '']?.[l] ?? resolveProductName(l, p), photo: this.img(p.primaryImageUrl, 640) }));
  });
  protected readonly bySize = computed(() => {
    const m = new Map<Size, Teddy[]>(SIZES.map((s) => [s, []]));
    for (const t of this.teddies()) m.get(t.cm)!.push(t);
    return m;
  });
  /** Per size: the lowest price, whether prices differ, whether all are sold out. */
  protected readonly sizeInfo = computed(() =>
    SIZES.map((cm) => {
      const l = this.bySize().get(cm)!, live = l.filter((t) => !t.p.soldOut), prices = (live.length ? live : l).map((t) => t.p.lowestPrice);
      return { cm, n: l.length, price: prices.length ? Math.min(...prices) : 0, from: new Set(prices).size > 1, out: !live.length };
    }).filter((s) => s.n > 0),
  );
  protected readonly gifts = computed<Gift[]>(() => {
    const l = this.locale();
    return GIFTS.map((g) => ({ g, p: this.list().find((p) => p.slug === g.slug) }))
      .filter((x): x is { g: (typeof GIFTS)[number]; p: ProductListItem } => !!x.p && !x.p.soldOut)
      .map(({ g, p }) => ({ p, art: g.art, name: resolveProductName(l, p), photo: this.img(p.primaryImageUrl, 240) }));
  });
  /** „Мече во букет или кутија“: in Мечиња, but not a teddy on its own. */
  protected readonly bundles = computed(() => this.list().filter((p) => p.categories.includes('Мечиња') && p.kind !== 'bear'));
  protected readonly peek = computed(() => {
    const want = ['meche-so-srce-od-rozi-40cm', 'golemo-roze-meche-1m', 'kafeno-meche-40cm'], t = this.teddies();
    const a = want.map((s) => t.find((x) => x.p.slug === s)).filter((x): x is Teddy => !!x);
    return (a.length === 3 ? a : t.slice(0, 3)).map((x) => this.img(x.p.primaryImageUrl, 160));
  });

  // ---- where we are: from the address ----
  protected readonly size = computed<Size | 'all' | null>(() => {
    const s = this.q().get('size');
    if (s === 'all') return 'all';
    const n = Number(s) as Size;
    return SIZES.includes(n) && (!this.loaded() || this.bySize().get(n)!.length) ? n : null;
  });
  /** For the reviews under the steps: every teddy, named as on its photo. */
  protected readonly reviewed = computed<ReviewedTeddy[]>(() =>
    this.teddies().map((x) => ({ id: x.p.id, slug: x.p.slug ?? null, name: this.t('teddyOf', { name: x.name, size: this.label(x.cm) }) })),
  );
  protected readonly teddy = computed<Teddy | null>(() => {
    const b = this.q().get('bear');
    return b ? (this.teddies().find((t) => t.p.slug === b && !t.p.soldOut) ?? null) : null;
  });
  protected readonly step = computed<Step>(() => {
    if (this.teddy()) return this.q().get('step') === 'gifts' ? 4 : 3;
    return this.size() ? 2 : 1;
  });
  /** The teddies on step 2. */
  protected readonly shown = computed(() => {
    const s = this.size();
    return s === 'all' ? this.teddies() : s ? this.bySize().get(s)! : [];
  });
  protected readonly varied = computed(() => this.size() === 'all' || new Set(this.shown().map((t) => t.p.lowestPrice)).size > 1);

  // ---- what the person chose (memory only) ----
  protected readonly name = signal('');
  /** The chosen message: null = not touched yet (then the first one while the card is free). */
  private readonly picked = signal<number | null>(null);
  protected readonly ownText = signal('');
  protected readonly on = signal<string[]>([]);
  protected readonly pick = computed(() => this.picked() ?? (this.shop.personalFree() ? 0 : -1));
  protected readonly messages = computed(() => [1, 2, 3].map((i) => this.tr.translate('teddies.m' + i)));
  protected readonly message = computed(() => {
    const k = this.pick();
    return k < 0 ? '' : k < OWN ? this.messages()[k] : this.ownText().trim();
  });
  protected readonly who = computed(() => this.name().trim());
  protected readonly hasCard = computed(() => !!(this.who() || this.message()));
  protected readonly fee = computed(() => (this.hasCard() && !this.shop.personalFree() ? this.shop.cardPrice() : 0));
  protected readonly chosenGifts = computed(() => this.gifts().filter((g) => this.on().includes(g.p.slug ?? '')));
  protected readonly total = computed(() => (this.teddy()?.p.lowestPrice ?? 0) + this.chosenGifts().reduce((a, g) => a + g.p.lowestPrice, 0) + this.fee());

  // ---- on screen ----
  protected readonly pk = signal<string | null>(null);
  protected readonly hint = signal<string | null>(null);
  protected readonly hugging = signal(false);
  /** The card text, letter by letter, re-made when the message changes. */
  protected readonly ink = signal<{ v: number; chars: string[]; slow: boolean }>({ v: 0, chars: [], slow: false });
  protected readonly ending = signal(false);
  protected readonly endReady = signal(false);
  protected readonly endTitle = signal('');
  protected readonly endText = signal('');
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly dir = signal(1);

  private readonly holderSvg = viewChild<ElementRef<SVGSVGElement>>('ho');
  private readonly sceneSvg = viewChild<ElementRef<SVGSVGElement>>('gs');
  private readonly sceneBox = viewChild<ElementRef<HTMLElement>>('ws');
  private readonly firstBtn = viewChild<ElementRef<HTMLButtonElement>>('o1');
  private holder: ReturnType<typeof bearHolder> | null = null;
  private raf = 0;
  private sceneRaf = 0;
  private wait: ReturnType<typeof setTimeout> | undefined;
  /** Steps we moved forward through on this page: Back can then use the browser's own history. */
  private depth = 0;
  private lastStep: Step = 1;
  private viewed = '';

  constructor() {
    this.api.getAll().subscribe({ next: (l) => { this.list.set(l); this.loaded.set(true); }, error: () => this.loaded.set(true) });
    const seo = inject(SeoService);
    effect(() => {
      this.locale();
      seo.set({ title: this.tr.translate('teddies.seoTitle'), fullTitle: true, description: this.tr.translate('teddies.seoDesc'), path: 'teddies', share: 'teddies' });
    });

    // Opened straight on a teddy (a link, the shop, a teddy's old address): put its size step
    // underneath in the history, so the phone's Back shows the other teddies instead of leaving.
    let seeded = false;
    effect(() => {
      if (!this.loaded() || !this.browser || seeded) return;
      seeded = true;
      untracked(() => {
        const x = this.teddy();
        if (this.step() !== 3 || !x || this.depth > 0) return;
        const under = this.router.serializeUrl(this.router.createUrlTree([], { relativeTo: this.route, queryParams: { size: this.q().get('size') ?? x.cm } }));
        const here = location.pathname + location.search;
        history.replaceState(history.state, '', under);
        history.pushState(history.state, '', here);
        this.depth = 1;
      });
    });

    // An unknown size or teddy falls back to step 1.
    effect(() => {
      if (!this.loaded() || !this.browser) return;
      const q = this.q();
      if ((q.get('bear') && !this.teddy()) || (q.get('size') && !this.size())) untracked(() => this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true }));
    });

    // A new step: the old one is gone, the page starts at the top; the steps are counted once a visit.
    // A size tapped on the size step stays on step 2, so the size and teddy count as a new place too.
    const place = computed(() => `${this.step()}|${this.size()}|${this.teddy()?.p.slug ?? ''}`);
    effect(() => {
      place();
      untracked(() => this.entered(this.step()));
    });

    // The card writes itself when the message changes.
    let last = '';
    effect(() => {
      const m = this.message(), s = this.step();
      if (s !== 3 || m === last) return;
      last = m;
      // the ready messages write themselves; one's own words show as they are typed
      const slow = !this.rm && this.pick() !== OWN;
      untracked(() => this.ink.update((i) => ({ v: i.v + 1, chars: [...m], slow })));
    });

    // The bottom bar hides the site footer on steps 3 and 4.
    effect(() => {
      const bar = this.step() >= 3;
      this.doc.body.classList.toggle('ted-bar', bar);
    });

    // The bear on step 4 holds whatever is ticked.
    effect(() => {
      const arts = this.chosenGifts().map((g) => g.art), s = this.step(), el = this.holderSvg()?.nativeElement;
      if (!this.browser || s !== 4 || !el) return;
      untracked(() => {
        if (!this.holder || this.holder !== (el as unknown as { __h?: unknown }).__h) {
          this.holder = bearHolder(el);
          (el as unknown as { __h?: unknown }).__h = this.holder;
        }
        this.holder.set(arts);
        if (this.rm) for (let k = 0; k < 90; k++) this.holder.draw(performance.now() + k * 40);
        this.loop();
      });
    });

    const vis = () => (this.doc.hidden ? cancelAnimationFrame(this.raf) : this.loop());
    afterNextRender(() => this.doc.addEventListener('visibilitychange', vis));
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.wait);
      clearTimeout(this.ht);
      clearTimeout(this.tm);
      clearInterval(this.hi);
      this.doc.body.classList.remove('ted-bar');
      if (!this.browser) return;
      cancelAnimationFrame(this.raf);
      cancelAnimationFrame(this.sceneRaf);
      this.doc.body.style.overflow = '';
      this.doc.removeEventListener('visibilitychange', vis);
    });
  }

  // ---- helpers for the template ----
  protected img(u: string | null | undefined, w: number): string | null {
    return resolveAssetUrl(environment.apiUrl, u, w);
  }
  /** „ден“ in Macedonian, „den“ in English and Albanian (as everywhere else in the shop). */
  protected cur(): string {
    return this.locale() === 'mk' ? 'ден' : 'den';
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected label(cm: Size): string {
    return this.tr.translate('teddies.l' + cm);
  }
  protected t(key: string, p?: Record<string, string | number>): string {
    return this.tr.translate('teddies.' + key, p);
  }
  protected link(): (string | number)[] {
    return ['/', this.locale(), 'teddies'];
  }
  protected sub2(): string {
    const s = this.size(), l = this.shown();
    if (s === 'all' || !s) return this.t('allS');
    const info = this.sizeInfo().find((x) => x.cm === s);
    const price = info ? (info.from ? this.t('from', { price: this.den(info.price) }) : this.den(info.price)) : '';
    return l.length === 1 ? this.t('sub2One', { size: this.label(s), price }) : this.t('sub2', { n: l.length, size: this.label(s), price });
  }
  protected cardFor(): string {
    return this.who() ? this.t('for', { name: this.who() }) + ',' : '';
  }
  protected note(): string {
    return this.shop.personalFree() ? this.t('noteFree', { date: this.shop.freeUntilLong() }) : this.t('notePaid', { price: this.den(this.shop.cardPrice()) });
  }
  protected barText(): string {
    const t = this.teddy();
    return this.who() ? this.t('for', { name: this.who() }) : t ? `${t.name}, ${this.label(t.cm)}` : '';
  }
  protected thumbs(): string[] {
    return [this.teddy()?.photo, ...this.chosenGifts().map((g) => g.photo)].filter((x): x is string => !!x);
  }

  // ---- moving between steps ----
  private go(params: Record<string, string | number | null>, replace = false): void {
    if (!replace) this.depth++;
    this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: replace });
  }
  /** „Назад“: the browser's own Back when we came from the step before, so both buttons do the same. */
  protected back(): void {
    const s = this.step();
    if (this.depth > 0) {
      this.depth--;
      history.back();
      return;
    }
    const size = this.q().get('size') ?? (this.teddy() ? String(this.teddy()!.cm) : null);
    this.go(s === 4 ? { size, bear: this.teddy()!.p.slug ?? null } : s === 3 ? { size } : {}, true);
  }
  /** A tap on a size or a teddy: it is marked, then the next step comes (the link stays a real link). */
  protected choose(ev: MouseEvent, key: string, params: Record<string, string | number | null>): void {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return;
    ev.preventDefault();
    this.pk.set(key);
    clearTimeout(this.wait);
    this.wait = setTimeout(() => this.go(params), this.rm ? 0 : 430);
  }
  protected next(): void {
    if (this.step() === 3) this.go({ size: this.q().get('size') ?? String(this.teddy()!.cm), bear: this.teddy()!.p.slug ?? null, step: 'gifts' });
    else this.add();
  }

  private entered(s: Step): void {
    this.dir.set(s < this.lastStep ? -1 : 1);
    this.lastStep = s;
    this.pk.set(null);
    this.failed.set(false);
    clearTimeout(this.wait);
    if (s === 3) this.hint.set(this.t('hug'));
    if (!this.browser) return;
    if (s !== 4) cancelAnimationFrame(this.raf);
    const top = () => { this.doc.documentElement.scrollTop = this.doc.body.scrollTop = 0; window.scrollTo(0, 0); };
    top();
    requestAnimationFrame(top);
    setTimeout(top, 60);
    setTimeout(() => (this.host.nativeElement.querySelector(`#ts${s} h1`) as HTMLElement | null)?.focus({ preventScroll: true }), 0);
    this.count(String(s));
    const t = this.teddy();
    if (s >= 3 && t && this.viewed !== t.p.id) {
      this.viewed = t.p.id;
      this.marketing.viewItem({ id: t.p.id, name: t.p.name, price: t.p.lowestPrice }, 'teddies');
    }
  }
  /** One small event per step, once per visit (never the name or message). */
  private count(step: string): void {
    try {
      const k = 'dekora.teddy.' + step;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch { /* storage blocked: counted anyway */ }
    this.marketing.track('teddy_step', { step });
  }

  // ---- step 3: the card ----
  protected typeName(v: string): void {
    this.name.set(v.slice(0, NAME_MAX));
  }
  protected choosePick(i: number): void {
    this.picked.set(i === this.pick() ? -1 : i);
    if (i === OWN && this.pick() === OWN) setTimeout(() => (this.host.nativeElement.querySelector('#ted-msg') as HTMLTextAreaElement | null)?.focus(), 0);
  }
  protected typeOwn(v: string): void {
    this.ownText.set(v.slice(0, MSG_MAX));
    this.picked.set(OWN);
  }

  // hold the teddy to hug it
  private ht: ReturnType<typeof setTimeout> | undefined;
  private hi: ReturnType<typeof setInterval> | undefined;
  private tm: ReturnType<typeof setTimeout> | undefined;
  private px = 0;
  private py = 0;
  protected hugDown(e: PointerEvent): void {
    this.px = e.clientX;
    this.py = e.clientY;
    if (this.hugging()) return;
    clearTimeout(this.ht);
    clearTimeout(this.tm);
    this.ht = setTimeout(() => {
      this.ht = undefined;
      this.hugStart();
    }, 260);
  }
  private hugStart(): void {
    this.hugging.set(true);
    this.hint.set(null);
    navigator.vibrate?.([30, 120, 30]);
    const box = this.host.nativeElement.querySelector('.ted-hs') as HTMLElement, b = box.getBoundingClientRect();
    const f = () => this.heart(box, this.px - b.left + (Math.random() - 0.5) * 60, this.py - b.top);
    f(); f(); f();
    clearInterval(this.hi);
    this.zone.runOutsideAngular(() => (this.hi = setInterval(f, this.rm ? 900 : 130)));
  }
  protected hugMove(e: PointerEvent): void {
    // Scrolling the page past the teddy is not a hug.
    if (this.ht !== undefined && Math.hypot(e.clientX - this.px, e.clientY - this.py) > 12) {
      clearTimeout(this.ht);
      this.ht = undefined;
    }
  }
  /** Only a mouse leaving counts: a phone says 'left' after every tap, which would end the tap hug. */
  protected hugLeave(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.hugCancel();
  }
  /** The mouse left the photo, or the browser took the touch for scrolling. */
  protected hugCancel(): void {
    clearTimeout(this.ht);
    this.ht = undefined;
    if (this.hugging()) this.hugUp();
  }
  protected hugUp(): void {
    // A quick tap (or click on a computer) is a short hug too, not nothing.
    if (this.ht !== undefined && !this.hugging()) {
      clearTimeout(this.ht);
      this.ht = undefined;
      this.hugStart();
      clearTimeout(this.tm);
      this.tm = setTimeout(() => this.hugUp(), 900);
      return;
    }
    clearTimeout(this.ht);
    this.ht = undefined;
    clearInterval(this.hi);
    if (!this.hugging()) return;
    this.hugging.set(false);
    this.hint.set(this.who() ? this.t('hugged', { name: this.who() }) : this.t('huggedNo'));
    clearTimeout(this.tm);
    this.tm = setTimeout(() => this.hint.set(null), 2400);
  }
  private heart(box: HTMLElement, x: number, y: number): void {
    const c = ['#8e1330', '#c32540', '#e58aa0', '#d3aeab'][(Math.random() * 4) | 0];
    const h = this.doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    h.setAttribute('viewBox', '-12 -12 24 22');
    h.setAttribute('fill', c);
    const p = this.doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', HEART);
    h.append(p);
    h.style.left = x - 13 + 'px';
    h.style.top = y - 12 + 'px';
    box.append(h);
    const dx = (Math.random() - 0.5) * 150, dy = -90 - Math.random() * 150, q = 0.5 + Math.random() * 0.9;
    h.animate(
      [{ transform: 'scale(0)' }, { transform: `translate(${dx * 0.5}px,${dy * 0.5}px) scale(${q})`, opacity: 1, offset: 0.4 }, { transform: `translate(${dx}px,${dy}px) scale(${q * 0.8}) rotate(${dx * 0.3}deg)`, opacity: 0 }],
      { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)' },
    ).onfinish = () => h.remove();
  }

  // ---- step 4: something for his paws ----
  protected toggle(slug: string, on: boolean): void {
    this.on.update((l) => (on ? [...l.filter((s) => s !== slug), slug] : l.filter((s) => s !== slug)));
  }
  private loop(): void {
    if (!this.browser) return;
    cancelAnimationFrame(this.raf);
    if (this.step() !== 4 || this.ending() || !this.holder || this.doc.hidden) return;
    const h = this.holder;
    if (this.rm) { h.draw(performance.now()); return; }
    this.zone.runOutsideAngular(() => {
      const f = () => { h.draw(performance.now()); this.raf = requestAnimationFrame(f); };
      f();
    });
  }

  // ---- „Додај“: into the bag, then the gift is wrapped ----
  private add(): void {
    const t = this.teddy();
    if (!t || this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    const gifts = this.chosenGifts(), who = this.who(), msg = this.message();
    const card = [who ? this.t('for', { name: who }) + (msg ? ',' : '') : '', msg].filter(Boolean).join('\n');
    forkJoin([this.api.getById(t.p.id), ...gifts.map((g) => this.api.getById(g.p.id))]).subscribe({
      next: (details) => {
        this.busy.set(false);
        if (details.some((d) => d.soldOut)) { this.failed.set(true); return; }
        const fee = this.fee();
        details.forEach((d, i) => this.put(d, i === 0 ? t.name : gifts[i - 1].name, i === 0 ? card : '', i === 0 ? fee : 0));
        this.marketing.addToCart({ id: t.p.id, name: t.p.name, price: this.total() }, 'teddies');
        this.count('added');
        this.wrap(t, gifts, who, msg);
      },
      error: () => { this.busy.set(false); this.failed.set(true); },
    });
  }
  private put(d: ProductDetail, name: string, card: string, fee: number): void {
    const c = defaultChoice(d);
    this.cart.addItem({
      productId: d.id, productName: resolveProductName(this.locale(), d) || name, imageUrl: d.images[0]?.url ?? null, unitPrice: c.price + fee, quantity: 1, selectedSize: c.size,
      selectedColors: Object.entries(c.colors).map(([groupName, colorName]) => ({ groupName, colorName })), asPhoto: asPhotoGroups(d, c.colors),
      customText: card ? buildPersonalNote('none', '', card, '') : null, selectedExtras: [], extraCustomTexts: [], customSizeQuantity: null,
      lettering: null, letteringType: null, cardMessage: card || null,
    });
  }

  private async wrap(t: Teddy, gifts: Gift[], who: string, msg: string): Promise<void> {
    cancelAnimationFrame(this.raf);
    this.endTitle.set(who ? this.t('end', { name: who }) : this.t('endNo'));
    const g = gifts.map((x) => x.name.charAt(0).toLocaleLowerCase(this.locale()) + x.name.slice(1)).join(', ');
    this.endText.set(`${t.name}, ${this.label(t.cm)}${g ? this.t('and') + g : ''}${msg ? this.t('withMsg') : ''}. ${this.t('pay', { total: this.den(this.total()) })}`);
    this.endReady.set(false);
    this.ending.set(true);
    this.doc.body.style.overflow = 'hidden';
    // The last screen replaces the address: Back cannot add the same gift twice.
    this.depth = 0;
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    const tag = who ? this.t('for', { name: who }) : '';
    try { await Promise.race([this.doc.fonts.load('21px Pangolin', tag || 'За'), new Promise((q) => setTimeout(q, 400))]); } catch { /* the tag still fits */ }
    await new Promise((q) => setTimeout(q, 0));
    const svg = this.sceneSvg()?.nativeElement, b = this.sceneBox()?.nativeElement;
    if (!svg || !b || !this.ending()) return;
    const x0 = -(b.clientWidth / Math.min(b.clientWidth / 340, b.clientHeight / 380) - 340) / 2 - 60;
    const S = bearScene(svg, { items: [GIFT.teddy(colourOf(t.p)), ...gifts.map((x) => GIFT[x.art])], note: !!(msg || who), tag });
    if (this.rm) { S.render(S.end, x0); this.ready(); return; }
    const t0 = performance.now();
    S.render(0, x0);
    this.zone.runOutsideAngular(() => {
      const f = (now: number) => {
        if (!this.ending()) return;
        const s = Math.max(0, (now - t0) / 1000);
        S.render(s, x0);
        if (s > S.ready && !this.endReady()) this.zone.run(() => this.ready());
        this.sceneRaf = requestAnimationFrame(f);
      };
      this.sceneRaf = requestAnimationFrame(f);
    });
  }
  private ready(): void {
    this.endReady.set(true);
    setTimeout(() => this.firstBtn()?.nativeElement.focus({ preventScroll: true }), 0);
  }
  private shut(): void {
    cancelAnimationFrame(this.sceneRaf);
    this.ending.set(false);
    this.doc.body.style.overflow = '';
  }
  protected toCart(): void {
    this.shut();
    this.router.navigate(['/', this.locale(), 'cart']);
  }
  protected again(): void {
    this.shut();
    this.name.set('');
    this.ownText.set('');
    this.picked.set(null);
    this.on.set([]);
    this.holder?.set([]);
    this.go({}, true);
  }
  protected escape(): void {
    if (this.ending()) this.again();
  }
}
