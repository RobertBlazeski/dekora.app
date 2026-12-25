import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Category, ProductListItem, resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { CategoryIconButton } from '../../components/icon-picker/category-icon-button';
import { IconChoice } from '../../components/icon-picker/icon-choice';
import { CategoriesApi } from '../../core/api/categories.api';
import { ProductsApi } from '../../core/api/products.api';

type Filter = 'all' | 'soldout' | 'top' | 'featured' | 'sale' | string;

/** Products (prototype AdminProductsDesk.dc.html): category manager, filters, product grid. */
@Component({
  selector: 'app-products',
  imports: [FormsModule, RouterLink, CategoryIconButton, IconChoice],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class Products {
  private readonly api = inject(ProductsApi);
  private readonly catsApi = inject(CategoriesApi);
  private readonly router = inject(Router);

  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly loaded = signal(false);
  protected readonly search = signal('');
  protected readonly filter = signal<Filter>('all');
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  // ---------- category manager ----------
  protected readonly manageOpen = signal(false);
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType));
  protected readonly occasions = computed(() => this.categories().filter((c) => !c.isProductType));
  protected readonly editing = signal<string | null>(null);
  protected readonly editName = signal('');
  protected readonly editType = signal(false);
  protected readonly adding = signal<'type' | 'occasion' | null>(null);
  protected readonly newName = signal('');
  /** null = automatic. */
  protected readonly newIcon = signal<string | null>(null);
  protected readonly catBusy = signal(false);
  protected readonly confirmCatDelete = signal<string | null>(null);

  protected readonly visible = computed(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.filter();
    return this.products().filter((p) => {
      if (f === 'soldout' && !p.soldOut) return false;
      if (f === 'top' && !p.isTrending) return false;
      if (f === 'featured' && !p.isFeatured) return false;
      if (f === 'sale' && !p.isDiscounted) return false;
      if (!['all', 'soldout', 'top', 'featured', 'sale'].includes(f) && !p.categories.includes(f)) return false;
      if (q && ![p.name, p.nameEn ?? '', p.nameSq ?? ''].some((n) => n.toLowerCase().includes(q))) return false;
      return true;
    });
  });
  protected readonly counts = computed(() => ({
    soldout: this.products().filter((p) => p.soldOut).length,
    top: this.products().filter((p) => p.isTrending).length,
    sale: this.products().filter((p) => p.isDiscounted).length,
  }));

  constructor() {
    this.reload();
    this.loadCats();
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    if (query.get('categories')) this.manageOpen.set(true);
    if (query.get('new')) this.router.navigate(['/products/new']);
  }

  private reload(): void {
    this.api.getAll().subscribe({
      next: (p) => {
        this.products.set(p);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }
  private loadCats(): void {
    this.catsApi.getAll().subscribe({ next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)), error: () => {} });
  }
  protected flash(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(null), 2600);
  }

  protected img(u: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, u);
  }
  protected den(n: number): string {
    return Math.round(n).toLocaleString('de-DE');
  }
  protected catLabel(p: ProductListItem): string {
    return p.categories.slice(0, 2).join(' · ');
  }

  // ---------- product actions ----------
  protected toggleSoldOut(p: ProductListItem): void {
    this.busy.set(p.id);
    this.api.setSoldOut(p.id, !p.soldOut).subscribe({
      next: () => {
        this.products.update((l) => l.map((x) => (x.id === p.id ? { ...x, soldOut: !p.soldOut } : x)));
        this.busy.set(null);
        this.flash(p.soldOut ? `“${p.name}” is back in stock` : `“${p.name}” marked sold out`);
      },
      error: () => this.busy.set(null),
    });
  }
  protected toggleTop(p: ProductListItem): void {
    const next = !p.isTrending;
    const order = next ? this.products().filter((x) => x.isTrending).length + 1 : null;
    this.api.setTrending(p.id, next, order).subscribe(() => {
      this.products.update((l) => l.map((x) => (x.id === p.id ? { ...x, isTrending: next } : x)));
      this.flash(next ? `★ “${p.name}” is a top pick` : `“${p.name}” removed from top picks`);
    });
  }
  protected duplicate(p: ProductListItem): void {
    this.router.navigate(['/products/new'], { queryParams: { copy: p.id } });
  }
  protected remove(p: ProductListItem): void {
    this.api.delete(p.id).subscribe(() => {
      this.confirmDelete.set(null);
      this.products.update((l) => l.filter((x) => x.id !== p.id));
      this.flash(`“${p.name}” deleted`);
    });
  }

  // ---------- categories ----------
  protected startEdit(c: Category): void {
    this.adding.set(null);
    this.editing.set(c.id);
    this.editName.set(c.name);
    this.editType.set(c.isProductType);
  }
  protected saveEdit(c: Category): void {
    const name = this.editName().trim();
    if (!name) return;
    this.catBusy.set(true);
    this.catsApi.update(c.id, { name, nameEn: name === c.name ? c.nameEn : null, nameSq: name === c.name ? c.nameSq : null, isProductType: this.editType() }).subscribe({
      next: () => {
        this.catBusy.set(false);
        this.editing.set(null);
        this.loadCats();
        this.reload();
        this.flash(`Saved “${name}” — EN and AL translated`);
      },
      error: () => this.catBusy.set(false),
    });
  }
  protected startAdd(kind: 'type' | 'occasion'): void {
    this.editing.set(null);
    this.newName.set('');
    this.newIcon.set(null);
    this.adding.set(kind);
  }
  protected add(): void {
    const name = this.newName().trim();
    const kind = this.adding();
    if (!name || !kind) return;
    this.catBusy.set(true);
    this.catsApi.create({ name, isProductType: kind === 'type', icon: this.newIcon() }).subscribe({
      next: (c) => {
        this.catBusy.set(false);
        this.adding.set(null);
        this.loadCats();
        this.flash(`Category “${c.name}” created${c.nameEn ? ' and translated' : ''}`);
      },
      error: () => this.catBusy.set(false),
    });
  }
  /** The icon picker has already saved it. */
  protected onIcon(c: Category, icon: string | null): void {
    this.categories.update((l) => l.map((x) => (x.id === c.id ? { ...x, icon } : x)));
  }
  protected removeCat(c: Category): void {
    this.catsApi.delete(c.id).subscribe(() => {
      this.confirmCatDelete.set(null);
      this.loadCats();
      this.reload();
      this.flash(`Category “${c.name}” deleted`);
    });
  }
  // ---------- "First shown" per category ----------
  protected readonly pinsFor = signal<Category | null>(null);
  protected readonly pinsDraft = signal<string[]>([]);
  protected readonly pinsChoices = computed(() => {
    const c = this.pinsFor();
    if (!c) return [];
    const draft = this.pinsDraft();
    return this.products()
      .filter((p) => p.categories.includes(c.name) && !p.soldOut)
      .sort((a, b) => (draft.indexOf(a.id) + 1 || 99) - (draft.indexOf(b.id) + 1 || 99));
  });
  protected openPins(c: Category): void {
    this.pinsDraft.set([...(c.pinnedProductIds ?? [])]);
    this.pinsFor.set(c);
  }
  protected togglePin(id: string): void {
    this.pinsDraft.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 5 ? l : [...l, id]));
  }
  protected savePins(c: Category): void {
    this.catBusy.set(true);
    this.catsApi.setPins(c.id, this.pinsDraft()).subscribe({
      next: () => {
        this.catBusy.set(false);
        this.pinsFor.set(null);
        this.loadCats();
        this.flash(`Saved what ${c.name} shows first`);
      },
      error: () => this.catBusy.set(false),
    });
  }

  protected countIn(c: Category): number {
    return this.products().filter((p) => p.categories.includes(c.name)).length;
  }
}
