import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Category, ProductDetail, ProductListItem, SavedColor, UpsertProductRequest, resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { ImageCropper } from '../../components/image-cropper/image-cropper';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';
import { SavedColorsApi } from '../../core/api/saved-colors.api';
import { UploadsApi } from '../../core/api/uploads.api';

interface Photo {
  url: string;
  colorTag: string | null;
}
interface SizeRow {
  name: string;
  description: string;
  price: number | null;
  sale: number | null;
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

/** Ready-made colour sets: one tap adds the whole palette to a group. */
const COLOUR_SETS: { name: string; colors: [string, string][] }[] = [
  { name: "Valentine's reds", colors: [['Бордо', '#6B0E24'], ['Црвена', '#B3122E'], ['Розева', '#E9C3BA'], ['Бела', '#F7F4EF']] },
  { name: 'Soft pastels', colors: [['Пудра', '#F2D3D3'], ['Лаванда', '#D9CDE8'], ['Нане', '#CFE6DA'], ['Крем', '#F4EBDD']] },
  { name: 'Gold & cream', colors: [['Злато', '#C9A36A'], ['Шампањ', '#E8D7B5'], ['Крем', '#F4EBDD'], ['Бела', '#F7F4EF']] },
  { name: 'Bright & playful', colors: [['Сина', '#8DB9E2'], ['Розева', '#F3B6C8'], ['Жолта', '#F6DD86'], ['Тиркизна', '#7FCFC6']] },
  { name: 'Classic neutrals', colors: [['Црна', '#2B1E21'], ['Бела', '#F7F4EF'], ['Сребрена', '#C8C6C4'], ['Крафт', '#C9A37A']] },
];
const QUICK_GROUPS = ['Рози', 'Хартија', 'Лента', 'Кутија', 'Балони'];

/** Add / edit product (prototype AdminProduct.dc.html): six steps instead of one long form. */
@Component({
  selector: 'app-product-editor',
  imports: [FormsModule, RouterLink, ImageCropper],
  templateUrl: './product-editor.html',
  styleUrl: './product-editor.scss',
})
export class ProductEditor {
  private readonly api = inject(ProductsApi);
  private readonly catsApi = inject(CategoriesApi);
  private readonly colorsApi = inject(SavedColorsApi);
  private readonly uploads = inject(UploadsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly steps = STEPS;
  protected readonly sets = COLOUR_SETS;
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
  protected readonly tags = signal('');
  private original = { name: '', description: '' };

  // ---------- step 2 ----------
  protected readonly categories = signal<Category[]>([]);
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType));
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));
  protected readonly picked = signal<Set<string>>(new Set());
  protected readonly newCat = signal<{ kind: 'type' | 'occasion'; name: string } | null>(null);
  protected readonly catBusy = signal(false);
  private showcase: string[] = [];

  // ---------- step 3 ----------
  protected readonly sizesEnabled = signal(false);
  protected readonly price = signal<number | null>(null);
  protected readonly sizes = signal<SizeRow[]>([{ name: 'Мал', description: '', price: null, sale: null }]);
  protected readonly calcEnabled = signal(false);
  protected readonly calcUnitPrice = signal<number | null>(null);
  protected readonly calcUnitLabel = signal('рози');
  protected readonly calcBaseFee = signal<number | null>(null);
  protected readonly saleEnabled = signal(false);
  protected readonly saleKind = signal<'percent' | 'price'>('percent');
  protected readonly saleValue = signal<number | null>(null);

  // ---------- step 4 ----------
  protected readonly groups = signal<Group[]>([]);
  protected readonly gallery = signal<SavedColor[]>([]);
  protected readonly galleryFor = signal<number | null>(null);
  protected readonly newColorName = signal('');
  protected readonly newColorHex = signal('#8E1330');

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
  protected readonly excludedItems = computed(() => {
    const byId = new Map(this.allProducts().map((p) => [p.id, p]));
    return this.excluded().map((id) => byId.get(id)).filter((p): p is ProductListItem => !!p);
  });
  protected readonly excludeOptions = computed(() => {
    const taken = new Set([...this.excluded(), ...this.pinned(), this.id() ?? '']);
    return this.allProducts().filter((p) => p.isAddon && !taken.has(p.id)).sort((a, b) => a.lowestPrice - b.lowestPrice);
  });
  protected readonly pinnedItems = computed(() => {
    const byId = new Map(this.allProducts().map((p) => [p.id, p]));
    return this.pinned().map((id) => byId.get(id)).filter((p): p is ProductListItem => !!p);
  });
  /** What can still be pinned: add-ons first, then everything else (cheapest first). */
  protected readonly pinOptions = computed(() => {
    const taken = new Set([...this.pinned(), this.id() ?? '']);
    const rest = this.allProducts().filter((p) => !taken.has(p.id));
    const sort = (a: ProductListItem, b: ProductListItem) => a.lowestPrice - b.lowestPrice;
    return { addons: rest.filter((p) => p.isAddon).sort(sort), others: rest.filter((p) => !p.isAddon).sort(sort) };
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
    if (this.saleKind() === 'percent') return v > 0 && v < 100 ? Math.round((p * (100 - v)) / 100 / 10) * 10 : null;
    return v > 0 && v < p ? v : null;
  };
  protected readonly displayPrice = computed(() => {
    if (this.sizesEnabled()) {
      const rows = this.sizes().filter((s) => (s.price ?? 0) > 0);
      if (!rows.length) return null;
      const finals = rows.map((s) => s.sale ?? this.saleFor(s.price) ?? s.price ?? 0);
      return { now: Math.min(...finals), was: null as number | null, from: true };
    }
    const p = this.price() ?? 0;
    if (!p) return null;
    const s = this.saleFor(p);
    return { now: s ?? p, was: s ? p : null, from: false };
  });
  protected readonly stepError = computed(() => {
    switch (this.step()) {
      case 0:
        return this.name().trim() ? null : 'Give the product a name to continue.';
      case 1:
        return this.picked().size ? null : 'Pick at least one category.';
      case 2:
        if (this.sizesEnabled()) return this.sizes().some((s) => s.name.trim() && (s.price ?? 0) > 0) ? null : 'Add at least one size with a price.';
        if (this.calcEnabled()) return (this.calcUnitPrice() ?? 0) > 0 ? null : 'Add the price per piece.';
        return (this.price() ?? 0) > 0 ? null : 'Add a price.';
      default:
        return null;
    }
  });
  protected pin(e: Event): void {
    const sel = e.target as HTMLSelectElement;
    const id = sel.value;
    sel.value = '';
    if (id && this.pinned().length < 6 && !this.pinned().includes(id)) this.pinned.update((l) => [...l, id]);
  }
  protected exclude(e: Event): void {
    const sel = e.target as HTMLSelectElement;
    const id = sel.value;
    sel.value = '';
    if (id && !this.excluded().includes(id)) this.excluded.update((l) => [...l, id]);
  }
  protected unexclude(id: string): void {
    this.excluded.update((l) => l.filter((x) => x !== id));
  }
  protected unpin(id: string): void {
    this.pinned.update((l) => l.filter((x) => x !== id));
  }
  protected movePin(i: number, d: -1 | 1): void {
    this.pinned.update((l) => {
      const n = [...l];
      const j = i + d;
      if (j < 0 || j >= n.length) return l;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  }

  constructor() {
    this.catsApi.getAll().subscribe({ next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)), error: () => {} });
    this.colorsApi.getAll().subscribe({ next: (c) => this.gallery.set(c), error: () => {} });
    this.api.getAll().subscribe({ next: (p) => this.allProducts.set(p), error: () => {} });
    const id = this.route.snapshot.paramMap.get('id');
    const copy = this.route.snapshot.queryParamMap.get('copy');
    if (id && id !== 'new') {
      this.id.set(id);
      this.load(id, false);
    } else if (copy) {
      this.load(copy, true);
    }
  }

  private load(id: string, asCopy: boolean): void {
    this.loading.set(true);
    this.api.getById(id).subscribe({
      next: (p) => {
        this.fill(p, asCopy);
        this.loading.set(false);
        if (!asCopy) this.maxReached.set(STEPS.length - 1);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load this product.');
      },
    });
  }

  private fill(p: ProductDetail, asCopy: boolean): void {
    this.photos.set(p.images.map((i) => ({ url: i.url, colorTag: i.colorTag })));
    this.name.set(asCopy ? `${p.name} (копија)` : p.name);
    this.description.set(p.description);
    this.original = { name: p.name, description: p.description };
    this.nameEn.set(asCopy ? null : p.nameEn);
    this.nameSq.set(asCopy ? null : p.nameSq);
    this.descEn.set(p.descriptionEn);
    this.descSq.set(p.descriptionSq);
    this.tags.set(p.tags.join(', '));
    this.picked.set(new Set(p.categories));
    this.showcase = asCopy ? [] : p.showcaseCategories;
    this.sizesEnabled.set(p.sizesEnabled);
    this.price.set(p.basePrice);
    if (p.sizes.length) this.sizes.set(p.sizes.map((s) => ({ name: s.name, description: s.description ?? '', price: s.price, sale: s.discountedPrice })));
    this.calcEnabled.set(p.customSizeEnabled);
    this.calcUnitPrice.set(p.customSizeUnitPrice);
    this.calcUnitLabel.set(p.customSizeUnitLabel ?? 'рози');
    this.calcBaseFee.set(p.customSizeBaseFee);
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
    return Math.round(n ?? 0).toLocaleString('en-US');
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
    const url = this.img(this.photos()[i].url);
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
    this.catsApi.create({ name: n.name.trim(), isProductType: n.kind === 'type' }).subscribe({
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
    this.sizes.update((s) => [...s, { name: '', description: '', price: null, sale: null }]);
  }
  protected updateSize(i: number, patch: Partial<SizeRow>): void {
    this.sizes.update((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  protected removeSize(i: number): void {
    this.sizes.update((s) => s.filter((_, j) => j !== i));
  }
  protected readonly calcExample = computed(() => {
    const u = this.calcUnitPrice() ?? 0;
    const f = this.calcBaseFee() ?? 0;
    return `10 ${this.calcUnitLabel() || 'pieces'} × ${this.den(u)}${f ? ' + ' + this.den(f) : ''} = ${this.den(10 * u + f)} ден`;
  });

  // ---------- step 4 ----------
  protected addGroup(name: string): void {
    this.groups.update((g) => [...g, { name, colors: [] }]);
    this.galleryFor.set(this.groups().length - 1);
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
  protected addSet(i: number, set: (typeof COLOUR_SETS)[number]): void {
    for (const [n, h] of set.colors) this.addColour(i, n, h);
    this.flash(`Added ${set.name}`);
  }
  protected toggleColourOut(i: number, k: number): void {
    this.groups.update((g) => g.map((x, j) => (j === i ? { ...x, colors: x.colors.map((c, m) => (m === k ? { ...c, soldOut: !c.soldOut } : c)) } : x)));
  }
  protected removeColour(i: number, k: number): void {
    this.groups.update((g) => g.map((x, j) => (j === i ? { ...x, colors: x.colors.filter((_, m) => m !== k) } : x)));
  }
  protected addNewColour(i: number): void {
    const name = this.newColorName().trim();
    if (!name) return;
    const hex = this.newColorHex();
    this.addColour(i, name, hex);
    this.colorsApi.save({ name, hexValue: hex }).subscribe({
      next: (c) => {
        this.gallery.update((g) => [...g, c]);
        this.flash(`“${name}” added and saved to the gallery`);
      },
      error: () => {},
    });
    this.newColorName.set('');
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
    // Translations the owner didn't type are re-generated on save when the Macedonian changed.
    const m = this.manual();
    const nameChanged = this.name().trim() !== this.original.name;
    const descChanged = this.description().trim() !== this.original.description;
    const keep = (v: string | null, manual: boolean, changed: boolean) => (manual ? v : changed ? null : v);

    const sizes = this.sizesEnabled()
      ? this.sizes()
          .filter((s) => s.name.trim() && (s.price ?? 0) > 0)
          .map((s) => ({ name: s.name.trim(), description: s.description.trim() || null, price: s.price!, discountedPrice: s.sale ?? this.saleFor(s.price) }))
      : [];
    const req: UpsertProductRequest = {
      name: this.name().trim(),
      nameEn: keep(this.nameEn(), m.nameEn, nameChanged),
      nameSq: keep(this.nameSq(), m.nameSq, nameChanged),
      description: this.description().trim(),
      descriptionEn: keep(this.descEn(), m.descEn, descChanged),
      descriptionSq: keep(this.descSq(), m.descSq, descChanged),
      basePrice: this.sizesEnabled() ? this.basePrice() : this.calcEnabled() ? this.calcUnitPrice() ?? 0 : this.price() ?? 0,
      discountedPrice: this.sizesEnabled() || this.calcEnabled() ? null : this.saleFor(this.price()),
      categories: [...this.picked()],
      tags: this.tags().split(',').map((t) => t.trim()).filter(Boolean),
      showcaseCategories: this.showcase.filter((c) => this.picked().has(c)),
      soldOut: this.soldOut(),
      sizesEnabled: this.sizesEnabled(),
      customSizeEnabled: this.calcEnabled(),
      customSizeUnitPrice: this.calcEnabled() ? this.calcUnitPrice() : null,
      customSizeUnitLabel: this.calcEnabled() ? this.calcUnitLabel() : null,
      customSizeBaseFee: this.calcEnabled() ? this.calcBaseFee() : null,
      extrasEnabled: this.extras().some((x) => x.name.trim()),
      customTextEnabled: this.customText(),
      letteringType: this.lettering() ?? this.suggestedLettering(),
      cardEnabled: this.cardEnabled(),
      isAddon: this.isAddon(),
      addonProductIds: this.isAddon() ? [] : this.pinned(),
      addonExcludedIds: this.excluded(),
      images: this.photos().map((p) => ({ url: p.url, colorTag: p.colorTag })),
      sizes,
      colorGroups: this.groups()
        .filter((g) => g.name.trim() && g.colors.length)
        .map((g, i) => ({ name: g.name.trim(), sortOrder: i, colors: g.colors })),
      extras: this.extras()
        .filter((x) => x.name.trim())
        .map((x) => ({ name: x.name.trim(), nameEn: x.nameEn, nameSq: x.nameSq, price: x.price ?? 0, customTextEnabled: x.customTextEnabled })),
    };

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
          this.live.set({ id: p.id, name: p.name, image: this.img(p.images[0]?.url ?? null), price: this.den(this.displayPrice()?.now ?? p.basePrice) });
        });
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(e?.error?.detail ?? e?.error?.title ?? 'Could not save. Check the steps and try again.');
      },
    });
  }
  protected shopUrl(id: string): string {
    return `${environment.shopUrl}/product/${id}`;
  }
  protected addAnother(): void {
    this.live.set(null);
    this.router.navigateByUrl('/products', { skipLocationChange: true }).then(() => this.router.navigate(['/products/new']));
  }
}
