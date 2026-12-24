import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Category, GiftSet, GiftSetAudience, ProductDetail, ProductListItem, resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { CategoriesApi } from '../../core/api/categories.api';
import { GiftSetsApi } from '../../core/api/gift-sets.api';
import { ProductsApi } from '../../core/api/products.api';

interface Row {
  id: string;
  size: string;
}
interface Form {
  id: string | null;
  name: string;
  description: string;
  audience: GiftSetAudience;
  occasion: string;
  active: boolean;
  rows: Row[];
}
const AUD: { key: GiftSetAudience; label: string }[] = [
  { key: 'her', label: 'For her' },
  { key: 'mom', label: 'For mum' },
  { key: 'kid', label: 'For a child' },
];

/** Ready-made sets ("Готови комплети"): what's in them, for whom, for which occasion, in what order.
 * The price is always the sum of the products; names and texts are translated on save. */
@Component({
  selector: 'app-gift-sets',
  imports: [FormsModule],
  templateUrl: './gift-sets.html',
  styleUrl: './gift-sets.scss',
})
export class GiftSetsPage {
  private readonly api = inject(GiftSetsApi);
  private readonly productsApi = inject(ProductsApi);
  protected readonly audiences = AUD;

  protected readonly sets = signal<GiftSet[]>([]);
  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly occasions = signal<Category[]>([]);
  protected readonly details = signal<Record<string, ProductDetail>>({});
  protected readonly form = signal<Form | null>(null);
  protected readonly search = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loaded = signal(false);

  protected readonly results = computed(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.form();
    const taken = new Set(f?.rows.map((r) => r.id) ?? []);
    return this.products()
      .filter((p) => !taken.has(p.id) && (!q || p.name.toLowerCase().includes(q)))
      .slice(0, q ? 12 : 8);
  });
  protected readonly formTotal = computed(() => (this.form()?.rows ?? []).reduce((n, r) => n + this.rowPrice(r), 0));

  constructor() {
    this.reload();
    this.productsApi.getAll().subscribe((p) => this.products.set(p.filter((x) => !x.soldOut)));
    inject(CategoriesApi).getAll().subscribe((c) => this.occasions.set(c.filter((x) => !x.isProductType)));
  }

  private reload(): void {
    this.api.getAll().subscribe({
      next: (s) => {
        this.sets.set(s);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }

  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null);
  }
  protected den(n: number): string {
    return Math.round(n).toLocaleString('de-DE');
  }
  protected audLabel(a: string): string {
    return AUD.find((x) => x.key === a)?.label ?? a;
  }
  protected product(id: string): ProductListItem | undefined {
    return this.products().find((p) => p.id === id);
  }

  // ---------- editor ----------
  protected openNew(): void {
    this.error.set(null);
    this.search.set('');
    this.form.set({ id: null, name: '', description: '', audience: 'her', occasion: '', active: true, rows: [] });
  }
  protected openEdit(s: GiftSet): void {
    this.error.set(null);
    this.search.set('');
    this.form.set({
      id: s.id, name: s.name, description: s.description, audience: s.audience, occasion: s.occasion ?? '', active: s.active,
      rows: s.items.map((i) => ({ id: i.productId, size: i.size ?? '' })),
    });
    for (const i of s.items) this.loadDetail(i.productId);
  }
  protected patch(p: Partial<Form>): void {
    this.form.update((f) => (f ? { ...f, ...p } : f));
  }
  protected addProduct(p: ProductListItem): void {
    const f = this.form();
    if (!f || f.rows.length >= 4) return;
    this.patch({ rows: [...f.rows, { id: p.id, size: '' }] });
    this.search.set('');
    this.loadDetail(p.id);
  }
  protected removeRow(i: number): void {
    const f = this.form();
    if (f) this.patch({ rows: f.rows.filter((_, k) => k !== i) });
  }
  protected moveRow(i: number, d: -1 | 1): void {
    const f = this.form();
    if (!f) return;
    const rows = [...f.rows];
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    this.patch({ rows });
  }
  protected setSize(i: number, size: string): void {
    const f = this.form();
    if (f) this.patch({ rows: f.rows.map((r, k) => (k === i ? { ...r, size } : r)) });
  }
  private loadDetail(id: string): void {
    if (this.details()[id]) return;
    this.productsApi.getById(id).subscribe((d) => this.details.update((m) => ({ ...m, [id]: d })));
  }
  protected sizesOf(id: string): { name: string; price: number }[] {
    const d = this.details()[id];
    return d?.sizesEnabled ? d.sizes.map((s) => ({ name: s.name, price: s.discountedPrice ?? s.price })) : [];
  }
  protected rowPrice(r: Row): number {
    const d = this.details()[r.id];
    if (d?.sizesEnabled && d.sizes.length) {
      const s = d.sizes.find((x) => x.name === r.size) ?? [...d.sizes].sort((a, b) => (a.discountedPrice ?? a.price) - (b.discountedPrice ?? b.price))[0];
      return s.discountedPrice ?? s.price;
    }
    return this.product(r.id)?.lowestPrice ?? 0;
  }

  protected save(): void {
    const f = this.form();
    if (!f || this.saving()) return;
    if (!f.name.trim()) return this.error.set('Give the set a name.');
    if (f.rows.length < 2) return this.error.set('A set needs at least two products.');
    this.saving.set(true);
    const req = {
      name: f.name.trim(), description: f.description.trim() || null, audience: f.audience, occasion: f.occasion || null, active: f.active,
      productIds: f.rows.map((r) => r.id), productSizes: f.rows.map((r) => r.size),
    };
    (f.id ? this.api.update(f.id, req) : this.api.create(req)).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.set(null);
        this.reload();
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(e?.error?.message ?? 'Could not save. Try again.');
      },
    });
  }
  protected remove(s: GiftSet): void {
    if (!confirm(`Delete the set "${s.name}"? The products stay in the shop.`)) return;
    this.api.delete(s.id).subscribe(() => this.reload());
  }
  protected toggle(s: GiftSet): void {
    const req = {
      name: s.name, description: s.description || null, audience: s.audience, occasion: s.occasion, active: !s.active,
      productIds: s.items.map((i) => i.productId), productSizes: s.items.map((i) => i.size ?? ''),
    };
    this.sets.update((l) => l.map((x) => (x.id === s.id ? { ...x, active: !s.active } : x)));
    this.api.update(s.id, req).subscribe({ error: () => this.reload() });
  }
  protected move(i: number, d: -1 | 1): void {
    const l = [...this.sets()];
    const j = i + d;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    this.sets.set(l);
    this.api.reorder(l.map((s) => s.id)).subscribe({ error: () => this.reload() });
  }
}
