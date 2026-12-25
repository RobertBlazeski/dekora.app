import { RouterLink } from '@angular/router';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { CAMPAIGN_PALETTES, Category, HomepageContent, ProductListItem, ShopSettings, UpdateHomepageContentRequest, campaignStyle, covers, resolveAssetUrl } from '@dekora/shared';
import { CategoryIcon, EmText, categoryIcon } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { CategoryIconButton } from '../../components/icon-picker/category-icon-button';
import { ImageCropper } from '../../components/image-cropper/image-cropper';
import { CategoriesApi } from '../../core/api/categories.api';
import { HomepageContentApi } from '../../core/api/homepage-content.api';
import { ProductsApi } from '../../core/api/products.api';
import { ShopSettingsApi } from '../../core/api/shop-settings.api';
import { UploadsApi } from '../../core/api/uploads.api';
import { UnsavedChangesService } from '../../core/unsaved-changes/unsaved-changes.service';

/** The parts of the home page the owner edits here (Macedonian; EN/AL are filled in on save). */
interface Banner {
  title: string;
  sub: string;
  cta: string;
  ctaLink: string;
  imageUrl: string | null;
  promoOn: boolean;
  promoText: string;
  promoLink: string;
  promoEndsAt: string | null;
  featuredId: string | null;
  /** Countdown section (Valentine's, Mother's Day…). */
  cOn: boolean;
  cEyebrow: string;
  cTitle: string;
  cText: string;
  cCta: string;
  cLink: string;
  cStarts: string | null;
  cEnds: string | null;
  cColor: string;
  /** English / Albanian, filled in on save; the owner can correct them. */
  tr: Record<TrField, { en: string | null; sq: string | null }>;
}

type TrField = 'title' | 'sub' | 'cta' | 'promoText' | 'cEyebrow' | 'cTitle' | 'cText' | 'cCta';

/** Menu: category order, hidden ones and the featured one. */
interface Menu {
  order: string[];
  hidden: string[];
  featuredId: string | null;
}

type Section = 'sale' | 'personal' | 'strip' | 'campaign' | 'banner' | 'hero' | 'picks' | 'tiles' | 'menu';

/** What the shop shows when a field is left empty (customer app i18n defaults, Macedonian). */
const DEFAULTS = {
  kicker: 'Рачно изработено во Тетово',
  title: 'Подароци за кои ќе *зборуваат* долго.',
  cta: 'Подароци за вљубените',
  heroLine: 'Оној што сите го нарачуваат',
};

const DAY = 86_400_000;

/**
 * Storefront (design-handoff/docs/06 › Storefront): everything customers see on the home page,
 * with a live phone preview that follows every keystroke. One Save for the lot; category photos
 * save the moment they're picked.
 */
