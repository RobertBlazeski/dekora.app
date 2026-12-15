import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { Category, HomepageContent, ProductListItem, ShopSettings, UpdateHomepageContentRequest, resolveAssetUrl } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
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
  /** English / Albanian, filled in on save; the owner can correct them. */
  tr: Record<TrField, { en: string | null; sq: string | null }>;
}

type TrField = 'title' | 'sub' | 'cta' | 'promoText';

type Section = 'sale' | 'personal' | 'strip' | 'banner' | 'hero' | 'picks' | 'tiles';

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
  imports: [FormsModule, DatePipe, NgTemplateOutlet, ImageCropper, EmText],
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

  private savedJson = '';
  private readonly json = computed(() => JSON.stringify([this.banner(), this.settings(), this.picks()]));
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
    return Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');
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

  /** Scrolls the editor to a section (from a tap on the preview) and makes it glow briefly. */
  protected goTo(s: Section): void {
    this.previewOpen.set(false);
    this.focus.set(s);
    const el = this.host.nativeElement.querySelector(`#sec-${s}`) as HTMLElement | null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el?.classList.remove('flash');
    void el?.offsetWidth;
    el?.classList.add('flash');
  }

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
      { label: "Ends on Valentine's (14 Feb)", value: iso(vday) },
      { label: 'Ends in 1 week', value: iso(new Date(t.getTime() + 7 * DAY)) },
      { label: 'Ends in 2 weeks', value: iso(new Date(t.getTime() + 14 * DAY)) },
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
    const d = kind === 'tonight' ? new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59) : new Date(this.endPresets()[0].value + 'T23:59');
    if (kind === 'vday') d.setDate(d.getDate() - 2); // order by the 12th for Valentine's delivery
    this.patchBanner({ promoEndsAt: d.toISOString() });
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
  protected tileCandidates(c: Category): ProductListItem[] {
    return this.products().filter((p) => p.categories.includes(c.name) && p.primaryImageUrl);
  }
  protected pickTile(c: Category, p: ProductListItem | null): void {
    this.categoriesApi.setShowcase(c.id, p?.id ?? null).subscribe({
      next: (updated) => {
        this.categories.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.tileOpen.set(null);
        this.flash(p ? `Photo for “${c.name}” saved` : `“${c.name}” uses a plain tile now`);
      },
      error: () => this.flash('Could not save that photo. Try again.'),
    });
  }

  // ---------- save ----------
  protected discard(): void {
    const c = this.loadedContent;
    if (!c) return;
    const saved = JSON.parse(this.savedJson) as [Banner, ShopSettings, string[]];
    this.banner.set(saved[0]);
    this.settings.set(saved[1]);
    this.picks.set(saved[2]);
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
    };
    // Sale name: same rule.
    const saved = JSON.parse(this.savedJson || '[null,null,[]]') as [Banner, ShopSettings | null, string[]];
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
    }).subscribe({
      next: ({ content, settings }) => {
        this.loadedContent = content;
        this.banner.set(fromContent(content));
        this.settings.set(settings);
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
    tr: { title: none, sub: none, cta: none, promoText: none },
  };
}

function fromContent(c: HomepageContent): Banner {
  return {
    title: c.bannerTitle ?? '',
    sub: c.bannerSubtitle ?? '',
    cta: c.bannerCtaLabel ?? '',
    ctaLink: c.bannerCtaLink ?? '/shop',
    imageUrl: c.bannerImageUrl,
    promoOn: c.promoBannerEnabled,
    promoText: c.promoBannerText ?? '',
    promoLink: c.promoBannerLink ?? '',
    promoEndsAt: c.promoBannerEndsAt,
    featuredId: c.featuredProduct?.id ?? null,
    tr: {
      title: { en: c.bannerTitleEn, sq: c.bannerTitleSq },
      sub: { en: c.bannerSubtitleEn, sq: c.bannerSubtitleSq },
      cta: { en: c.bannerCtaLabelEn, sq: c.bannerCtaLabelSq },
      promoText: { en: c.promoBannerTextEn, sq: c.promoBannerTextSq },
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
