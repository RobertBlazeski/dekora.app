import { Injectable, computed, inject, signal } from '@angular/core';
import { Combo, ComboWish, ProductListItem, combos, isFlowers, kindOf, littleOver, priceIn, setFit, sizeName, sizeNote, sizeOr, sizesOf, teddyCm, toneFit } from '@dekora/shared';
import { MarketingTagsService } from './marketing-tags.service';
import { PeopleService } from './people.service';
import { PicksService } from './picks.service';
import { TranslationService } from '../i18n/translation.service';

export type Part = 'main' | 'pal' | 'little';
export const PARTS: readonly Part[] = ['main', 'pal', 'little'];

/** What was asked for in the search (budget, flowers, occasion): another idea keeps to it. */
export type MakerWish = ComboWish;

/** One choice in the row of sizes: a size of this gift, or the same teddy smaller or bigger. */
export interface SizeChoice { key: string; label: string; note: string | null; price: number; on: boolean; id: string; size: string | null }

/**
 * "Состави подарок": flowers or a box, somebody soft to keep it company, and something little.
 * Whatever is chosen, the rest that's offered goes with it in colour (never pink with red).
 */
@Injectable({ providedIn: 'root' })
export class BuilderService {
  private readonly picks = inject(PicksService);
  private readonly people = inject(PeopleService);
  private readonly marketing = inject(MarketingTagsService);
  private readonly ids = signal<Partial<Record<Part, string | null>>>({});
  /** The size chosen for each gift, kept while other gifts are looked at. */
  private readonly sized = signal<Record<string, string>>({});
  private readonly loc = inject(TranslationService).currentLocale;
  readonly wish = signal<MakerWish | null>(null);
  private shown: string[] = [];
  private rolls = 0;

  private readonly all = computed(() => this.picks.ordered().filter((p) => !p.soldOut));
  private readonly find = (id: string | null | undefined) => this.all().find((p) => p.id === id) ?? null;

  private readonly base = computed(() => this.picks.forNow().filter((p) => isFlowers(p) && p.lowestPrice >= 700));
  /** Everything that can carry the gift, and whatever was brought in from a ready-made set. */
  readonly mains = computed(() => {
    const own = this.find(this.ids().main), l = this.base();
    return own && !l.includes(own) ? [own, ...l] : l;
  });
  readonly main = computed(() => {
    const v = this.ids().main;
    return v === undefined ? (this.base().filter((p) => this.picks.hasRibbon(p))[1] ?? this.base()[0] ?? null) : this.find(v);
  });
  /** Best match first: the tone of the main gift, then a size that suits its price. */
  readonly pals = computed(() => {
    const m = this.main();
    const bears = this.all().filter((p) => kindOf(p) === 'bear');
    if (!m) return bears;
    const near = (p: ProductListItem) => Math.abs(Math.log(p.lowestPrice / (m.lowestPrice * 0.36)));
    return bears.filter((p) => toneFit(m.colorFamily, p.colorFamily) > 0).sort((a, b) => toneFit(m.colorFamily, b.colorFamily) * 1.2 - near(b) - (toneFit(m.colorFamily, a.colorFamily) * 1.2 - near(a)));
  });
  readonly pal = computed(() => {
    const v = this.ids().pal;
    if (v === null) return null;
    const now = this.find(v);
    return now && this.pals().includes(now) ? now : (this.pals()[0] ?? null);
  });
  readonly littles = computed(() => {
    const m = this.main(), b = this.pal();
    return this.all()
      .filter((p) => kindOf(p) !== 'bear' && this.price(p) <= 900 && p.id !== m?.id && (!m || setFit([m.colorFamily, b?.colorFamily, p.colorFamily].filter(Boolean) as string[]) > 0))
      .sort((x, y) => toneFit(m?.colorFamily, y.colorFamily) - toneFit(m?.colorFamily, x.colorFamily) || this.price(x) - this.price(y));
  });
  readonly little = computed(() => {
    const v = this.ids().little;
    if (!v) return null;
    const now = this.find(v);
    return now && this.littles().includes(now) ? now : null;
  });

  readonly items = computed(() => [this.main(), this.pal(), this.little()].filter((p): p is ProductListItem => !!p));
  readonly total = computed(() => this.items().reduce((s, p) => s + this.price(p), 0));
  /** The sizes of the items, in the same order, for the bag. */
  readonly itemSizes = computed(() => this.items().map((p) => this.size(p)));

