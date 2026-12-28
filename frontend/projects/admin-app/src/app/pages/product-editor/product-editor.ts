import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthoringHints, COLOUR_FAMILIES, Category, CustomSizeStep, PALETTE_COLOURS, ProductDetail, ProductListItem, SavedColor, ShopSettings, UpsertProductRequest, customPrice, resolveAssetUrl, roundSalePrice, salePrice } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { ImageCropper } from '../../components/image-cropper/image-cropper';
import { BoxFill, BoxLookEditor, BoxStyle } from '../../components/box-look/box-look-editor';
import { IconChoice } from '../../components/icon-picker/icon-choice';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { SavedColorsApi } from '../../core/api/saved-colors.api';
import { UploadsApi } from '../../core/api/uploads.api';
import { ShopSettingsApi } from '../../core/api/shop-settings.api';

interface Photo {
  url: string;
  colorTag: string | null;
}
interface SizeRow {
  name: string;
  description: string;
  price: number | null;
  sale: number | null;
  /** The shop-wide sale skips this size. */
  noShopSale: boolean;
  /** Roses in this size (empty when it isn't a rose gift). */
  roses: number | null;
  /** What the drawing of this size shows; null until the drawing is switched on. */
  box: BoxFill | null;
}
interface Colour {
  name: string;
  hexValue: string;
  soldOut: boolean;
}
interface Group {
  name: string;
  colors: Colour[];
}
interface Extra {
  name: string;
  nameEn: string | null;
  nameSq: string | null;
  price: number | null;
  customTextEnabled: boolean;
}

const STEPS = ['Photos & name', 'Category', 'Price & sizes', 'Colours', 'Personal touches', 'Check & publish'];

const QUICK_GROUPS = ['Рози', 'Хартија', 'Лента', 'Кутија', 'Балони'];