@Component({
  selector: 'app-homepage',
  imports: [FormsModule, DatePipe, NgTemplateOutlet, ImageCropper, EmText, RouterLink, CategoryIcon, CategoryIconButton],
  templateUrl: './homepage.html',
  styleUrl: './homepage.scss',
})
export class Homepage {
  private readonly homepageApi = inject(HomepageContentApi);
  private readonly settingsApi = inject(ShopSettingsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly uploads = inject(UploadsApi);
  private readonly unsaved = inject(UnsavedChangesService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly defaults = DEFAULTS;
  protected readonly shopUrl = (environment as { shopUrl?: string }).shopUrl ?? 'http://localhost:4200';

  // ---------- data ----------
  protected readonly loaded = signal(false);
  private loadedContent: HomepageContent | null = null;
  protected readonly banner = signal<Banner>(emptyBanner());
  protected readonly settings = signal<ShopSettings | null>(null);
  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly categories = signal<Category[]>([]);
  /** Top picks in home-page order (product ids). */
  protected readonly picks = signal<string[]>([]);
  protected readonly menu = signal<Menu>({ order: [], hidden: [], featuredId: null });

  private savedJson = '';
  private readonly json = computed(() => JSON.stringify([this.banner(), this.settings(), this.picks(), this.menu()]));
  protected readonly dirty = computed(() => this.loaded() && this.json() !== this.savedJson);
  protected readonly saving = signal(false);
  protected readonly toast = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  // ---------- interaction ----------
  /** Section being edited; its piece of the preview glows. */
  protected readonly focus = signal<Section | null>(null);
  protected readonly previewOpen = signal(false);
  protected readonly heroSearch = signal('');
  protected readonly addPickOpen = signal(false);
  protected readonly pickSearch = signal('');
  protected readonly tileOpen = signal<string | null>(null);
  protected readonly cropFile = signal<File | null>(null);
  protected readonly uploading = signal(false);
  protected readonly now = signal(Date.now());

  constructor() {
    forkJoin({
      content: this.homepageApi.get(),
      settings: this.settingsApi.get(),
      products: this.productsApi.getAll(),
      categories: this.categoriesApi.getAll(),
    }).subscribe({
      next: ({ content, settings, products, categories }) => {
        this.loadedContent = content;
        this.banner.set(fromContent(content));
        this.settings.set(settings);
        this.products.set(products);
        this.categories.set(categories);
        this.menu.set(menuOf(categories));
        this.picks.set(pickOrder(products));
        this.savedJson = this.json();
        this.loaded.set(true);
      },
      error: () => this.error.set('Could not load the storefront. Is the API running?'),
    });
    // The phone follows along: editing a section scrolls the preview to that part of the page.
    effect(() => {
      const sec = this.focus();
      if (!sec || !this.loaded()) return;
      const screen = this.host.nativeElement.querySelector('.screen') as HTMLElement | null;
      const target = screen?.querySelector(`[data-sec="${sec}"]`) as HTMLElement | null;
      if (!screen || !target) return;
      const top = target.offsetTop - (sec === 'strip' || sec === 'banner' ? 0 : 60);
      screen.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
    const tick = setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(tick));
    this.destroyRef.onDestroy(this.unsaved.register(() => this.dirty()));
  }

  // ---------- helpers ----------
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null);
  }
  protected den(n: number): string {
    return Math.round(n).toLocaleString('de-DE');
  }
  protected patchBanner(p: Partial<Banner>): void {
    this.banner.update((b) => ({ ...b, ...p }));
  }
  protected trOf(f: string): { en: string | null; sq: string | null } {
    return this.banner().tr[f as TrField];
  }
  protected setTr(f: TrField, lang: 'en' | 'sq', v: string): void {
    this.banner.update((b) => ({ ...b, tr: { ...b.tr, [f]: { ...b.tr[f], [lang]: v || null } } }));
  }
  protected patchSettings(p: Partial<ShopSettings>): void {
    this.settings.update((s) => (s ? { ...s, ...p } : s));
  }
  protected num(v: unknown, min = 0, max = 1_000_000): number {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
  }
  protected product(id: string | null): ProductListItem | null {
    return id ? (this.products().find((p) => p.id === id) ?? null) : null;
  }
  protected readonly productById = computed(() => new Map(this.products().map((p) => [p.id, p])));

  /** Opens a part of the page to edit (from the list or a tap on the preview). */
  protected goTo(s: Section): void {
    this.previewOpen.set(false);
    this.openSection(s);
  }

  // ---------- the list of parts, as customers see them ----------
  protected readonly open = signal<Section | null>(null);
  protected openSection(s: Section): void {
    this.open.set(s);
    this.focus.set(s);
    queueMicrotask(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }
  protected closeSection(): void {
    this.open.set(null);
    this.focus.set(null);
    this.tileOpen.set(null);
    this.addPickOpen.set(false);
    queueMicrotask(() => window.scrollTo({ top: 0 }));
  }
  private static readonly NAMES: Record<Section, string> = {
    strip: 'Line above the menu',
    banner: 'Big photo at the top',
    hero: 'Gift in the spotlight',
    picks: 'Our picks',
    tiles: 'Category photos',
    campaign: 'Countdown to an occasion',
    sale: 'Sale & promo code',
    personal: 'Name on the ribbon: price',
    menu: 'Menu',
  };
  protected sectionName(s: Section): string {
    return Homepage.NAMES[s];
  }
  protected readonly hubGroups = computed(() => {
    const s = this.settings();
    const b = this.banner();
    const st = this.strip();
    const hero = this.heroProduct();
    const picks = this.pickProducts();
    const cats = this.categories();
    const chosen = cats.filter((c) => c.sampleImageUrl).length;
    const empty = cats.filter((c) => !this.countIn(c)).length;
    const camp = this.campState();
    const sale = this.saleState();
    const hidden = this.menu().hidden.length;
    type Row = { key: Section | 'sets'; name: string; what: string; status: string; tone: 'on' | 'off' | 'warn'; photos: string[]; link?: string };
    const photos = (urls: (string | null | undefined)[]) => urls.map((u) => this.img(u)).filter((u): u is string => !!u).slice(0, 3);
    const page: Row[] = [
      {
        key: 'strip', name: Homepage.NAMES.strip, what: 'The thin burgundy line on every page',
        status: st ? (st.kind === 'sale' ? 'Shows the sale' : '“' + st.text.slice(0, 40) + (st.text.length > 40 ? '…' : '') + '”') : 'Hidden',
        tone: st ? 'on' : 'off', photos: [],
      },
      { key: 'banner', name: Homepage.NAMES.banner, what: 'Photo, headline and button people see first', status: b.title.trim() ? '“' + b.title.replace(/\*/g, '').slice(0, 42) + '”' : 'Standard Dekora headline', tone: 'on', photos: [this.bannerImage()] },
      { key: 'hero', name: Homepage.NAMES.hero, what: 'One gift shown large under the photo', status: hero ? (b.featuredId ? hero.name : 'Automatic · ' + hero.name) : 'Nothing chosen', tone: hero ? 'on' : 'warn', photos: photos([hero?.primaryImageUrl]) },
      { key: 'picks', name: Homepage.NAMES.picks, what: 'The row of gifts you recommend', status: picks.length ? `${picks.length} gifts` : 'None yet: add some', tone: picks.length ? 'on' : 'warn', photos: photos(picks.map((p) => p.primaryImageUrl)) },
      { key: 'sets', name: 'Ready-made sets', what: 'Gifts that go together, for her, mum, a child', status: 'Opens the sets page', tone: 'on', photos: [], link: '/sets' },
      { key: 'tiles', name: Homepage.NAMES.tiles, what: 'The photo of every type and occasion', status: (!chosen ? 'All automatic' : chosen === cats.length ? 'All chosen by you' : `${chosen} chosen by you, the rest automatic`) + (empty ? ` · ${empty} without products` : ''), tone: 'on', photos: photos(cats.map((c) => this.tilePhoto(c))) },
      {
        key: 'campaign', name: Homepage.NAMES.campaign, what: 'A coloured block counting down to a day',
        status: camp === 'live' ? 'Live · ends in ' + this.left(b.cEnds) : camp === 'scheduled' ? 'Starts ' + this.shortDate(b.cStarts) : camp === 'ended' ? 'Ended: pick a new day' : camp === 'incomplete' ? 'Needs a title and an end date' : 'Hidden',
        tone: camp === 'live' || camp === 'scheduled' ? 'on' : camp === 'off' ? 'off' : 'warn', photos: [],
      },
    ];
    const offers: Row[] = [
      {
        key: 'sale', name: Homepage.NAMES.sale, what: 'Lower prices for a while, and a code for Instagram',
        status: (sale === 'live' ? `Live · −${s?.salePercent}%` + (s?.saleEndsAt ? ' · ends in ' + this.left(s.saleEndsAt) : '') : sale === 'scheduled' ? 'Starts ' + this.shortDate(s?.saleStartsAt ?? null) : sale === 'ended' ? 'Ended' : 'No sale') + (s?.promoEnabled && s.promoCode ? ' · code ' + s.promoCode : ''),
        tone: sale === 'live' || sale === 'scheduled' ? 'on' : 'off', photos: [],
      },
      { key: 'personal', name: Homepage.NAMES.personal, what: 'Lettering on the ribbon or balloon, the card', status: this.personalFree() ? 'Free until ' + this.shortDate(s?.personalisationFreeUntil ?? null) : `+${this.den(s?.personalisationPrice ?? 0)} ден`, tone: 'on', photos: [] },
    ];
    const menu: Row[] = [
      { key: 'menu', name: Homepage.NAMES.menu, what: 'The categories in the menu, their order and icons', status: (this.menuFeatured() ? 'First: ' + this.menuFeatured()!.name : 'Nothing featured') + (hidden ? ` · ${hidden} hidden` : ''), tone: 'on', photos: [] },
    ];
    return [
      { title: 'On the home page', sub: 'in the order customers see it', rows: page },
      { title: 'Prices and offers', sub: '', rows: offers },
      { title: 'Menu', sub: '', rows: menu },
    ];
  });
  protected shortDate(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  /** "dekora 10" → "DEKORA10": no spaces anywhere in a code. */
  protected cleanCode(v: string | null): string {
    return (v || '').toUpperCase().replace(/\s+/g, '');
  }
  /** The last day an ELS order still arrives by the occasion: the last weekday with home
   * delivery (Fri if it falls on a weekend), minus 7 days for ELS's 3-7, never a Sunday. */
  private lastOrderDay(occasion: Date): Date {
    const d = new Date(occasion);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    d.setDate(d.getDate() - 7);
    if (d.getDay() === 0) d.setDate(d.getDate() - 1);
    d.setHours(23, 59, 0, 0);
    return d;
  }
  protected readonly lastOrderLabel = computed(() => this.shortDate(this.lastOrderDay(new Date(this.endPresets()[0].value + 'T12:00')).toISOString()));

  // ---------- links ----------
  protected readonly linkOptions = computed(() => [
    { value: '/shop', label: 'All gifts' },
    ...this.categories().map((c) => ({ value: `/shop?category=${encodeURIComponent(c.name)}`, label: c.name })),
  ]);
  protected linkLabel(v: string): string {
    return this.linkOptions().find((o) => o.value === v)?.label ?? (v ? v : 'Nothing');
  }

  // ---------- sale ----------
  protected readonly salePercents = [10, 15, 20, 25, 30];
  protected readonly saleState = computed<'off' | 'scheduled' | 'live' | 'ended'>(() => {
    const s = this.settings();
    if (!s?.saleEnabled) return 'off';
    const t = this.now();
    if (s.saleStartsAt && t < Date.parse(s.saleStartsAt)) return 'scheduled';
    if (s.saleEndsAt && t >= Date.parse(s.saleEndsAt)) return 'ended';
    return 'live';
  });
  protected readonly saleLive = computed(() => this.saleState() === 'live');
  protected saleApplies(p: ProductListItem): boolean {
    const s = this.settings();
    return !!s && (s.saleCategories.length === 0 || p.categories.some((c) => s.saleCategories.includes(c)));
  }
  /** Price a customer pays now: the better of the product's own sale and the shop sale. */
  protected price(p: ProductListItem): { now: number; was: number | null } {
    const s = this.settings();
    let now = p.lowestPrice;
    if (s && this.saleLive() && this.saleApplies(p)) {
      const sale = Math.round((p.basePrice * (100 - s.salePercent)) / 1000) * 10;
      now = Math.min(now, sale);
    }
    const was = now < p.basePrice ? p.basePrice : null;
    return { now, was };
  }
  protected readonly saleExample = computed(() => {
    const p = this.products().find((x) => this.saleApplies(x) && !x.soldOut) ?? null;
    const s = this.settings();
    if (!p || !s) return null;
    const sale = Math.round((p.basePrice * (100 - s.salePercent)) / 1000) * 10;
    return { name: p.name, was: p.basePrice, now: Math.min(sale, p.lowestPrice) };
  });
  protected readonly saleCount = computed(() => this.products().filter((p) => this.saleApplies(p)).length);
  protected toggleSaleCategory(name: string): void {
    const s = this.settings();
    if (!s) return;
    const has = s.saleCategories.includes(name);
    this.patchSettings({ saleCategories: has ? s.saleCategories.filter((c) => c !== name) : [...s.saleCategories, name] });
  }
  protected dateValue(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  protected setSaleStart(v: string): void {
    this.patchSettings({ saleStartsAt: v ? new Date(`${v}T00:00:00`).toISOString() : null });
  }
  protected setSaleEnd(v: string): void {
    this.patchSettings({ saleEndsAt: v ? new Date(`${v}T23:59:59`).toISOString() : null });
  }
  protected readonly endPresets = computed(() => {
    const t = new Date(this.now());
    const vday = new Date(t.getFullYear() + (t.getMonth() > 1 || (t.getMonth() === 1 && t.getDate() > 14) ? 1 : 0), 1, 14);
    const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return [
      { label: "Ends on Valentine's (14 Feb)", short: "Valentine's", value: iso(vday) },
      { label: 'Ends in 1 week', short: '1 week', value: iso(new Date(t.getTime() + 7 * DAY)) },
      { label: 'Ends in 2 weeks', short: '2 weeks', value: iso(new Date(t.getTime() + 14 * DAY)) },
    ];
  });

  // ---------- countdowns ----------
  protected left(iso: string | null): string {
    if (!iso) return '';
    const ms = Date.parse(iso) - this.now();
    if (ms <= 0) return 'ended';
    const d = Math.floor(ms / DAY);
    const h = Math.floor((ms % DAY) / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    const s = Math.floor((ms % 60_000) / 1000);
    return d > 0 ? `${d}d ${h}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  /** What the top strip shows right now: the live sale wins over the owner's message. */
  protected readonly strip = computed(() => {
    const s = this.settings();
    const b = this.banner();
    if (s && this.saleLive()) {
      return {
        kind: 'sale' as const,
        text: `${s.saleName || 'Sale'} · −${s.salePercent}%`,
        ends: s.saleEndsAt,
      };
    }
    if (b.promoOn && b.promoText.trim()) {
      return { kind: 'promo' as const, text: b.promoText, ends: b.promoEndsAt ?? this.rollingEnd() };
    }
    return null;
  });
  private rollingEnd(): string {
    const anchor = this.loadedContent?.effectivePromoBannerEndsAt;
    return anchor && Date.parse(anchor) > this.now() ? anchor : new Date(this.now() + DAY).toISOString();
  }
  protected localDateTime(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  protected setPromoEnd(v: string): void {
    this.patchBanner({ promoEndsAt: v ? new Date(v).toISOString() : null });
  }
  protected promoEndPreset(kind: 'tonight' | 'vday'): void {
    const t = new Date(this.now());
    // Valentine's: the last day an ELS parcel still arrives in time (Tetovo can order later).
    const d = kind === 'tonight' ? new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59) : this.lastOrderDay(new Date(this.endPresets()[0].value + 'T12:00'));
    this.patchBanner({ promoEndsAt: d.toISOString() });
  }

  // ---------- countdown section ----------
  protected readonly palettes = CAMPAIGN_PALETTES;
  protected readonly campStyle = computed(() => campaignStyle(this.banner().cColor));
  protected readonly campState = computed<'off' | 'scheduled' | 'live' | 'ended' | 'incomplete'>(() => {
    const b = this.banner();
    if (!b.cOn) return 'off';
    if (!b.cTitle.trim() || !b.cEnds) return 'incomplete';
    const t = this.now();
    if (b.cStarts && t < Date.parse(b.cStarts)) return 'scheduled';
    if (t >= Date.parse(b.cEnds)) return 'ended';
    return 'live';
  });
  protected setCampStart(v: string): void {
    this.patchBanner({ cStarts: v ? new Date(`${v}T00:00:00`).toISOString() : null });
  }
  protected setCampEnd(v: string): void {
    this.patchBanner({ cEnds: v ? new Date(v).toISOString() : null });
  }
  protected readonly campClock = computed(() => {
    const end = this.banner().cEnds;
    const ms = end ? Math.max(0, Date.parse(end) - this.now()) : 0;
    return [
      { v: String(Math.floor(ms / DAY)), l: 'дена' },
      { v: pad(Math.floor((ms % DAY) / 3_600_000)), l: 'часа' },
      { v: pad(Math.floor((ms % 3_600_000) / 60_000)), l: 'мин' },
      { v: pad(Math.floor((ms % 60_000) / 1000)), l: 'сек' },
    ];
  });
  /** Ready-made events: fill in the dates (and a starting text) in one tap. */
  protected readonly campPresets = computed(() => {
    const t = new Date(this.now());
    const next = (m: number, d: number) => {
      const y = t.getFullYear() + (t.getMonth() > m || (t.getMonth() === m && t.getDate() >= d) ? 1 : 0);
      return new Date(y, m, d);
    };
    return [
      { label: "Valentine's (14 Feb)", day: next(1, 14), eyebrow: 'Ден на вљубените · нарачајте рано', title: 'Колку порано нарачате, толку *помирен* е 14 февруари.', color: 'burgundy' },
      { label: "Women's Day (8 Mar)", day: next(2, 8), eyebrow: '8 Март · нарачајте рано', title: 'Цвеќе за *секоја* жена во вашиот живот.', color: 'rose' },
      { label: "Mother's Day (May)", day: secondSundayOfMay(t), eyebrow: 'Ден на мајката · нарачајте рано', title: 'За онаа што *сè* ви дала.', color: 'blush' },
      { label: 'New Year (31 Dec)', day: next(11, 31), eyebrow: 'Нова година · нарачајте рано', title: 'Подароци за *празничните* денови.', color: 'forest' },
    ];
  });
  /** Sets dates so delivery still makes it: the countdown ends on the last day an ELS order arrives in time. */
  protected applyCampPreset(p: { day: Date; eyebrow: string; title: string; color: string }): void {
    const last = this.lastOrderDay(p.day);
    const start = new Date(p.day);
    start.setDate(start.getDate() - 45);
    const b = this.banner();
    this.patchBanner({
      cOn: true,
      cStarts: start.getTime() > this.now() ? start.toISOString() : null,
      cEnds: last.toISOString(),
      cColor: p.color,
      cEyebrow: b.cEyebrow.trim() && !this.isPresetText(b.cEyebrow) ? b.cEyebrow : p.eyebrow,
      cTitle: b.cTitle.trim() && !this.isPresetText(b.cTitle) ? b.cTitle : p.title,
    });
  }
  private isPresetText(s: string): boolean {
    return this.campPresets().some((p) => p.eyebrow === s || p.title === s);
  }

  // ---------- menu ----------
  protected readonly menuCats = computed(() => {
    const byId = new Map(this.categories().map((c) => [c.id, c]));
    return this.menu().order.map((id) => byId.get(id)).filter((c): c is Category => !!c);
  });
  protected menuGroup(type: boolean): Category[] {
    return this.menuCats().filter((c) => c.isProductType === type);
  }
  protected isHidden(c: Category): boolean {
    return this.menu().hidden.includes(c.id) && this.menu().featuredId !== c.id;
  }
  protected toggleHidden(c: Category): void {
    this.menu.update((m) => ({ ...m, hidden: m.hidden.includes(c.id) ? m.hidden.filter((x) => x !== c.id) : [...m.hidden, c.id] }));
  }
  protected setFeatured(id: string | null): void {
    this.menu.update((m) => ({ ...m, featuredId: id, hidden: id ? m.hidden.filter((x) => x !== id) : m.hidden }));
  }
  /** Moves a category up or down within its own group (types or occasions). */
  protected moveCat(c: Category, d: -1 | 1): void {
    const group = this.menuGroup(c.isProductType);
    const i = group.indexOf(c);
    const other = group[i + d];
    if (!other) return;
    this.menu.update((m) => {
      const order = [...m.order];
      const a = order.indexOf(c.id);
      const b = order.indexOf(other.id);
      [order[a], order[b]] = [order[b], order[a]];
      return { ...m, order };
    });
  }
  protected readonly menuFeatured = computed(() => this.menuCats().find((c) => c.id === this.menu().featuredId) ?? null);
  protected readonly menuPreview = computed(() => {
    const f = this.menu().featuredId;
    const shown = this.menuCats().filter((c) => c.id !== f && !this.isHidden(c));
    return { types: shown.filter((c) => c.isProductType), occasions: shown.filter((c) => !c.isProductType) };
  });

  protected readonly catIcon = categoryIcon;
  /** The icon picker has already saved it; the page only has to show it. */
  protected onIcon(c: Category, icon: string | null): void {
    this.categories.update((l) => l.map((x) => (x.id === c.id ? { ...x, icon } : x)));
  }

  // ---------- personalisation ----------
  protected readonly personalFree = computed(() => {
    const until = this.settings()?.personalisationFreeUntil;
    return !!until && Date.parse(`${until}T23:59:59`) >= this.now();
  });

  // ---------- banner photo ----------
  protected onPhoto(e: Event): void {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) this.cropFile.set(f);
  }
  protected onCropped(blob: Blob): void {
    this.cropFile.set(null);
    this.uploading.set(true);
    this.uploads.uploadImage(new File([blob], 'banner.jpg', { type: 'image/jpeg' })).subscribe({
      next: (r) => {
        this.patchBanner({ imageUrl: r.url });
        this.uploading.set(false);
      },
      error: () => {
        this.uploading.set(false);
        this.flash('The photo could not be uploaded. Try again.');
      },
    });
  }
  protected readonly bannerImage = computed(() => this.img(this.banner().imageUrl) ?? 'brand/hero-valentine.jpg');

  // ---------- hero product ----------
  protected readonly heroProduct = computed(() => this.product(this.banner().featuredId) ?? this.product(this.picks()[0] ?? null));
  protected readonly heroChoices = computed(() => {
    const term = this.heroSearch().trim().toLowerCase();
    const list = this.products().filter((p) => !term || p.name.toLowerCase().includes(term) || (p.nameEn ?? '').toLowerCase().includes(term));
    return term ? list : list.slice(0, 8);
  });

  // ---------- top picks ----------
  protected readonly pickProducts = computed(() => this.picks().map((id) => this.productById().get(id)).filter((p): p is ProductListItem => !!p));
  protected readonly pickCandidates = computed(() => {
    const term = this.pickSearch().trim().toLowerCase();
    const set = new Set(this.picks());
    return this.products().filter((p) => !set.has(p.id) && (!term || p.name.toLowerCase().includes(term)));
  });
  protected movePick(i: number, d: -1 | 1): void {
    this.picks.update((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }
  protected removePick(id: string): void {
    this.picks.update((l) => l.filter((x) => x !== id));
  }
  protected addPick(id: string): void {
    this.picks.update((l) => [...l, id]);
    this.pickSearch.set('');
  }

  // ---------- category photos (saved straight away) ----------
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType));
  protected countIn(c: Category): number {
    return this.products().filter((p) => p.categories.includes(c.name)).length;
  }
  /** What the shop shows on every tile: the owner's photos, and its own choice where there is none. */
  private readonly tilePhotos = computed(() => covers(this.categories(), this.products()));
  protected tilePhoto(c: Category): string | null {
    return this.tilePhotos().get(c.id) ?? null;
  }
  /** What a category would show if the owner left it to the shop. */
  protected autoPhoto(c: Category): string | null {
    return covers(this.categories().map((x) => (x.id === c.id ? { ...x, sampleImageUrl: null } : x)), this.products()).get(c.id) ?? null;
  }
  protected tileCandidates(c: Category): ProductListItem[] {
    return this.products().filter((p) => p.categories.includes(c.name) && p.primaryImageUrl);
  }
  protected pickTile(c: Category, p: ProductListItem | null): void {
    this.categoriesApi.setShowcase(c.id, p?.id ?? null).subscribe({
      next: (updated) => {
        this.categories.update((l) => l.map((x) => (x.id === updated.id ? { ...x, sampleImageUrl: updated.sampleImageUrl } : x)));
        this.tileOpen.set(null);
        this.flash(p ? `Photo for “${c.name}” saved` : `The photo for “${c.name}” is automatic again`);
      },
      error: () => this.flash('Could not save that photo. Try again.'),
    });
  }

  // ---------- save ----------
  protected discard(): void {
    const c = this.loadedContent;
    if (!c) return;
    const saved = JSON.parse(this.savedJson) as [Banner, ShopSettings, string[], Menu];
    this.banner.set(saved[0]);
    this.settings.set(saved[1]);
    this.picks.set(saved[2]);
    this.menu.set(saved[3]);
  }

  protected save(): void {
    const s = this.settings();
    const c = this.loadedContent;
    if (!s || !c || this.saving()) return;
    const err = this.validate(s);
    if (err) {
      this.flash(err);
      return;
    }
    this.saving.set(true);
    const b = this.banner();
    // A changed Macedonian text gets fresh translations; unchanged ones keep theirs.
    // Unless the owner corrected a translation by hand (then it's kept).
    const loaded = fromContent(c).tr;
    const tr = (f: TrField, mk: string, old: string | null) => {
      const cur = b.tr[f];
      if (mk.trim() === (old ?? '').trim()) return cur;
      return { en: cur.en !== loaded[f].en ? cur.en : null, sq: cur.sq !== loaded[f].sq ? cur.sq : null };
    };
    const title = tr('title', b.title, c.bannerTitle);
    const sub = tr('sub', b.sub, c.bannerSubtitle);
    const cta = tr('cta', b.cta, c.bannerCtaLabel);
    const promo = tr('promoText', b.promoText, c.promoBannerText);
    const cEye = tr('cEyebrow', b.cEyebrow, c.campaignEyebrow);
    const cTitle = tr('cTitle', b.cTitle, c.campaignTitle);
    const cText = tr('cText', b.cText, c.campaignText);
    const cCta = tr('cCta', b.cCta, c.campaignCtaLabel);
    const request: UpdateHomepageContentRequest = {
      bannerTitle: b.title.trim(),
      bannerTitleEn: title.en,
      bannerTitleSq: title.sq,
      bannerSubtitle: b.sub.trim(),
      bannerSubtitleEn: sub.en,
      bannerSubtitleSq: sub.sq,
      bannerImageUrl: b.imageUrl,
      bannerCtaLabel: b.cta.trim() || null,
      bannerCtaLabelEn: cta.en,
      bannerCtaLabelSq: cta.sq,
      bannerCtaLink: b.ctaLink || null,
      promoBannerEnabled: b.promoOn,
      promoBannerText: b.promoText.trim() || null,
      promoBannerTextEn: promo.en,
      promoBannerTextSq: promo.sq,
      promoBannerLink: b.promoLink || null,
      promoBannerEndsAt: b.promoEndsAt,
      featuredProductId: b.featuredId,
      campaignEnabled: b.cOn,
      campaignEyebrow: b.cEyebrow.trim() || null,
      campaignEyebrowEn: cEye.en,
      campaignEyebrowSq: cEye.sq,
      campaignTitle: b.cTitle.trim() || null,
      campaignTitleEn: cTitle.en,
      campaignTitleSq: cTitle.sq,
      campaignText: b.cText.trim() || null,
      campaignTextEn: cText.en,
      campaignTextSq: cText.sq,
      campaignCtaLabel: b.cCta.trim() || null,
      campaignCtaLabelEn: cCta.en,
      campaignCtaLabelSq: cCta.sq,
      campaignLink: b.cLink || null,
      campaignStartsAt: b.cStarts,
      campaignEndsAt: b.cEnds,
      campaignColor: b.cColor,
    };
    // Sale name: same rule.
    const saved = JSON.parse(this.savedJson || '[null,null,[],null]') as [Banner, ShopSettings | null, string[], Menu | null];
    // A new Macedonian name gets fresh translations, unless the owner corrected one by hand.
    const old = saved[1];
    const nameChanged = !old || old.saleName.trim() !== s.saleName.trim();
    const settingsBody: ShopSettings = nameChanged
      ? {
          ...s,
          saleNameEn: old && s.saleNameEn !== old.saleNameEn ? s.saleNameEn : null,
          saleNameSq: old && s.saleNameSq !== old.saleNameSq ? s.saleNameSq : null,
        }
      : s;

    forkJoin({
      content: this.homepageApi.update(request),
      settings: this.settingsApi.update(settingsBody),
      picks: this.savePicks(),
      menu: JSON.stringify(saved[3]) === JSON.stringify(this.menu()) ? of(null) : this.categoriesApi.updateMenu(this.menu()),
    }).subscribe({
      next: ({ content, settings }) => {
        this.loadedContent = content;
        this.banner.set(fromContent(content));
        this.settings.set(settings);
        const m = this.menu();
        this.categories.update((l) =>
          l.map((c) => ({ ...c, sortOrder: m.order.indexOf(c.id), isFeatured: m.featuredId === c.id, showInMenu: m.featuredId === c.id || !m.hidden.includes(c.id) })),
        );
        this.savedJson = this.json();
        this.saving.set(false);
        this.flash('Saved. The shop shows it now ✓');
      },
      error: (e) => {
        this.saving.set(false);
        this.flash(e?.error?.detail ?? e?.error?.title ?? 'Could not save. Check your connection and try again.');
      },
    });
  }

  private validate(s: ShopSettings): string | null {
    if (s.saleEnabled && !s.saleName.trim()) return 'Give the sale a name. Customers see it in the top strip.';
    if (s.saleEnabled && (s.salePercent < 1 || s.salePercent > 90)) return 'The sale discount must be between 1 and 90%.';
    if (s.saleStartsAt && s.saleEndsAt && Date.parse(s.saleEndsAt) <= Date.parse(s.saleStartsAt)) return 'The sale must end after it starts.';
    if (s.promoEnabled && !(s.promoCode ?? '').trim()) return 'Type the promo code customers should use.';
    const b = this.banner();
    if (b.cOn && !b.cTitle.trim()) return 'Give the countdown section a title, or switch it off.';
    if (b.cOn && !b.cEnds) return 'Pick when the countdown section ends.';
    if (b.cOn && b.cStarts && b.cEnds && Date.parse(b.cEnds) <= Date.parse(b.cStarts)) return 'The countdown section must end after it starts.';
    return null;
  }

  /** Writes the new top-pick set and order: removed ones lose ★, the rest get 1, 2, 3… */
  private savePicks() {
    const before = new Set(pickOrder(this.products()));
    const order = this.picks();
    const calls = [
      ...order.map((id, i) => this.productsApi.setTrending(id, true, i + 1)),
      ...[...before].filter((id) => !order.includes(id)).map((id) => this.productsApi.setTrending(id, false, null)),
    ];
    if (!calls.length) return of([]);
    return forkJoin(calls);
  }

  private flashTimer: ReturnType<typeof setTimeout> | undefined;
  protected flash(msg: string): void {
    this.toast.set(msg);
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.toast.set(null), 3200);
  }
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function emptyBanner(): Banner {
  const none = { en: null, sq: null };
  return {
    title: '', sub: '', cta: '', ctaLink: '/shop', imageUrl: null, promoOn: false, promoText: '', promoLink: '', promoEndsAt: null, featuredId: null,
    cOn: false, cEyebrow: '', cTitle: '', cText: '', cCta: '', cLink: '/shop', cStarts: null, cEnds: null, cColor: 'burgundy',
    tr: { title: none, sub: none, cta: none, promoText: none, cEyebrow: none, cTitle: none, cText: none, cCta: none },
  };
}

function fromContent(c: HomepageContent): Banner {
  return {
    title: c.bannerTitle ?? '',
    sub: c.bannerSubtitle ?? '',
    cta: c.bannerCtaLabel ?? '',
    ctaLink: sameLink(c.bannerCtaLink ?? '/shop'),
    imageUrl: c.bannerImageUrl,
    promoOn: c.promoBannerEnabled,
    promoText: c.promoBannerText ?? '',
    promoLink: sameLink(c.promoBannerLink ?? ''),
    promoEndsAt: c.promoBannerEndsAt,
    featuredId: c.featuredProduct?.id ?? null,
    cOn: c.campaignEnabled,
    cEyebrow: c.campaignEyebrow ?? '',
    cTitle: c.campaignTitle ?? '',
    cText: c.campaignText ?? '',
    cCta: c.campaignCtaLabel ?? '',
    cLink: sameLink(c.campaignLink ?? '/shop'),
    cStarts: c.campaignStartsAt,
    cEnds: c.campaignEndsAt,
    cColor: c.campaignColor || 'burgundy',
    tr: {
      title: { en: c.bannerTitleEn, sq: c.bannerTitleSq },
      sub: { en: c.bannerSubtitleEn, sq: c.bannerSubtitleSq },
      cta: { en: c.bannerCtaLabelEn, sq: c.bannerCtaLabelSq },
      promoText: { en: c.promoBannerTextEn, sq: c.promoBannerTextSq },
      cEyebrow: { en: c.campaignEyebrowEn, sq: c.campaignEyebrowSq },
      cTitle: { en: c.campaignTitleEn, sq: c.campaignTitleSq },
      cText: { en: c.campaignTextEn, sq: c.campaignTextSq },
      cCta: { en: c.campaignCtaLabelEn, sq: c.campaignCtaLabelSq },
    },
  };
}

/** Current top picks in their home-page order (same order the shop uses). */
function pickOrder(products: ProductListItem[]): string[] {
  return products
    .filter((p) => p.isTrending)
    .sort((a, b) => (a.trendingOrder ?? 1e9) - (b.trendingOrder ?? 1e9))
    .map((p) => p.id);
}

function menuOf(categories: Category[]): Menu {
  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    order: sorted.map((c) => c.id),
    hidden: sorted.filter((c) => c.showInMenu === false && !c.isFeatured).map((c) => c.id),
    featuredId: sorted.find((c) => c.isFeatured)?.id ?? null,
  };
}

/** Second Sunday of May, this year or next if it has passed. */
function secondSundayOfMay(now: Date): Date {
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const d = new Date(y, 4, 1);
    d.setDate(1 + ((7 - d.getDay()) % 7) + 7);
    if (d.getTime() > now.getTime()) return d;
  }
  return new Date(now.getFullYear() + 1, 4, 14);
}

/** Links are compared with the dropdown options, which encode the category name. */
function sameLink(v: string): string {
  return v.replace(/([?&]category=)([^&#]*)/, (_m, k: string, name: string) => {
    try {
      return k + encodeURIComponent(decodeURIComponent(name));
    } catch {
      return k + name;
    }
  });
}
