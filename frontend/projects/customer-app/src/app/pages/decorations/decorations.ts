import { Component, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveAssetUrl, resolveLocalizedText } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { DECOR_OCCASIONS, DecorItem, DecorItemsApi } from '../../core/api/decor-items.api';
import { SeoService } from '../../core/seo.service';
import { texts } from '../../core/texts';
import { DecorAskForm } from '../../decor/ask-form';
import { PALETTES, make } from '../../decor/designs';
import { fill } from '../../decor/fonts';
import { LiveScene } from '../../decor/live-scene';
import { mini } from '../../decor/minis';
import { AskForm, DecorRequests } from '../../decor/request';
import { DecorStore } from '../../decor/store';
import { DECOR } from '../../decor/words';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { NavService } from '../../shell/nav.service';
import { Icon } from '../../ui/icon';
import { DECORATIONS } from './decorations.texts';

/** Decorations: the real photos first, then your own to design or draw, for a business, how it goes, the request. */
@Component({
  selector: 'app-decorations',
  imports: [RouterLink, TranslatePipe, LiveScene, DecorAskForm, Icon],
  templateUrl: './decorations.html',
  styleUrl: './decorations.scss',
})
export class Decorations {
  protected readonly s = inject(DecorStore);
  protected readonly nav = inject(NavService);
  protected readonly rq = inject(DecorRequests);
  private readonly tr = inject(TranslationService);
  protected readonly t = texts(DECORATIONS);
  protected readonly w = texts(DECOR);
  protected readonly fill = fill;
  protected readonly firm = ['door', 'pillars'] as const;
  protected readonly items = signal<DecorItem[]>([]);
  protected readonly loaded = signal(false);
  protected readonly ready = signal(false);
  protected readonly chosen = signal<DecorItem | null>(null);
  /** The price is asked for one of the photos, not for the drawn decoration. */
  protected readonly byPhoto = signal(false);
  protected readonly picked = computed(() => (this.byPhoto() ? (this.chosen() ?? this.items()[0] ?? null) : null));
  protected readonly only = signal('');
  protected readonly occasions = computed(() => DECOR_OCCASIONS.filter((o) => this.items().some((i) => i.occasion === o)));
  protected readonly biz = computed(() => this.s.ask().occ === 'biz');
  protected readonly noBiz = computed(() => !this.items().some((i) => i.occasion === 'biz'));
  protected readonly what = computed(() => { const i = this.picked(), w = this.w(); return i ? this.title(i) : `${w.occ[this.s.ask().occ]}: ${w.base[this.s.design().base]}`; });

  protected readonly shown = computed(() => this.items().filter((i) => !this.only() || i.occasion === this.only()));
  protected readonly now = computed(() => mini(this.s.design()));

  constructor() {
    this.rq.load();
    afterNextRender(() => this.ready.set(true));
    inject(DecorItemsApi).list().subscribe({ next: (l) => { this.items.set(l); this.loaded.set(true); }, error: () => this.loaded.set(true) });
    const seo = inject(SeoService);
    effect(() => {
      const first = this.items()[0];
      seo.set({ title: this.tr.translate('ui.dg.seoTitle'), description: this.tr.translate('ui.dg.seoDesc'), path: 'decorations', image: first ? this.img(first.images[0]) : null });
    });
  }
  protected pic(b: 'door' | 'pillars'): string {
    const a = { ...this.s.ask(), occ: 'biz' as const, name: '' }, d = make(b, a, PALETTES.find((p) => p.k === (b === 'door' ? 'powder' : 'nude'))!, 2);
    d.style[b] = 'spiral';
    d.biz.bow = false;
    return mini(d);
  }
  protected readonly request = (f: AskForm) => { const i = this.picked(); return i ? this.rq.photo(i, f) : this.rq.design(this.s.work(), f); };
  protected title(i: DecorItem): string {
    return resolveLocalizedText(this.tr.currentLocale(), i.title, i.titleEn, i.titleSq);
  }
  protected img(url: string | undefined): string {
    return resolveAssetUrl(environment.apiUrl, url ?? null) ?? '';
  }
  protected price(n: number): string {
    return String(Math.round(n));
  }
}
