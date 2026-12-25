import { Injectable, computed, inject, signal } from '@angular/core';
import { ProductListItem, isFlowers, kindOf, recommend, resolveAssetUrl, resolveProductName, toneFit } from '@dekora/shared';
import { environment } from '../../environments/environment';
import { TranslationService } from '../i18n/translation.service';
import { ProductsApi } from './api/products.api';
import { CatalogueStore } from './catalogue.store';
import { formatDen } from './money';
import { PeopleService, Person, RELS, Rel, likes } from './people.service';

/** The shop's list in the order that suits this visit: the owner's picks and price bands first, then what the person tends to like. */
@Injectable({ providedIn: 'root' })
export class PicksService {
  private readonly catalogue = inject(CatalogueStore);
  private readonly people = inject(PeopleService);
  private readonly tr = inject(TranslationService);
  readonly season = signal<{ category: string; daysLeft: number }[]>([]);

  constructor() {
    this.catalogue.load();
    inject(ProductsApi).season().subscribe((s) => this.season.set(s));
  }
  private readonly pins = computed(() => this.catalogue.products().filter((p) => p.isTrending).sort((a, b) => (a.trendingOrder ?? 999) - (b.trendingOrder ?? 999)).map((p) => p.id).slice(0, 5));
  readonly ordered = computed(() =>
    recommend(this.catalogue.products(), { pins: this.pins(), occasions: this.catalogue.occasions(), season: this.season()[0]?.category ?? null }).filter((p) => p.primaryImageUrl),
  );
  /** For the person of this visit; one teddy of a family is enough. */
  readonly forNow = computed(() => this.forPerson(this.people.rel(), this.people.current()?.id));

  /**
   * The first three for everybody: another three for each, so mum and girlfriend never see the same row
   * begin. The visitor's own people choose first, then the rest of the relations.
   */
  private readonly heads = computed(() => {
    const out = new Map<string, ProductListItem[]>(), used = new Set<string>();
    const key = (p: ProductListItem) => p.familyKey || p.id;
    const own = this.people.all().slice(0, 6).map((p) => ({ k: p.id, rel: p.rel, gave: p.gave }));
    const rels = RELS.map((r) => ({ k: r as string, rel: r as Rel | null, gave: undefined as Person['gave'] }));
    const queue = [...own, ...rels].map((x) => ({ ...x, l: this.scored(x.rel, x.gave), mine: [] as ProductListItem[] }));
    for (const group of [queue.slice(0, own.length), queue.slice(own.length)])
      for (let round = 0; round < 3; round++)
        for (const q of group) {
          // A relation that a saved person already stands for shows the same as before, only later.
          const p = q.l.find((x) => !used.has(key(x))) ?? q.l.find((x) => !q.mine.includes(x));
          if (p) { q.mine.push(p); used.add(key(p)); }
        }
    for (const q of queue) out.set(q.k, q.mine);
    return out;
  });
  private scored(rel: Rel | null, gave?: Person['gave']): ProductListItem[] {
    const list = this.ordered().filter((p) => !p.soldOut), n = list.length || 1, had = new Set((gave ?? []).map((g) => g.id)), seen = new Set<string>();
    return list
      .map((p, i) => ({ p, s: (1 - i / n) * 6 + likes(p, rel, kindOf(p)) * 1.8 - (had.has(p.id) ? 100 : 0) }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p)
      .filter((p) => !p.familyKey || (!seen.has(p.familyKey) && !!seen.add(p.familyKey)));
  }

  forPerson(rel: Rel | null, id?: string): ProductListItem[] {
    if (rel || id) {
      const l = this.scored(rel, this.people.all().find((p) => p.id === id)?.gave), first = this.heads().get(id ?? rel!) ?? [];
      return [...first, ...l.filter((p) => !first.includes(p))];
    }
    const list = this.ordered().filter((p) => !p.soldOut), n = list.length || 1, seen = new Set<string>();
    return list
      .map((p, i) => ({ p, s: (1 - i / n) * 9 + likes(p, rel, kindOf(p)) * 1.6 }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p)
      .filter((p) => !p.familyKey || (!seen.has(p.familyKey) && !!seen.add(p.familyKey)));
  }

  // ---------- small helpers every card needs ----------
  name(p: { name: string; nameEn?: string | null; nameSq?: string | null }): string {
    return resolveProductName(this.tr.currentLocale(), p as never);
  }
  img(url: string | null | undefined, w = 640): string | null {
    return resolveAssetUrl(environment.apiUrl, url ?? null, w);
  }
  den(n: number): string {
    return `${formatDen(n)} ${this.tr.translate('ui.cur')}`;
  }
  /** Lettering goes on the ribbon of flowers and boxes; a teddy alone has none. */
  hasRibbon(p: ProductListItem): boolean {
    return p.letteringType === 'ribbon' || (p.letteringType === null && isFlowers(p));
  }
  suits(a: ProductListItem, b: ProductListItem): boolean {
    return toneFit(a.colorFamily, b.colorFamily) > 0;
  }
}
