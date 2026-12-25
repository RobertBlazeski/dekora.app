import { Component, computed, effect, inject, input, output } from '@angular/core';
import { Combo, kindOf, sizesOf } from '@dekora/shared';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { CombosService, Wish } from '../../core/combos.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { formatDen } from '../../core/money';
import { PicksService } from '../../core/picks.service';
import { fill, texts } from '../../core/texts';
import { TranslationService } from '../../i18n/translation.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { resolveProductName, sizeName } from '@dekora/shared';

/**
 * Combinations for what was typed ("роденден до 2000") or filtered. `mini`: a low row inside the
 * search, a tap opens it in the gift maker. Otherwise cards with the sum and "Додај".
 */
@Component({
  selector: 'fr-combos',
  template: `
    @if (found().list; as list) {@if (list.length) {
      <section [class.mini]="mini()" class="cs">
        <h2>{{ title() }}</h2>
        <div class="rl">
          @for (c of list; track key(c)) {
            @if (mini()) {
              <button type="button" class="m" (click)="open(c)">
                <span class="mp">@for (p of c.items; track p.id) {<img [src]="picks.img(p.primaryImageUrl, 320)" alt="" />}</span>
                <span class="mt"><b>{{ name(c) }}</b><i>{{ den(c.total) }}</i>@if (over(c); as o) {<small>{{ o }}</small>}</span>
              </button>
            } @else {
              <article class="c">
                <button type="button" class="cp" [attr.aria-label]="t().change + ': ' + names(c)" (click)="open(c)">@for (p of c.items; track p.id) {<img [src]="picks.img(p.primaryImageUrl, 640)" alt="" loading="lazy" />}</button>
                <h3>{{ name(c) }}</h3>
                <p>{{ names(c) }}</p>
                <div class="cf"><b>{{ den(c.total) }}@if (over(c); as o) {<small>{{ o }}</small>}</b><button type="button" class="ch" (click)="open(c)">{{ t().change }}</button></div>
                <button type="button" class="dk-btn" [disabled]="!!quick.busy()" (click)="add(c, $event)">{{ t().add }}</button>
              </article>
            }
          }
        </div>
      </section>
    }}
  `,
  styleUrl: './combos.scss',
})
export class Combos {
  readonly wish = input<Wish>({});
  readonly mini = input(false);
  readonly opened = output<void>();
  private readonly combos = inject(CombosService);
  private readonly marketing = inject(MarketingTagsService);
  private readonly cats = inject(CatalogueStore).categories;
  private readonly loc = inject(TranslationService).currentLocale;
  protected readonly picks = inject(PicksService);
  protected readonly quick = inject(QuickAddService);
  protected readonly found = computed(() => this.combos.for(this.wish(), 6));
  protected readonly t = texts({
    mk: { h: 'Комбинации', hm: 'Комбинации околу {m} ден', ho: 'Комбинации: {o}', hom: '{o}: комбинации околу {m} ден', change: 'Смени', add: 'Додај комбинација', cur: 'ден', bouquet: 'Букет', box: 'Кутија', sweets: 'Слатки', bear: 'мече', other: 'Цвеќе', plus: 'ситница', over: '{m} ден над буџетот' },
    en: { h: 'Combinations', hm: 'Combinations around {m} MKD', ho: 'Combinations: {o}', hom: '{o}: combinations around {m} MKD', change: 'Change', add: 'Add combination', cur: 'MKD', bouquet: 'Bouquet', box: 'Box', sweets: 'Sweets', bear: 'teddy', other: 'Flowers', plus: 'a little extra', over: '{m} MKD over budget' },
    sq: { h: 'Kombinime', hm: 'Kombinime rreth {m} den', ho: 'Kombinime: {o}', hom: '{o}: kombinime rreth {m} den', change: 'Ndrysho', add: 'Shto kombinimin', cur: 'den', bouquet: 'Buqetë', box: 'Kuti', sweets: 'Ëmbëlsira', bear: 'arush', other: 'Lule', plus: 'diçka e vogël', over: '{m} den mbi buxhet' },
  });
  protected readonly title = computed(() => {
    const f = this.found(), t = this.t(), c = f.occasion ? this.cats().find((x) => x.name === f.occasion) : null;
    const v = { m: formatDen(f.max ?? 0), o: c ? resolveProductName(this.loc(), c) : '' };
    return fill(c && f.max ? t.hom : c ? t.ho : f.max ? t.hm : t.h, v);
  });

  constructor() {
    effect(() => {
      this.wish();
      this.combos.load();
    });
  }
  protected den(n: number): string {
    return `${formatDen(n)} ${this.t().cur}`;
  }
  /** "250 ден над буџетот", only when it is. */
  protected over(c: Combo): string {
    const m = this.found().max;
    return m && c.total > m ? fill(this.t().over, { m: formatDen(c.total - m) }) : '';
  }
  protected key(c: Combo): string {
    return c.items.map((p) => p.id).join() + c.sizes.join();
  }
  /** Its own name for the shop's sets, else what is in it: "Букет, мече и ситница". */
  protected name(c: Combo): string {
    if (c.name) return c.name;
    const t = this.t(), l = c.items.map((p, i) => (i === 2 ? t.plus : t[kindOf(p)]));
    return l.length > 2 ? `${l[0]}, ${l[1]} ${{ mk: 'и', en: 'and', sq: 'dhe' }[this.loc()]} ${l[2]}` : l.join(' + ');
  }
  protected names(c: Combo): string {
    return c.items.map((p, i) => this.picks.name(p) + (sizesOf(p).length && c.sizes[i] ? ` (${sizeName(this.loc(), c.sizes[i]!).toLowerCase()})` : '')).join(' + ');
  }
  protected open(c: Combo): void {
    this.opened.emit();
    this.combos.open(c, this.mini() ? 'search' : 'shop', this.found().wish);
  }
  protected add(c: Combo, e: Event): void {
    this.marketing.track('combo_added', { value: c.total, own: c.setId ? 1 : 0 });
    this.quick.addAll(c.items.map((p) => p.id), this.name(c), (e.currentTarget as HTMLElement).closest('.c')!.querySelector<HTMLElement>('.cp'), 'combo', undefined, c.sizes);
  }
}