  /** A gift costs what the size it stands in costs. */
  price(p: ProductListItem): number {
    return priceIn(p, this.sized()[p.id]);
  }
  size(p: ProductListItem): string | null {
    return sizeOr(p, this.sized()[p.id])?.name ?? null;
  }
  /** Every size this part comes in. A teddy's sizes are the same teddy, smaller or bigger, in its own colour. */
  choices(part: Part): SizeChoice[] {
    const p = this.get(part), loc = this.loc();
    if (!p) return [];
    const own = sizesOf(p);
    if (own.length) {
      const now = this.size(p);
      return own.map((s) => ({ key: s.name, label: (loc === 'en' ? s.nameEn : loc === 'sq' ? s.nameSq : null) || sizeName(loc, s.name), note: sizeNote(s, loc), price: s.price, on: s.name === now, id: p.id, size: s.name }));
    }
    const cm = teddyCm(p);
    if (!cm) return [];
    const by = new Map<number, ProductListItem>([[cm, p]]);
    for (const b of this.all()) { const c = teddyCm(b); if (c && !by.has(c) && b.colorFamily === p.colorFamily) by.set(c, b); }
    if (by.size < 2) return [];
    const unit = loc === 'mk' ? ['см', 'м'] : ['cm', 'm'], dot = (n: number) => String(n).replace('.', loc === 'en' ? '.' : ',');
    return [...by].sort((a, b) => a[0] - b[0]).map(([c, b]) => ({ key: String(c), label: c >= 100 ? `${dot(c / 100)} ${unit[1]}` : `${c} ${unit[0]}`, note: null, price: b.lowestPrice, on: b.id === p.id, id: b.id, size: null }));
  }
  resize(part: Part, c: SizeChoice): void {
    if (c.size) this.sized.update((m) => ({ ...m, [c.id]: c.size! }));
    if (c.id !== this.get(part)?.id) this.set(part, c.id);
    this.marketing.track('select_size', { page: 'build', part, value: c.price });
  }

  get(part: Part): ProductListItem | null {
    return part === 'main' ? this.main() : part === 'pal' ? this.pal() : this.little();
  }
  options(part: Part): ProductListItem[] {
    return part === 'main' ? this.mains() : part === 'pal' ? this.pals() : this.littles();
  }
  set(part: Part, id: string | null): void {
    this.ids.update((v) => ({ ...v, [part]: id }));
  }
  /** The next one that suits, on a tap. */
  next(part: Part, by = 1): void {
    const l = this.options(part);
    if (!l.length) return;
    const i = l.findIndex((p) => p.id === this.get(part)?.id);
    this.set(part, l[(i + by + l.length) % l.length].id);
  }
  /** "Изненади ме": another whole gift that goes together. */
  shuffle(): void {
    if (this.wish() && this.within(this.wish()!)) return;
    const pool = this.mains();
    if (!pool.length) return;
    const now = this.main()?.id, others = pool.filter((p) => p.id !== now);
    const pick = <T>(l: T[], top: number) => l[Math.floor(Math.random() * Math.min(top, l.length))];
    const m = pick(others.length ? others : pool, 14), sizes = sizesOf(m);
    // Any of its sizes, not always the smallest.
    if (sizes.length) this.sized.update((v) => ({ ...v, [m.id]: pick(sizes, sizes.length).name }));
    this.ids.set({ main: m.id });
    this.ids.set({ main: m.id, pal: Math.random() < 0.92 ? (pick(this.pals(), 4)?.id ?? null) : null });
    if (Math.random() < 0.55) this.set('little', pick(this.littles(), 5)?.id ?? null);
    this.marketing.track('build_shuffled', { n: ++this.rolls });
  }
  /** Start from a ready-made set and go on from there. */
  load(ids: readonly string[], sizes: readonly (string | null)[] = [], wish: MakerWish | null = null): void {
    this.wish.set(wish);
    this.shown = [];
    this.put(ids, sizes);
  }
  /** Another gift for the same budget; every fourth one a little over it. False when there is none. */
  private within(w: MakerWish): boolean {
    const key = (c: Combo) => c.items.map((p) => p.id).join(), now = this.items().map((p) => p.id).join();
    const more = w.max && this.rolls % 4 === 3 ? combos(this.all(), { ...w, max: littleOver(w.max), min: w.max + 1 }, 6) : [];
    // The best ones, then the same flowers with another teddy, so a small budget doesn't repeat itself at once.
    const best = combos(this.all(), w, 24), bears = new Set(best.flatMap((c) => c.items.filter((p) => kindOf(p) === 'bear').map((p) => p.id)));
    const fit = [...best, ...combos(this.all().filter((p) => !bears.has(p.id)), w, 12)];
    if (!fit.length && !more.length) return false;
    const fresh = (l: Combo[]) => l.filter((c) => !this.shown.includes(key(c)) && key(c) !== now);
    let l = fresh(more).length ? fresh(more) : fresh(fit);
    if (!l.length) { this.shown = []; l = fresh(fit); }
    // Only one gift fits: the same flowers with another teddy, if there is one.
    if (!l.length) l = fit;
    const c = l[Math.floor(Math.random() * Math.min(3, l.length))];
    this.shown.push(key(c));
    this.put(c.items.map((p) => p.id), c.sizes);
    this.marketing.track('build_shuffled', { n: ++this.rolls });
    return true;
  }
  private put(ids: readonly string[], sizes: readonly (string | null)[]): void {
    this.sized.update((v) => ({ ...v, ...Object.fromEntries(ids.flatMap((id, i) => (sizes[i] ? [[id, sizes[i]!]] : []))) }));
    const l = ids.map((id) => this.find(id)).filter((p): p is ProductListItem => !!p);
    const flowers = l.filter((p) => kindOf(p) !== 'bear').sort((a, b) => this.price(b) - this.price(a));
    this.ids.set({ main: flowers[0]?.id ?? undefined, pal: l.find((p) => kindOf(p) === 'bear')?.id ?? null, little: flowers[1]?.id ?? null });
  }
  reset(): void {
    this.wish.set(null);
    this.ids.set({});
  }
  readonly forName = computed(() => this.people.name());
}