const rgb = (h: string) => {
  const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** CIE Lab, so "nearest colour" matches how eyes see it (hue matters more than raw RGB). */
const lab = (h: string) => {
  const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = rgb(h).map(lin);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047);
  const y = f(r * 0.2126 + g * 0.7152 + b * 0.0722);
  const z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
/** Colour difference (ΔE): under ~10 reads as the same colour. */
const dist = (a: string, b: string) => {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
};
type AddonMode = 'auto' | 'first' | 'never';

const boxAt = (p: ProductDetail, name: string): BoxFill | null => {
  const s = p.boxLook?.sizes.find((x) => x.name === name);
  return s ? { r: s.r, s: s.s, cells: s.cells ?? null } : p.boxLook ? { r: 0, s: 0, cells: null } : null;
};

/** Add / edit product (prototype AdminProduct.dc.html): six steps instead of one long form. */
@Component({
  selector: 'app-product-editor',
  imports: [FormsModule, RouterLink, ImageCropper, IconChoice, BoxLookEditor],
  templateUrl: './product-editor.html',
  styleUrl: './product-editor.scss',
})
export class ProductEditor {
  private readonly api = inject(ProductsApi);
  private readonly catsApi = inject(CategoriesApi);
  private readonly colorsApi = inject(SavedColorsApi);
  private readonly uploads = inject(UploadsApi);
  private readonly router = inject(Router);
  protected readonly route = inject(ActivatedRoute);
  private readonly settingsApi = inject(ShopSettingsApi);

  /** The shop-wide sale (Storefront), to show what customers will really pay while typing a price. */
  protected readonly shopSettings = signal<ShopSettings | null>(null);
  protected readonly shopSale = computed(() => {
    const s = this.shopSettings();
    if (!s?.saleEnabled || !s.salePercent) return null;
    const now = Date.now();
    if (s.saleStartsAt && Date.parse(s.saleStartsAt) > now) return null;
    if (s.saleEndsAt && Date.parse(s.saleEndsAt) <= now) return null;
    const cats = s.saleCategories ?? [];
    const applies = !cats.length || [...this.picked()].some((c) => cats.includes(c));
    return applies ? { percent: s.salePercent, name: s.saleName || 'Shop sale' } : null;
  });
  /** What a customer pays for this price: the better of its own sale and the shop sale. */
  protected finalPrice(regular: number | null, own: number | null, skipShopSale = false): number | null {
    if (!regular) return null;
    let best = own && own > 0 && own < regular ? own : regular;
    const sale = this.shopSale();
    if (sale && !skipShopSale) best = Math.min(best, salePrice(regular, sale.percent));
    return best;
  }

  // ---------- unsaved changes ----------
  /** The form as saved last (or as loaded); anything else = unsaved changes. */
  private saved = signal<string | null>(null);
  protected readonly dirty = computed(() => {
    const now = JSON.stringify(this.buildRequest());
    const was = this.saved();
    return was !== null && now !== was;
  });
  /** Set while the "leave without saving?" box is open; resolves the navigation. */
  protected readonly leaveAsk = signal<((leave: boolean) => void) | null>(null);
  /** Called by the route guard (back swipe, a link, Exit). */
  canLeave(): boolean | Promise<boolean> {
    if (!this.dirty() || this.saving()) return true;
    return new Promise<boolean>((resolve) => this.leaveAsk.set((leave) => {
      this.leaveAsk.set(null);
      resolve(leave);
    }));
  }
  protected exit(): void {
    this.router.navigate(['/products']);
  }

  protected readonly steps = STEPS;
  protected readonly families = COLOUR_FAMILIES;
  protected readonly quickGroups = QUICK_GROUPS;
  protected readonly step = signal(0);
  protected readonly maxReached = signal(0);
  protected readonly id = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly live = signal<{ id: string; name: string; image: string | null; price: string } | null>(null);
  protected readonly toast = signal<string | null>(null);
  protected readonly confetti = Array.from({ length: 26 }, (_, i) => ({
    left: (i * 37) % 100 + '%',
    delay: (i % 7) * 0.06 + 's',
    r: ((i * 53) % 360) - 180 + 'deg',
    color: ['#8E1330', '#C9A36A', '#F3E3DE', '#B12446'][i % 4],
    w: 6 + (i % 3) * 2,
  }));

  // ---------- step 1 ----------
  protected readonly photos = signal<Photo[]>([]);
  protected readonly cropQueue = signal<File[]>([]);
  protected readonly cropping = computed(() => this.cropQueue()[0] ?? null);
  protected readonly uploading = signal(0);
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly nameEn = signal<string | null>(null);
  protected readonly nameSq = signal<string | null>(null);
  protected readonly descEn = signal<string | null>(null);
  protected readonly descSq = signal<string | null>(null);
  protected readonly manual = signal({ nameEn: false, nameSq: false, descEn: false, descSq: false });
  protected readonly editTranslations = signal(false);
  protected readonly tagList = signal<string[]>([]);
  protected readonly tagDraft = signal('');
  protected readonly hints = signal<AuthoringHints>({ colourGroups: [], tags: [] });
  /** Words used on other products, not on this one yet: one tap adds them. */
  protected readonly tagSuggestions = computed(() => {
    const have = new Set(this.tagList().map((t) => t.toLowerCase()));
    return this.hints().tags.filter((t) => !have.has(t.tag.toLowerCase())).slice(0, 8).map((t) => t.tag);
  });
  private original = { name: '', description: '' };

  // ---------- step 2 ----------
  protected readonly categories = signal<Category[]>([]);
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType));
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));
  protected readonly picked = signal<Set<string>>(new Set());
  protected readonly newCat = signal<{ kind: 'type' | 'occasion'; name: string } | null>(null);
  /** The new category's icon; null = automatic. */
  protected readonly newCatIcon = signal<string | null>(null);
  protected readonly catBusy = signal(false);
  private showcase: string[] = [];

  // ---------- step 3 ----------
  protected readonly sizesEnabled = signal(false);
  protected readonly price = signal<number | null>(null);
  /** Main colour: the owner's choice (null = read from the name) and what the name gives. */
  protected readonly tone = signal<string | null>(null);
  protected readonly autoTone = signal<string | null>(null);
  private keptTraits: { hasRoses: boolean | null; hasBear: boolean | null; hasSweets: boolean | null } = { hasRoses: null, hasBear: null, hasSweets: null };
  protected readonly tones = [
    { key: 'red', label: 'Red', hex: '#B3122E' },
    { key: 'pink', label: 'Pink', hex: '#E7A1B4' },
    { key: 'purple', label: 'Purple', hex: '#8A5FB0' },
    { key: 'blue', label: 'Blue', hex: '#6C93C9' },
    { key: 'gold', label: 'Gold', hex: '#D4A64A' },
    { key: 'cream', label: 'Cream', hex: '#F3E7D3' },
    { key: 'beige', label: 'Beige', hex: '#D9BFA0' },
    { key: 'brown', label: 'Brown', hex: '#7A4E35' },
  ];
  protected readonly toneLabel = (k: string | null) => this.tones.find((t) => t.key === k)?.label ?? 'not sure';
  /** The product's own rose colour, for the drawing. */
  protected readonly boxTone = computed(() => this.tone() ?? this.autoTone());
  /** The drawing of the box; null = off. */
  protected readonly boxLook = signal<BoxStyle | null>(null);
  protected readonly sizes = signal<SizeRow[]>([{ name: 'Мал', description: '', price: null, sale: null, noShopSale: false, roses: null, box: null }]);
  protected readonly calcEnabled = signal(false);
  protected readonly calcUnitPrice = signal<number | null>(null);
  protected readonly calcUnitLabel = signal('рози');
  protected readonly calcBaseFee = signal<number | null>(null);
  /** Wrapping/material fee that grows with the amount (empty = the one fixed fee above). */
  protected readonly calcSteps = signal<{ upTo: number | null; fee: number | null }[]>([]);
  protected readonly calcMin = signal<number | null>(null);
  protected readonly calcMax = signal<number | null>(null);
  protected readonly saleEnabled = signal(false);
  protected readonly saleKind = signal<'percent' | 'price'>('percent');
  protected readonly saleValue = signal<number | null>(null);

  // ---------- step 4 ----------
  protected readonly groups = signal<Group[]>([]);
  protected readonly gallery = signal<SavedColor[]>([]);
  protected readonly galleryFor = signal<number | null>(null);
  protected readonly newColorName = signal('');
  protected readonly newColorHex = signal('#8E1330');
  private newNameTyped = false;
  /** Group names to start from (names only; colours are picked by hand). */
  protected readonly groupNames = computed(() => {
    const seen = new Set<string>();
    return [...this.hints().colourGroups.map((h) => h.name), ...QUICK_GROUPS].filter((n) => {
      const k = n.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 8);
  });
  /** Every colour: Dekora's palette (same as the balloon designer) plus the owner's own, one per name. */
  protected readonly palette = computed(() => {
    const m = new Map<string, { name: string; hexValue: string }>();
    for (const c of PALETTE_COLOURS) m.set(c.name.toLowerCase(), c);
    for (const c of this.gallery()) if (!m.has(c.name.toLowerCase())) m.set(c.name.toLowerCase(), { name: c.name, hexValue: c.hexValue });
    for (const g of this.hints().colourGroups) for (const c of g.colors) if (!m.has(c.name.toLowerCase())) m.set(c.name.toLowerCase(), c);
    return [...m.values()];
  });
  /** The owner's colours that aren't in Dekora's palette (older products, custom shades). */
  protected readonly ownColours = computed(() => this.palette().slice(PALETTE_COLOURS.length));

  // ---------- step 5 ----------
  protected readonly customText = signal(false);
  /** Where the customer's lettering goes; null = not chosen yet (suggested from the category). */
  protected readonly lettering = signal<'ribbon' | 'balloon' | 'none' | null>(null);
  protected readonly cardEnabled = signal(true);
  protected readonly suggestedLettering = computed<'ribbon' | 'balloon'>(() =>
    [...this.picked(), this.name()].some((n) => /балон|balloon|balon/i.test(n)) ? 'balloon' : 'ribbon',
  );
  protected readonly letteringEffective = computed(() => this.lettering() ?? this.suggestedLettering());
  protected readonly extras = signal<Extra[]>([]);

  // ---------- step 6 ----------
  protected readonly soldOut = signal(false);
  protected readonly topPick = signal(false);
  protected readonly featured = signal(false);
  private originalFlags = { top: false, featured: false };
  /** Small gift offered in "Complete the gift" (teddy, chocolates, a card...). */
  protected readonly isAddon = signal(false);
  /** Add-ons shown first with this product, in order (max 6). Empty = the shop orders them. */
  protected readonly pinned = signal<string[]>([]);
  /** Add-ons never offered with this product (e.g. no teddy next to a box with a teddy inside). */
  protected readonly excluded = signal<string[]>([]);
  protected readonly allProducts = signal<ProductListItem[]>([]);
  protected readonly extrasOpen = signal(false);
  /** Every add-on in the shop, plus anything already chosen for this product (cheapest first). */
  protected readonly addonRows = computed(() => {
    const chosen = new Set([...this.pinned(), ...this.excluded()]);
    return this.allProducts()
      .filter((p) => p.id !== this.id() && (p.isAddon || chosen.has(p.id)))
      .sort((a, b) => a.lowestPrice - b.lowestPrice);
  });
  protected readonly extrasSummary = computed(() => {
    const f = this.pinned().length;
    const n = this.excluded().length;
    if (!f && !n) return 'Automatic: the shop picks the best fit';
    return [f ? `${f} shown first` : '', n ? `${n} never` : ''].filter(Boolean).join(' · ') + ' · the rest automatic';
  });
  // ---------- derived ----------
  protected readonly isEdit = computed(() => !!this.id());
  protected readonly progress = computed(() => ((this.step() + 1) / STEPS.length) * 100);
  protected readonly mainPhoto = computed(() => this.img(this.photos()[0]?.url ?? null));
  protected readonly basePrice = computed(() => {
    if (this.sizesEnabled()) {
      const prices = this.sizes().map((s) => s.price ?? 0).filter((p) => p > 0);
      return prices.length ? Math.min(...prices) : 0;
    }
    return this.price() ?? 0;
  });
  protected readonly saleFor = (p: number | null): number | null => {
    if (!this.saleEnabled() || !p) return null;
    const v = this.saleValue() ?? 0;
    if (this.saleKind() === 'percent') return v > 0 && v < 100 ? salePrice(p, v) : null;
    return v > 0 && v < p ? v : null;
  };
  protected readonly displayPrice = computed(() => {
    if (this.sizesEnabled()) {
      const rows = this.sizes().filter((s) => (s.price ?? 0) > 0);
      if (!rows.length) return null;
      const finals = rows.map((s) => this.finalPrice(s.price, s.sale ?? this.saleFor(s.price), s.noShopSale) ?? 0);
      return { now: Math.min(...finals), was: null as number | null, from: true };
    }
    if (this.calcEnabled()) {
      const u = this.calcUnitPrice() ?? 0;
      if (!u) return null;
      const n = Math.max(1, this.calcMin() ?? 1);
      return { now: customPrice(n, u, this.cleanSteps(), this.calcBaseFee()), was: null as number | null, from: true };
    }
    const p = this.price() ?? 0;
    if (!p) return null;
    const s = this.finalPrice(p, this.saleFor(p));
    return { now: s ?? p, was: s && s < p ? p : null, from: false };
  });
  protected readonly stepError = computed(() => {
    switch (this.step()) {
      case 0:
        return this.name().trim() ? null : 'Give the product a name to continue.';
      case 1:
        return this.picked().size ? null : 'Pick at least one category.';
      case 2:
        if (this.sizesEnabled() && !this.sizes().some((s) => s.name.trim() && (s.price ?? 0) > 0)) return 'Add at least one size with a price.';
        if (this.calcEnabled() && !((this.calcUnitPrice() ?? 0) > 0)) return 'Add the price per piece.';
        if (this.calcEnabled() && (this.calcMax() ?? 0) > 0 && (this.calcMax() ?? 0) < (this.calcMin() ?? 1)) return 'The largest amount must be bigger than the smallest.';
        if (this.sizesEnabled() || this.calcEnabled()) return null;
        return (this.price() ?? 0) > 0 ? null : 'Add a price.';
      default:
        return null;
    }
  });
  protected addonMode(id: string): AddonMode {
    return this.pinned().includes(id) ? 'first' : this.excluded().includes(id) ? 'never' : 'auto';
  }
  protected setAddonMode(id: string, mode: AddonMode): void {
    this.pinned.update((l) => l.filter((x) => x !== id));
    this.excluded.update((l) => l.filter((x) => x !== id));
    if (mode === 'first') {
      if (this.pinned().length >= 6) {
        this.flash('Up to 6 can be shown first.');
        return;
      }
      this.pinned.update((l) => [...l, id]);
    }
    if (mode === 'never') this.excluded.update((l) => [...l, id]);
  }

  constructor() {
    this.catsApi.getAll().subscribe({ next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)), error: () => {} });
    this.colorsApi.getAll().subscribe({ next: (c) => this.gallery.set(c), error: () => {} });
    this.api.getAll().subscribe({ next: (p) => this.allProducts.set(p), error: () => {} });
    this.api.getAuthoringHints().subscribe({ next: (h) => this.hints.set(h), error: () => {} });
    this.settingsApi.get().subscribe({ next: (s) => this.shopSettings.set(s), error: () => {} });
    // Closing the tab or reloading with unsaved changes: the browser asks first.
    const onUnload = (e: BeforeUnloadEvent) => {
      if (this.dirty()) e.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', onUnload));
    const id = this.route.snapshot.paramMap.get('id');
    const copy = this.route.snapshot.queryParamMap.get('copy');
    if (id && id !== 'new') {
      this.id.set(id);
      this.load(id, false);
    } else if (copy) {
      this.load(copy, true);
    } else {
      this.markSaved();
    }
  }

  private markSaved(): void {
    this.saved.set(JSON.stringify(this.buildRequest()));
  }

  private load(id: string, asCopy: boolean): void {
    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: (p) => {
        this.fill(p, asCopy);
        this.loading.set(false);
        // A copy ("Add similar") can jump straight to any step: everything is filled in.
        this.maxReached.set(STEPS.length - 1);
        this.markSaved();
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load this product.');
      },
    });
  }

  private fill(p: ProductDetail, asCopy: boolean): void {
    // "Add similar": everything copied except the photos (each product has its own).
    this.photos.set(asCopy ? [] : p.images.map((i) => ({ url: i.url, colorTag: i.colorTag })));
    this.name.set(p.name);
    this.description.set(p.description);
    this.original = { name: p.name, description: p.description };
    this.nameEn.set(asCopy ? null : p.nameEn);
    this.nameSq.set(asCopy ? null : p.nameSq);
    this.descEn.set(p.descriptionEn);
    this.descSq.set(p.descriptionSq);
    this.tagList.set([...p.tags]);
    this.picked.set(new Set(p.categories));
    this.showcase = asCopy ? [] : p.showcaseCategories;
    this.sizesEnabled.set(p.sizesEnabled);
    this.price.set(p.basePrice);
    if (p.sizes.length) this.sizes.set(p.sizes.map((s) => ({ name: s.name, description: s.description ?? '', price: s.price, sale: s.ownDiscountedPrice ?? s.discountedPrice, noShopSale: !!s.noShopSale, roses: s.roseCount ?? null, box: boxAt(p, s.name) })));
    this.tone.set(p.traits?.colorFamily ?? null);
    this.autoTone.set(p.traits?.autoColorFamily ?? null);
    this.keptTraits = { hasRoses: p.traits?.hasRoses ?? null, hasBear: p.traits?.hasBear ?? null, hasSweets: p.traits?.hasSweets ?? null };
    this.boxLook.set(p.boxLook ? { shape: p.boxLook.shape, sweet: p.boxLook.sweet, pattern: p.boxLook.pattern, flip: p.boxLook.flip, box: p.boxLook.box, tone: p.boxLook.tone ?? null } : null);
    this.calcEnabled.set(p.customSizeEnabled);
    this.calcUnitPrice.set(p.customSizeUnitPrice);
    this.calcUnitLabel.set(p.customSizeUnitLabel ?? 'рози');
    this.calcBaseFee.set(p.customSizeBaseFee);
    this.calcSteps.set((p.customSizeSteps ?? []).map((s) => ({ upTo: s.upTo, fee: s.fee })));
    this.calcMin.set(p.customSizeMin ?? null);
    this.calcMax.set(p.customSizeMax ?? null);
    if (p.discountedPrice) {
      this.saleEnabled.set(true);
      this.saleKind.set('price');
      this.saleValue.set(p.discountedPrice);
    }
    this.groups.set(p.colorGroups.map((g) => ({ name: g.name, colors: g.colors.map((c) => ({ name: c.name, hexValue: c.hexValue, soldOut: c.soldOut })) })));
    this.customText.set(p.customTextEnabled);
    this.lettering.set(p.letteringType ?? null);
    this.cardEnabled.set(p.cardEnabled !== false);
    this.extras.set(p.extras.map((x) => ({ name: x.name, nameEn: x.nameEn, nameSq: x.nameSq, price: x.price, customTextEnabled: x.customTextEnabled })));
    this.soldOut.set(asCopy ? false : p.soldOut);
    this.topPick.set(asCopy ? false : p.isTrending);
    this.featured.set(asCopy ? false : p.isFeatured);
    this.originalFlags = { top: asCopy ? false : p.isTrending, featured: asCopy ? false : p.isFeatured };
    this.isAddon.set(!!p.isAddon);
    this.pinned.set(p.addonProductIds ?? []);
    this.excluded.set(p.addonExcludedIds ?? []);
  }

  protected readonly pickedText = computed(() => [...this.picked()].join(' · '));
  protected readonly coloursText = computed(() => this.groups().map((g) => `${g.name} (${g.colors.length})`).join(' · '));

  // ---------- helpers ----------
  protected img(u: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, u);
  }
  protected den(n: number | null | undefined): string {
    return Math.round(n ?? 0).toLocaleString('de-DE');
  }
  private flash(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(null), 2600);
  }
  private errorFor(i: number): string | null {
    if (i === 0) return this.name().trim() ? null : 'Give the product a name to continue.';
    if (i === 1) return this.picked().size ? null : 'Pick at least one category.';
    if (i === 2) {
      if (this.sizesEnabled()) return this.sizes().some((s) => s.name.trim() && (s.price ?? 0) > 0) ? null : 'Add at least one size with a price.';
      if (this.calcEnabled()) return (this.calcUnitPrice() ?? 0) > 0 ? null : 'Add the price per piece.';
      return (this.price() ?? 0) > 0 ? null : 'Add a price.';
    }
    return null;
  }

  // ---------- navigation ----------
  protected go(i: number): void {
    if (i > this.step()) {
      for (let s = this.step(); s < i; s++) {
        const e = this.errorFor(s);
        if (e) {
          this.step.set(s);
          this.error.set(e);
          return;
        }
      }
    }
    this.error.set(null);
    this.step.set(i);
    this.maxReached.update((m) => Math.max(m, i));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  protected next(): void {
    const e = this.errorFor(this.step());
    if (e) {
      this.error.set(e);
      return;
    }
    this.go(this.step() + 1);
  }
  protected back(): void {
    if (this.step() > 0) this.go(this.step() - 1);
  }

  // ---------- step 1: photos ----------
  protected onFiles(e: Event): void {
    const input = e.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length) this.cropQueue.update((q) => [...q, ...files]);
  }
  protected onCropped(blob: Blob): void {
    this.cropQueue.update((q) => q.slice(1));
    this.uploading.update((n) => n + 1);
    this.uploads.uploadImage(new File([blob], 'photo.jpg', { type: 'image/jpeg' })).subscribe({
      next: (r) => {
        this.photos.update((p) => [...p, { url: r.url, colorTag: null }]);
        this.uploading.update((n) => n - 1);
      },
      error: () => {
        this.uploading.update((n) => n - 1);
        this.flash('A photo failed to upload. Try again.');
      },
    });
  }
  protected onCropCancelled(): void {
    this.cropQueue.update((q) => q.slice(1));
  }
  protected recrop(i: number): void {
    const url = resolveAssetUrl(environment.apiUrl, this.photos()[i].url, null);
    if (!url) return;
    fetch(url)
      .then((r) => r.blob())
      .then((b) => {
        this.photos.update((p) => p.filter((_, j) => j !== i));
        this.cropQueue.update((q) => [new File([b], 'photo.jpg', { type: b.type || 'image/jpeg' }), ...q]);
      })
      .catch(() => this.flash('Could not open that photo for cropping.'));
  }
  protected movePhoto(i: number, d: -1 | 1): void {
    const p = [...this.photos()];
    const j = i + d;
    if (j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]];
    this.photos.set(p);
  }
  protected removePhoto(i: number): void {
    this.photos.update((p) => p.filter((_, j) => j !== i));
  }
  protected setPhotoColour(i: number, tag: string): void {
    this.photos.update((p) => p.map((x, j) => (j === i ? { ...x, colorTag: tag || null } : x)));
  }
  protected readonly allColourNames = computed(() => [...new Set(this.groups().flatMap((g) => g.colors.map((c) => c.name)))]);

  protected onName(v: string): void {
    this.name.set(v);
  }
  protected setTranslation(field: 'nameEn' | 'nameSq' | 'descEn' | 'descSq', v: string): void {
    ({ nameEn: this.nameEn, nameSq: this.nameSq, descEn: this.descEn, descSq: this.descSq })[field].set(v);
    this.manual.update((m) => ({ ...m, [field]: true }));
  }

  // ---------- search words ----------
  private splitTags(v: string): string[] {
    return v.split(',').map((t) => t.trim()).filter(Boolean);
  }
  protected addTags(v: string): void {
    const add = this.splitTags(v).filter((t) => !this.tagList().some((x) => x.toLowerCase() === t.toLowerCase()));
    if (add.length) this.tagList.update((l) => [...l, ...add]);
    this.tagDraft.set('');
  }
  protected onTagInput(v: string): void {
    // A comma finishes a word, like on a phone keyboard.
    if (v.includes(',')) this.addTags(v);
    else this.tagDraft.set(v);
  }
  protected onTagKey(e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      e.preventDefault();
      this.addTags(this.tagDraft());
    } else if (e.key === 'Backspace' && !this.tagDraft() && this.tagList().length) {
      this.tagList.update((l) => l.slice(0, -1));
    }
  }
  protected removeTag(t: string): void {
    this.tagList.update((l) => l.filter((x) => x !== t));
  }

  // ---------- step 2 ----------
  protected toggleCat(name: string): void {
    const s = new Set(this.picked());
    if (s.has(name)) s.delete(name);
    else s.add(name);
    this.picked.set(s);
    this.error.set(null);
  }
  protected createCat(): void {
    const n = this.newCat();
    if (!n || !n.name.trim()) return;
    this.catBusy.set(true);
    this.catsApi.create({ name: n.name.trim(), isProductType: n.kind === 'type', icon: this.newCatIcon() }).subscribe({
      next: (c) => {
        this.catBusy.set(false);
        this.newCat.set(null);
        this.categories.update((l) => (l.some((x) => x.id === c.id) ? l : [...l, c]));
        this.picked.update((s) => new Set(s).add(c.name));
        this.flash(`Category “${c.name}” created${c.nameEn ? ' and translated' : ''}`);
      },
      error: () => this.catBusy.set(false),
    });
  }

  // ---------- step 3 ----------
  protected addSize(): void {
    this.sizes.update((s) => [...s, { name: '', description: '', price: null, sale: null, noShopSale: false, roses: null, box: null }]);
  }
  protected updateSize(i: number, patch: Partial<SizeRow>): void {
    this.sizes.update((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  protected removeSize(i: number): void {
    this.sizes.update((s) => s.filter((_, j) => j !== i));
  }
  /** Three amounts the customer could pick, with what they'd pay (so the owner sees the steps work). */
  protected readonly calcExamples = computed(() => {
    const u = this.calcUnitPrice() ?? 0;
    if (!u) return [] as string[];
    const steps = this.cleanSteps();
    const min = Math.max(1, this.calcMin() ?? 1);
    const amounts = [...new Set([Math.max(min, 15), Math.max(min, 51), Math.max(min, 101)])];
    return amounts.map((n) => {
      const total = customPrice(n, u, steps, this.calcBaseFee());
      const fee = total - n * u;
      return `${n} ${this.calcUnitLabel() || 'pieces'} × ${this.den(u)}${fee ? ' + ' + this.den(fee) : ''} = ${this.den(total)} ден`;
    });
  });
  protected cleanSteps(): CustomSizeStep[] {
    return this.calcSteps()
      .filter((s) => (s.upTo ?? 0) > 0 && (s.fee ?? -1) >= 0)
      .map((s) => ({ upTo: s.upTo!, fee: s.fee! }))
      .sort((a, b) => a.upTo - b.upTo);
  }
  protected addStep(): void {
    const last = this.cleanSteps().at(-1);
    this.calcSteps.update((l) => [...l, { upTo: last ? last.upTo * 2 : 25, fee: last ? last.fee : this.calcBaseFee() ?? 150 }]);
  }
  protected updateStep(i: number, patch: Partial<{ upTo: number | null; fee: number | null }>): void {
    this.calcSteps.update((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  protected removeStep(i: number): void {
    this.calcSteps.update((l) => l.filter((_, j) => j !== i));
  }

  // ---------- step 4 ----------
  /** A new, empty group: the owner picks its colours from the palette. */
  protected addGroup(name: string): void {
    this.groups.update((g) => [...g, { name, colors: [] }]);
    this.galleryFor.set(this.groups().length - 1);
  }
  /** In the picker a colour is a toggle: tap to add, tap again to take it out. */
  protected toggleColour(i: number, name: string, hexValue: string): void {
    const k = this.groups()[i]?.colors.findIndex((c) => c.name.toLowerCase() === name.toLowerCase()) ?? -1;
    if (k >= 0) this.removeColour(i, k);
    else this.addColour(i, name, hexValue);
  }
  protected onPickHex(hex: string): void {
    this.newColorHex.set(hex);
    if (!this.newNameTyped) this.newColorName.set(this.nameFor(hex));
  }
  protected onNewName(v: string): void {
    this.newNameTyped = v.trim().length > 0;
    this.newColorName.set(v);
  }
  /** The nearest name: Dekora colours first, then the owner's own. */
  private nameFor(hex: string): string {
    const near = (list: [string, string][]) => list.reduce((best, c) => (dist(hex, c[1]) < dist(hex, best[1]) ? c : best));
    // Dekora's names first (same as the designer), then the owner's own colours.
    const std = near(PALETTE_COLOURS.map((c) => [c.name, c.hexValue] as [string, string]));
    if (dist(hex, std[1]) < 10) return std[0];
    const own = this.ownColours().map((c) => [c.name, c.hexValue] as [string, string]);
    if (own.length) {
      const o = near(own);
      if (dist(hex, o[1]) < 10) return o[0];
    }
    return this.uniqueName(std[0], hex);
  }
  /** Never reuse a saved name for a different shade (saving would repaint the saved one). */
  private uniqueName(name: string, hex: string): string {
    const taken = (n: string) => this.palette().some((c) => c.name.toLowerCase() === n.toLowerCase() && dist(c.hexValue, hex) >= 10);
    if (!taken(name)) return name;
    const [r, g, b] = rgb(hex);
    const saved = this.palette().find((c) => c.name.toLowerCase() === name.toLowerCase())!;
    const [r2, g2, b2] = rgb(saved.hexValue);
    const lighter = r + g + b > r2 + g2 + b2;
    const alt = (lighter ? 'Светло ' : 'Темно ') + name.toLowerCase();
    if (!taken(alt)) return alt;
    let i = 2;
    while (taken(`${name} ${i}`)) i++;
    return `${name} ${i}`;
  }
  protected renameGroup(i: number, name: string): void {
    this.groups.update((g) => g.map((x, j) => (j === i ? { ...x, name } : x)));
  }
  protected removeGroup(i: number): void {
    this.groups.update((g) => g.filter((_, j) => j !== i));
    this.galleryFor.set(null);
  }
  protected hasColour(i: number, name: string): boolean {
    return this.groups()[i]?.colors.some((c) => c.name.toLowerCase() === name.toLowerCase()) ?? false;
  }
  protected addColour(i: number, name: string, hexValue: string): void {
    if (this.hasColour(i, name)) return;
    this.groups.update((g) => g.map((x, j) => (j === i ? { ...x, colors: [...x.colors, { name, hexValue, soldOut: false }] } : x)));
  }
  protected toggleColourOut(i: number, k: number): void {
    this.groups.update((g) => g.map((x, j) => (j === i ? { ...x, colors: x.colors.map((c, m) => (m === k ? { ...c, soldOut: !c.soldOut } : c)) } : x)));
  }
  protected removeColour(i: number, k: number): void {
    this.groups.update((g) => g.map((x, j) => (j === i ? { ...x, colors: x.colors.filter((_, m) => m !== k) } : x)));
  }
  protected addNewColour(i: number): void {
    const hex = this.newColorHex();
    const typed = this.newColorName().trim();
    if (!typed) return;
    // Same name as a saved colour: if it's that colour, reuse it; if not, keep both apart.
    const same = this.palette().find((c) => c.name.toLowerCase() === typed.toLowerCase());
    if (same && dist(same.hexValue, hex) < 10) {
      this.addColour(i, same.name, same.hexValue);
      this.newColorName.set('');
      this.newNameTyped = false;
      return;
    }
    const name = same ? this.uniqueName(typed, hex) : typed;
    this.addColour(i, name, hex);
    this.colorsApi.save({ name, hexValue: hex }).subscribe({
      next: (c) => {
        this.gallery.update((g) => [...g, c]);
        this.flash(`“${name}” added and saved to the gallery`);
      },
      error: () => {},
    });
    this.newColorName.set('');
    this.newNameTyped = false;
  }

  // ---------- step 5 ----------
  protected addExtra(): void {
    this.extras.update((x) => [...x, { name: '', nameEn: null, nameSq: null, price: null, customTextEnabled: false }]);
  }
  protected updateExtra(i: number, patch: Partial<Extra>): void {
    // A renamed extra gets fresh automatic translations.
    this.extras.update((x) => x.map((e, j) => (j === i ? { ...e, ...patch, ...(patch.name !== undefined ? { nameEn: null, nameSq: null } : {}) } : e)));
  }
  protected removeExtra(i: number): void {
    this.extras.update((x) => x.filter((_, j) => j !== i));
  }

  // ---------- publish ----------
  protected publish(): void {
    const err = [0, 1, 2].map((i) => ({ i, e: this.errorFor(i) })).find((x) => x.e);
    if (err) {
      this.step.set(err.i);
      this.error.set(err.e);
      return;
    }
    const dup = this.allProducts().find((p) => p.id !== this.id() && p.name.trim().toLowerCase() === this.name().trim().toLowerCase());
    if (dup) {
      this.step.set(0);
      this.error.set(`"${dup.name}" already exists. Change the name a little (e.g. add the size or colour) so customers can tell them apart.`);
      return;
    }
    const req = this.buildRequest();
    this.saving.set(true);
    this.error.set(null);
    const id = this.id();
    (id ? this.api.update(id, req) : this.api.create(req)).subscribe({
      next: (p) => {
        const flags: Promise<unknown>[] = [];
        if (this.topPick() !== this.originalFlags.top) flags.push(new Promise((r) => this.api.setTrending(p.id, this.topPick(), this.topPick() ? 1 : null).subscribe({ next: r, error: r })));
        if (this.featured() !== this.originalFlags.featured) flags.push(new Promise((r) => this.api.setFeatured(p.id, this.featured()).subscribe({ next: r, error: r })));
        Promise.all(flags).then(() => {
          this.saving.set(false);
          this.id.set(p.id);
          this.fill(p, false);
          this.markSaved();
          this.live.set({ id: p.id, name: p.name, image: this.img(p.images[0]?.url ?? null), price: this.den(this.displayPrice()?.now ?? p.basePrice) });
        });
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(e?.error?.detail ?? e?.error?.title ?? 'Could not save. Check the steps and try again.');
      },
    });
  }
  /** The form as the API wants it (also used to notice unsaved changes). */
  private buildRequest(): UpsertProductRequest {
    // Translations the owner didn't type are re-generated on save when the Macedonian changed.
    const m = this.manual();
    const nameChanged = this.name().trim() !== this.original.name;
    const descChanged = this.description().trim() !== this.original.description;
    const keep = (v: string | null, manual: boolean, changed: boolean) => (manual ? v : changed ? null : v);

    const sizes = this.sizesEnabled()
      ? this.sizes()
          .filter((s) => s.name.trim() && (s.price ?? 0) > 0)
          .map((s) => ({ name: s.name.trim(), description: s.description.trim() || null, price: s.price!, discountedPrice: s.sale ?? this.saleFor(s.price), noShopSale: s.noShopSale, roseCount: s.roses && s.roses > 0 ? Math.round(s.roses) : null }))
      : [];
    return {
      name: this.name().trim(),
      nameEn: keep(this.nameEn(), m.nameEn, nameChanged),
      nameSq: keep(this.nameSq(), m.nameSq, nameChanged),
      description: this.description().trim(),
      descriptionEn: keep(this.descEn(), m.descEn, descChanged),
      descriptionSq: keep(this.descSq(), m.descSq, descChanged),
      basePrice: this.sizesEnabled() ? this.basePrice() : this.calcEnabled() ? (this.displayPrice()?.now ?? this.calcUnitPrice() ?? 0) : this.price() ?? 0,
      discountedPrice: this.sizesEnabled() || this.calcEnabled() ? null : this.saleFor(this.price()),
      categories: [...this.picked()],
      tags: [...this.tagList(), ...this.splitTags(this.tagDraft())].filter((t, i, a) => a.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i),
      showcaseCategories: this.showcase.filter((c) => this.picked().has(c)),
      soldOut: this.soldOut(),
      sizesEnabled: this.sizesEnabled(),
      customSizeEnabled: this.calcEnabled(),
      customSizeUnitPrice: this.calcEnabled() ? this.calcUnitPrice() : null,
      customSizeUnitLabel: this.calcEnabled() ? this.calcUnitLabel() : null,
      customSizeBaseFee: this.calcEnabled() ? this.calcBaseFee() : null,
      customSizeMin: this.calcEnabled() ? this.calcMin() || null : null,
      customSizeMax: this.calcEnabled() ? this.calcMax() || null : null,
      customSizeSteps: this.calcEnabled() ? this.cleanSteps() : [],
      extrasEnabled: this.extras().some((x) => x.name.trim()),
      customTextEnabled: this.customText(),
      letteringType: this.lettering() ?? this.suggestedLettering(),
      colorFamily: this.tone(),
      ...this.keptTraits,
      cardEnabled: this.cardEnabled(),
      isAddon: this.isAddon(),
      addonProductIds: this.isAddon() ? [] : this.pinned(),
      addonExcludedIds: this.excluded(),
      images: this.photos().map((p) => ({ url: p.url, colorTag: p.colorTag })),
      sizes,
      boxLook: this.boxLook() && this.sizesEnabled() ? { ...this.boxLook()!, sizes: this.sizes().filter((s) => s.name.trim() && s.box && s.box.r + s.box.s > 0).map((s) => ({ name: s.name.trim(), ...s.box! })) } : { shape: 'none' },
      colorGroups: this.groups()
        .filter((g) => g.name.trim() && g.colors.length)
        .map((g, i) => ({ name: g.name.trim(), sortOrder: i, colors: g.colors })),
      extras: this.extras()
        .filter((x) => x.name.trim())
        .map((x) => ({ name: x.name.trim(), nameEn: x.nameEn, nameSq: x.nameSq, price: x.price ?? 0, customTextEnabled: x.customTextEnabled })),
    };
  }

  protected shopUrl(id: string): string {
    return `${environment.shopUrl}/product/${id}`;
  }
  protected addAnother(): void {
    this.live.set(null);
    this.router.navigateByUrl('/products', { skipLocationChange: true }).then(() => this.router.navigate(['/products/new']));
  }
  /** A new product with everything from this one filled in; only the photos (and what differs) to change. */
  protected addSimilar(id = this.id()): void {
    if (!id) return;
    this.live.set(null);
    this.router.navigateByUrl('/products', { skipLocationChange: true }).then(() => this.router.navigate(['/products/new'], { queryParams: { copy: id } }));
  }
}
