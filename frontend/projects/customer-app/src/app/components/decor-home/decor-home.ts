import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveAssetUrl } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { DecorItem, DecorItemsApi } from '../../core/api/decor-items.api';
import { texts } from '../../core/texts';
import { RevealOnScrollDirective } from '../../core/reveal/reveal-on-scroll.directive';
import { TranslationService } from '../../i18n/translation.service';

/** Front page: three photos of real decorations, and the two ways on (your own, or ours). */
@Component({
  selector: 'app-decor-home',
  imports: [RouterLink, EmText, RevealOnScrollDirective],
  templateUrl: './decor-home.html',
  styleUrl: './decor-home.scss',
})
export class DecorHome {
  private readonly translation = inject(TranslationService);
  protected readonly t = texts({
    mk: { h: 'Декорации за вашата *прослава*', s: 'Изберете од нашите, или нацртајте своја и веднаш видете како изгледа.', make: 'Дизајнирајте своја', ours: 'Наши декорации' },
    en: { h: 'Decorations for your *party*', s: 'Choose one of ours, or draw your own and see at once how it looks.', make: 'Design your own', ours: 'Our decorations' },
    sq: { h: 'Dekorime për *festën* tuaj', s: 'Zgjidhni një nga tonat, ose vizatoni tuajën dhe shihni menjëherë si duket.', make: 'Dizajnoni tuajën', ours: 'Dekorimet tona' },
  });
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
