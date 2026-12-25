import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Combo, GiftSet, ProductListItem, combos, kindOf, littleOver, readPrice, resolveLocalizedText, searchCatalogue } from '@dekora/shared';
import { TranslationService } from '../i18n/translation.service';
import { NavService } from '../shell/nav.service';
import { GiftSetsApi } from './api/gift-sets.api';
import { BuilderService, MakerWish } from './builder.service';
import { CatalogueStore } from './catalogue.store';
import { MarketingTagsService } from './marketing-tags.service';
import { PeopleService, likes, whoIn } from './people.service';

export interface Wish { q?: string; occasion?: string | null; max?: number; min?: number }

/** Combinations for what somebody typed or filtered: the owner's own sets that fit, then ones made on the spot. */
@Injectable({ providedIn: 'root' })
export class CombosService {
  private readonly catalogue = inject(CatalogueStore);
  private readonly setsApi = inject(GiftSetsApi);
  private readonly builder = inject(BuilderService);
  private readonly nav = inject(NavService);
  private readonly router = inject(Router);
  private readonly marketing = inject(MarketingTagsService);
  private readonly people = inject(PeopleService);
  private readonly loc = inject(TranslationService).currentLocale;
  private readonly sets = signal<GiftSet[] | null>(null);
  private readonly asked = computed(() => this.sets() ?? []);

  load(): void {
    this.catalogue.load();
    if (this.sets()) return;
    this.sets.set([]);
    this.setsApi.now().subscribe((s) => this.sets.set(s.sets));
  }

  /** Empty unless the wish is one that several things together answer: a budget, an occasion, a person, "комплет". */
  for(w: Wish, take = 6): { list: Combo[]; max?: number; occasion?: string; wish?: MakerWish } {
    const all = this.catalogue.products(), cats = this.catalogue.categories();
    if (!all.length) return { list: [] };
    const who = whoIn((w.q ?? '').trim()), words = who.rel ? who.rest : (w.q ?? '').trim();
    const read = words ? searchCatalogue(words, all, cats) : null, u = read?.understood ?? {};
    const max = w.max ?? u.max, min = w.min ?? u.min, occasion = w.occasion ?? u.occasion;
    if (!(max || min || occasion || who.rel || u.combo)) return { list: [] };
    // What the words are about, the price aside: with "црвени рози до 2000" a red bouquet leads.
    const plain = readPrice(words).rest.trim(), about = plain ? searchCatalogue(plain, all, cats) : null;
    const named = about && (about.understood.tone || about.understood.kind || !about.understood.occasion) && about.items.length && about.items.length < all.length * 0.8 ? about.items : null;
    // Words the shop doesn't know at all: no guessing.
    if (plain && about && !about.items.length) return { list: [] };
    // Nobody named in the words: whoever this visit is for.
    const rel = who.rel ?? this.people.rel();
    const like = (p: ProductListItem) => likes(p, rel, kindOf(p));
    const own: Combo[] = this.asked().flatMap((s) => {
      const items = s.items.map((i) => all.find((p) => p.id === i.productId)).filter((p): p is ProductListItem => !!p && !p.soldOut);
      const fits = items.length === s.items.length && (!max || s.total <= max) && (!min || s.total >= min) && (!max || s.total >= max * 0.5) && (!occasion || items.every((p) => p.categories.includes(occasion))) && (!named || items.some((p) => named.includes(p)));
      return fits ? [{ setId: s.id, name: resolveLocalizedText(this.loc(), s.name, s.nameEn, s.nameSq), items, sizes: s.items.map((i) => i.size), total: s.total }] : [];
    });
    const best = own.sort((a, b) => (max ? b.total - a.total : 0) || like(b.items[0]) - like(a.items[0])).slice(0, 2);
    const has = new Set(best.map((c) => c.items.map((p) => p.id).sort().join()));
    const ask = { max, min, occasion, about: named, likes: rel ? like : undefined };
    const made = combos(all, ask, take + 2).filter((c) => !has.has(c.items.map((p) => p.id).sort().join()));
    // Made for the wish first, the shop's own ones in between.
    const list = [...made.slice(0, 1), ...best, ...made.slice(1)];
    // Two that cost a little more than was said, marked as such: after the first ones that fit, and last.
    const more = max ? combos(all, { ...ask, max: littleOver(max), min: max + 1 }, 6) : [];
    const mains = new Set(list.slice(0, 3).map((c) => c.items[0].id)), over = [...more.filter((c) => !mains.has(c.items[0].id)), ...more.filter((c) => mains.has(c.items[0].id))].slice(0, 2);
    const fit = list.slice(0, take - over.length);
    return { list: [...fit.slice(0, 2), ...over.slice(0, 1), ...fit.slice(2), ...over.slice(1)], max, occasion, wish: max || min ? ask : undefined };
  }

  /** Opens it in the gift maker, where every part can be changed. */
  open(c: Combo, place: string, wish?: MakerWish): void {
    this.builder.load(c.items.map((p) => p.id), c.sizes, wish);
    this.marketing.track('combo_opened', { value: c.total, own: c.setId ? 1 : 0, place });
    void this.router.navigate(this.nav.link('build'));
  }
}
