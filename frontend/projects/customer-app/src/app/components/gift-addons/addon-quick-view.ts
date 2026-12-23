import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ProductDetail, colourName, resolveAssetUrl, resolveLocalizedText, resolveProductName } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../../pages/home/home';

export interface AddonChoice {
  size: string | null;
  colors: Record<string, string>;
  price: number;
}

/**
 * What "+" adds without asking: the size that fits the gift (suggested by the server), else the
 * cheapest. A colour only when there's a single one in stock: otherwise the customer picks it
 * (see missingColours), so nobody gets an unnoticed first colour.
 */
export function defaultChoice(d: ProductDetail, suggestedSize?: string | null): AddonChoice {
  const fits = suggestedSize && d.sizes.some((s) => s.name === suggestedSize) ? suggestedSize : null;
  const size = !d.sizesEnabled || !d.sizes.length ? null : (fits ?? [...d.sizes].sort((x, y) => (x.discountedPrice ?? x.price) - (y.discountedPrice ?? y.price))[0].name);
  const colors: Record<string, string> = {};
  for (const g of d.colorGroups) {
    const inStock = g.colors.filter((x) => !x.soldOut);
    if (inStock.length === 1) colors[g.name] = inStock[0].name;
  }
  return { size, colors, price: choicePrice(d, size) };
}

/** Colour groups still without a choice (the quick view asks for them). */
export function missingColours(d: ProductDetail, c: AddonChoice): string[] {
  return d.colorGroups.filter((g) => !c.colors[g.name] && g.colors.some((x) => !x.soldOut)).map((g) => g.name);
}

export function choicePrice(d: ProductDetail, size: string | null): number {
  const s = size ? d.sizes.find((x) => x.name === size) : null;
  if (s) return s.discountedPrice ?? s.price;
  return d.discountedPrice ?? d.basePrice;
}

/** "Голема · Розова" for the bag line / the row under the name. */
export function choiceSummary(d: ProductDetail, c: AddonChoice, locale = 'mk'): string {
  const parts: string[] = [];
  if (c.size && d.sizes.length > 1) parts.push(c.size);
  for (const g of d.colorGroups) {
    const picked = g.colors.length > 1 ? g.colors.find((x) => x.name === c.colors[g.name]) : undefined;
    if (picked) parts.push(colourName(locale, picked));
  }
  return parts.join(' · ');
}

/**
 * An add-on up close: photos to swipe, description, size and colour, and one button.
 * Used inside the bag sheet ("Add a little surprise") and from the product page's add-on list.
 */
@Component({
  selector: 'app-addon-quick-view',
  imports: [TranslatePipe],
  templateUrl: './addon-quick-view.html',
  styleUrl: './addon-quick-view.scss',
})
export class AddonQuickView {
  readonly product = input.required<ProductDetail>();
  readonly initial = input<AddonChoice | null>(null);
  /** Already in the bag / already picked: the button takes it out instead. */
  readonly added = input(false);
  /** Plays the little wrap press on the photo. */
  readonly pressed = input(false);
  readonly addLabel = input('ui.ga.addBtn');
  readonly addedLabel = input('ui.ga.added');
  readonly confirm = output<AddonChoice>();
  readonly back = output<void>();
  readonly full = output<void>();

  protected readonly translation = inject(TranslationService);
  /** Colour or group name in the visitor's language (stored in Macedonian). */
  protected cn(x: { name: string; nameEn?: string | null; nameSq?: string | null } | undefined): string {
    return x ? colourName(this.translation.currentLocale(), x) : '';
  }
  protected readonly photo = signal(0);
  protected readonly moreText = signal(false);
  protected readonly size = signal<string | null>(null);
  protected readonly colors = signal<Record<string, string>>({});
  protected readonly price = computed(() => choicePrice(this.product(), this.size()));
  protected readonly missing = computed(() => missingColours(this.product(), { size: this.size(), colors: this.colors(), price: 0 }));
  protected readonly tried = signal(false);
  protected readonly regular = computed(() => {
    const d = this.product();
    const s = this.size() ? d.sizes.find((x) => x.name === this.size()) : null;
    return s ? s.price : d.basePrice;
  });

  constructor() {
    effect(() => {
      const d = this.product();
      const start = this.initial() ?? defaultChoice(d);
      untracked(() => {
        this.size.set(start.size);
        this.colors.set({ ...start.colors });
        this.photo.set(0);
        this.moreText.set(false);
        this.tried.set(false);
      });
    });
  }

  protected name(d: ProductDetail): string {
    return resolveProductName(this.translation.currentLocale(), d);
  }
  protected desc(d: ProductDetail): string {
    return resolveLocalizedText(this.translation.currentLocale(), d.description, d.descriptionEn, d.descriptionSq);
  }
  protected img(url: string | null | undefined): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null, 1080);
  }
  protected den(n: number): string {
    return formatDen(n);
  }
  protected pickColor(group: string, color: string): void {
    this.colors.update((m) => ({ ...m, [group]: color }));
  }
  protected onPhotos(e: Event): void {
    const el = e.target as HTMLElement;
    this.photo.set(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  }
  protected submit(): void {
    if (!this.added() && this.missing().length) {
      this.tried.set(true);
      return;
    }
    this.confirm.emit({ size: this.size(), colors: this.colors(), price: this.price() });
  }
}
