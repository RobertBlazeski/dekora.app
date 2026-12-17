import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveAssetUrl } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { DecorItem, DecorItemsApi } from '../../core/api/decor-items.api';
import { RevealOnScrollDirective } from '../../core/reveal/reveal-on-scroll.directive';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/**
 * Home page "balloon decorations" block: the two ways into the designer (ready suggestions or
 * step by step) as equal choices, and a row into the decorations the shop has made.
 */
@Component({
  selector: 'app-decor-home',
  imports: [RouterLink, TranslatePipe, EmText, RevealOnScrollDirective],
  templateUrl: './decor-home.html',
  styleUrl: './decor-home.scss',
})
export class DecorHome {
  private readonly translation = inject(TranslationService);
  private readonly items = signal<DecorItem[]>([]);

  /** Up to three cover photos of real work; the designer pictures stand in until there are some. */
  protected readonly thumbs = computed(() => {
    const real = this.items().slice(0, 3).map((i) => resolveAssetUrl(environment.apiUrl, i.images[0] ?? null) ?? '');
    return real.length ? real : ['brand/decor/decor-ena.jpg', 'brand/decor/decor-sign.jpg', 'brand/decor/decor-melanija.jpg'];
  });

  constructor() {
    inject(DecorItemsApi).list().subscribe({ next: (l) => this.items.set(l), error: () => {} });
  }

  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
}
