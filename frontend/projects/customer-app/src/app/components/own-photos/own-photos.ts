import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ProductsApi } from '../../core/api/products.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { CatalogueStore } from '../../core/catalogue.store';
import { fill, texts } from '../../core/texts';
import { Icon } from '../../ui/icon';

const PHOTOS = /фотографи|photo|fotografi/i;

/** A gift made with the customer's own photos can't be started without them: said wherever it is, loudest once ordered. */
@Component({
  selector: 'app-own-photos',
  imports: [Icon],
  template: `
    @if (needs()) {
      @if (order(); as n) {
        <section class="big">
          <h2 class="t2">{{ t().title }}</h2>
          <p>{{ t().how }} <b>{{ n }}</b></p>
          <a class="b b--wide" [href]="dm" target="_blank" rel="noopener" (click)="copy(n)"><fr-i n="ig" />{{ t().send }}</a>
          @if (copied()) {<p class="cp" role="status">{{ fill(t().copied, { n }) }}</p>}
        </section>
      } @else {
        <p class="line"><fr-i n="ig" [s]="26" /><span><b>{{ t().need }}</b> {{ t().later }}</span></p>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .line { display: flex; gap: 11px; margin: 0; padding: 13px 15px; border: 1px solid var(--color-line); border-radius: 16px; background: var(--color-card); font-size: 15px; line-height: 1.45; fr-i { flex: none; color: var(--wine); } b { font-weight: 600; } }
    .big { padding: 20px 18px; border: 1px solid var(--color-line-rose); border-radius: 20px; background: var(--color-card); .t2 { font-size: 23px; } p { margin: 8px 0 16px; font-size: 16px; line-height: 1.5; } b { white-space: nowrap; font-weight: 600; } .cp { margin: 12px 0 0; font-size: 15px; } }
  `,
})
export class OwnPhotos {
  readonly ids = input.required<readonly string[]>();
  /** The order number, once there is one. */
  readonly order = input<string | null>(null);
  private readonly catalogue = inject(CatalogueStore);
  private readonly api = inject(ProductsApi);
  protected readonly dm = INSTAGRAM_DM_URL;
  protected readonly fill = fill;
  protected readonly copied = signal(false);
  protected readonly needs = signal(false);
  private readonly maybe = computed(() => this.ids().filter((id) => { const p = this.catalogue.byId().get(id); return !!p && PHOTOS.test(`${p.name} ${p.nameEn ?? ''}`); }).join(','));
  protected readonly t = texts({
    mk: { need: 'Ни требаат вашите фотографии.', later: 'Ќе ни ги пратите на Instagram веднаш по нарачката.', title: 'Пратете ни ги фотографиите', how: 'Букетот го правиме со нив. Пратете ни ги како порака на Instagram и напишете го бројот на нарачката:', send: 'Прати фотографии', copied: 'Бројот {n} е копиран, само залепете го во пораката.' },
    en: { need: 'We need your photos.', later: 'You send them to us on Instagram right after ordering.', title: 'Send us your photos', how: 'The bouquet is made with them. Send them as a message on Instagram and write the order number:', send: 'Send the photos', copied: 'The number {n} is copied, just paste it into the message.' },
    sq: { need: 'Na duhen fotografitë tuaja.', later: 'Na i dërgoni në Instagram menjëherë pas porosisë.', title: 'Na i dërgoni fotografitë', how: 'Buqetën e bëjmë me to. Na i dërgoni si mesazh në Instagram dhe shkruani numrin e porosisë:', send: 'Dërgo fotografitë', copied: 'Numri {n} u kopjua, vetëm ngjiteni në mesazh.' },
  });
  constructor() {
    this.catalogue.load();
    effect(() => {
      const ids = this.maybe().split(',').filter(Boolean);
      untracked(() => {
        this.needs.set(false);
        // The gift's own page asks for them; if that can't be read, better to ask than to stay silent.
        for (const id of ids) this.api.getById(id).subscribe({ next: (d) => d.customTextEnabled && this.needs.set(true), error: () => this.needs.set(true) });
      });
    });
  }
  protected copy(n: string): void {
    navigator.clipboard?.writeText(n).then(() => this.copied.set(true)).catch(() => {});
  }
}
