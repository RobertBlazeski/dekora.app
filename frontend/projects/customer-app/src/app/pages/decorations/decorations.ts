import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveAssetUrl, resolveLocalizedText } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { DECOR_OCCASIONS, DecorItem, DecorItemsApi } from '../../core/api/decor-items.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { SeoService } from '../../core/seo.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Decorations the shop has made: a gallery customers browse before asking for a price. */
@Component({
  selector: 'app-decorations',
  imports: [TranslatePipe, RouterLink],
  templateUrl: './decorations.html',
  styleUrl: './decorations.scss',
})
export class Decorations {
  protected readonly translation = inject(TranslationService);
  protected readonly items = signal<DecorItem[]>([]);
  protected readonly loaded = signal(false);
  protected readonly occasion = signal<string>('');
  protected readonly dmUrl = INSTAGRAM_DM_URL;

  /** Only the occasions that actually have decorations get a filter chip. */
  protected readonly occasions = computed(() => DECOR_OCCASIONS.filter((o) => this.items().some((i) => i.occasion === o)));
  protected readonly shown = computed(() => {
    const o = this.occasion();
    return o ? this.items().filter((i) => i.occasion === o) : this.items();
  });

  constructor() {
    inject(DecorItemsApi).list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
    const seo = inject(SeoService);
    effect(() => {
      const first = this.items()[0];
      seo.set({
        title: this.translation.translate('ui.dg.seoTitle'),
        description: this.translation.translate('ui.dg.seoDesc'),
        path: 'decorations',
        image: first ? this.img(first.images[0]) : null,
      });
    });
  }

  protected title(i: DecorItem): string {
    return resolveLocalizedText(this.translation.currentLocale(), i.title, i.titleEn, i.titleSq);
  }
  protected img(url: string | undefined): string {
    return resolveAssetUrl(environment.apiUrl, url ?? null) ?? '';
  }
  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected price(n: number): string {
    return String(Math.round(n));
  }
}
