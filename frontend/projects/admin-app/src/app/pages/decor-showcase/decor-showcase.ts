import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { DecorTabs } from '../../components/decor-tabs/decor-tabs';
import { ImageUpload } from '../../components/image-upload/image-upload';

export interface DecorItem {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  titleSq: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionSq: string | null;
  occasion: string;
  images: string[];
  priceFrom: number | null;
  isVisible: boolean;
  sortOrder: number;
}

type Draft = Omit<DecorItem, 'id' | 'slug' | 'sortOrder'> & { id: string | null; slug: string };

export const OCCASIONS: { key: string; label: string }[] = [
  { key: '', label: 'Any occasion' },
  { key: 'bday', label: 'Birthday' },
  { key: 'first', label: 'First birthday' },
  { key: 'christ', label: 'Christening' },
  { key: 'wed', label: 'Wedding / engagement' },
  { key: 'baby', label: 'Baby shower' },
  { key: 'grad', label: 'Matura' },
  { key: 'biz', label: 'Opening / business' },
  { key: 'other', label: 'Other' },
];

const empty = (): Draft => ({
  id: null, slug: '', title: '', titleEn: null, titleSq: null, description: '', descriptionEn: null, descriptionSq: null,
  occasion: '', images: [], priceFrom: null, isVisible: true,
});

/**
 * Decorations showcase: decorations the shop has made, with photos and a description. They show
 * on the shop's "Декорации" page, where customers ask for a price instead of ordering.
 */
@Component({
  selector: 'app-decor-showcase',
  imports: [FormsModule, DecorTabs, ImageUpload],
  templateUrl: './decor-showcase.html',
  styleUrl: './decor-showcase.scss',
})
export class DecorShowcase {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;
  protected readonly shopUrl = ((environment as { shopUrl?: string }).shopUrl ?? 'http://localhost:4200') + '/mk/decorations';
  protected readonly occasions = OCCASIONS;

  protected readonly items = signal<DecorItem[]>([]);
  protected readonly loaded = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly draft = signal<Draft | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly showTranslations = signal(false);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);
  protected readonly visibleCount = computed(() => this.items().filter((i) => i.isVisible).length);

  constructor() {
    this.load();
  }

  private load(): void {
    this.http.get<DecorItem[]>(`${this.api}/decor-items/all`).subscribe({
      next: (list) => {
        this.items.set(list);
        this.loaded.set(true);
      },
      error: () => this.error.set('Could not load the decorations. Is the API running?'),
    });
  }

  protected img(url: string | undefined | null): string {
    return resolveAssetUrl(this.api, url ?? null) ?? '';
  }
  protected occasionLabel(k: string): string {
    return OCCASIONS.find((o) => o.key === k)?.label ?? 'Any occasion';
  }

  protected startNew(): void {
    this.formError.set(null);
    this.showTranslations.set(false);
    this.draft.set(empty());
  }
  protected edit(item: DecorItem): void {
    this.formError.set(null);
    this.showTranslations.set(false);
    this.draft.set({ ...item, images: [...item.images] });
  }
  protected close(): void {
    this.draft.set(null);
  }

  protected patch(p: Partial<Draft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...p });
  }
  protected setImage(i: number, url: string | null): void {
    const d = this.draft();
    if (!d) return;
    const images = [...d.images];
    if (url) images[i] = url;
    else images.splice(i, 1);
    this.draft.set({ ...d, images });
  }
  protected moveImage(i: number, dir: -1 | 1): void {
    const d = this.draft();
    if (!d) return;
    const j = i + dir;
    if (j < 0 || j >= d.images.length) return;
    const images = [...d.images];
    [images[i], images[j]] = [images[j], images[i]];
    this.draft.set({ ...d, images });
  }

  protected save(): void {
    const d = this.draft();
    if (!d || this.saving()) return;
    if (!d.title.trim()) return this.formError.set('Give the decoration a name.');
    if (!d.images.length) return this.formError.set('Add at least one photo.');
    this.formError.set(null);
    this.saving.set(true);
    const body = {
      title: d.title, titleEn: d.titleEn || null, titleSq: d.titleSq || null,
      description: d.description, descriptionEn: d.descriptionEn || null, descriptionSq: d.descriptionSq || null,
      occasion: d.occasion, images: d.images, priceFrom: d.priceFrom || null, isVisible: d.isVisible,
    };
    const req = d.id ? this.http.put<DecorItem>(`${this.api}/decor-items/${d.id}`, body) : this.http.post<DecorItem>(`${this.api}/decor-items`, body);
    req.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.items.update((list) => (d.id ? list.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...list]));
        this.draft.set(null);
        this.flash(d.id ? 'Saved' : 'Added to the showcase');
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        this.formError.set(e.error?.detail ?? 'Could not save. Try again.');
      },
    });
  }

  protected toggleVisible(item: DecorItem): void {
    const body = { ...item, isVisible: !item.isVisible };
    this.http.put<DecorItem>(`${this.api}/decor-items/${item.id}`, body).subscribe({
      next: (saved) => {
        this.items.update((list) => list.map((x) => (x.id === saved.id ? saved : x)));
        this.flash(saved.isVisible ? 'Shown in the shop' : 'Hidden from the shop');
      },
    });
  }

  protected move(i: number, dir: -1 | 1): void {
    const list = [...this.items()];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    this.items.set(list);
    this.http.put(`${this.api}/decor-items/order`, list.map((x) => x.id)).subscribe();
  }

  protected remove(id: string): void {
    this.http.delete(`${this.api}/decor-items/${id}`).subscribe({
      next: () => {
        this.items.update((list) => list.filter((x) => x.id !== id));
        this.confirmDelete.set(null);
        this.draft.set(null);
        this.flash('Deleted');
      },
    });
  }

  private flash(t: string): void {
    this.toast.set(t);
    setTimeout(() => this.toast.set(null), 2200);
  }
}
