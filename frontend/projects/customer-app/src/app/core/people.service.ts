import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { ProductListItem } from '@dekora/shared';

export type Rel = 'gf' | 'wife' | 'mom' | 'daughter' | 'friend' | 'sis' | 'kid' | 'him' | 'other';
export const RELS: readonly Rel[] = ['gf', 'wife', 'mom', 'daughter', 'friend', 'sis', 'kid', 'him', 'other'];
export type DateKind = 'bday' | 'anniv' | 'other';

/** Somebody who gets gifts. Kept only on this device; nothing is sent anywhere. */
export interface Person {
  id: string;
  name: string;
  rel: Rel | null;
  kind: DateKind | null;
  day: number | null;
  month: number | null; // 1–12
  /** What was ordered for them from this device, newest first. */
  gave?: { id: string; at: number }[];
}

const KEY = 'dekora.people';
const NOW = 'dekora.for';

/**
 * Who the visitor is buying for. The name typed once on the ribbon follows them through the shop:
 * on the photos, on the ribbon of the gift, in the bag, and next year as a date worth remembering.
 */
@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly all = signal<Person[]>(this.read());
  private readonly id = signal<string | null>(this.browser ? this.get(NOW) : null);

  /** The person this visit is for, if one was named. */
  readonly current = computed(() => this.all().find((p) => p.id === this.id()) ?? null);
  readonly name = computed(() => this.current()?.name.trim() ?? '');
  /** Who they are to the visitor, said before any name was written. */
  readonly early = signal<Rel | null>(null);
  readonly rel = computed<Rel | null>(() => this.current()?.rel ?? this.early());

  /** Dates coming up, nearest first. */
  readonly upcoming = computed(() =>
    this.all()
      .filter((p) => p.day && p.month)
      .map((p) => ({ person: p, date: nextDate(p.day!, p.month!), days: daysTo(nextDate(p.day!, p.month!)) }))
      .sort((a, b) => a.days - b.days),
  );

  /** Name the person of this visit: an existing one with that name, the current one renamed, or a new one. */
  nameIt(name: string, rel?: Rel | null): void {
    const n = name.trim().slice(0, 24);
    const same = this.all().find((p) => p.name.toLowerCase() === n.toLowerCase());
    if (!n) return this.choose(null);
    if (same) {
      if (rel !== undefined) this.patch(same.id, { rel });
      return this.choose(same.id);
    }
    const p: Person = { id: Math.random().toString(36).slice(2, 10), name: n, rel: rel ?? this.early(), kind: null, day: null, month: null };
    this.save([p, ...this.all()].slice(0, 30));
    this.choose(p.id);
  }
  choose(id: string | null): void {
    this.id.set(id);
    this.put(NOW, id);
  }
  /** An order was placed: a gift lettered with somebody's name is theirs, the rest belongs to the person of this visit. */
  remember(lines: readonly { productId: string; lettering?: string | null }[]): void {
    const now = this.current()?.id, at = Date.now(), got = new Map<string, string[]>();
    for (const l of lines) {
      const words = ` ${(l.lettering ?? '').toLowerCase()} `;
      const to = this.all().find((p) => p.name.trim() && new RegExp(`[^\\p{L}]${p.name.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\p{L}]`, 'u').test(words))?.id ?? now;
      if (to) got.set(to, [...(got.get(to) ?? []), l.productId]);
    }
    if (got.size) this.save(this.all().map((p) => (got.has(p.id) ? { ...p, gave: [...got.get(p.id)!.map((id) => ({ id, at })), ...(p.gave ?? []).filter((g) => !got.get(p.id)!.includes(g.id))].slice(0, 40) } : p)));
  }
  /** When this gift was last ordered for the person of this visit. */
  gaveAt(productId: string): Date | null {
    const g = this.current()?.gave?.find((x) => x.id === productId);
    return g ? new Date(g.at) : null;
  }
  patch(id: string, p: Partial<Omit<Person, 'id'>>): void {
    this.save(this.all().map((x) => (x.id === id ? { ...x, ...p } : x)));
  }
  remove(id: string): void {
    this.save(this.all().filter((x) => x.id !== id));
    if (this.id() === id) this.choose(null);
  }

  private save(list: Person[]): void {
    this.all.set(list);
    this.put(KEY, JSON.stringify(list));
  }
  private put(k: string, v: string | null): void {
    if (!this.browser) return;
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* private mode: remembered until the page closes */
    }
  }
  private get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  private read(): Person[] {
    if (!this.browser) return [];
    try {
      const v = JSON.parse(this.get(KEY) ?? '[]');
      return Array.isArray(v) ? v.filter((p) => p && typeof p.name === 'string' && typeof p.id === 'string') : [];
    } catch {
      return [];
    }
  }
}

/** "подарок за сопруга", "for my mum": who a search is about, and what else it says. */
const WHO: [Rel, RegExp][] = [
  ['gf', /^(девојка(та)?|љубов(та)?|girlfriend|gf|dashura|dashur[aë]n)$/], ['wife', /^(сопруга(та)?|жена(та)?|wife|gruaj[aë]n?|gruan|grua)$/], ['mom', /^(мам[аои]|мајка(та)?|mum|mom|mother|mam[aië]n?|mami|mamin|n[eë]n[aeë]n?)$/],
  ['friend', /^(другарка(та)?|пријателка(та)?|friend|shoq[jeëa]+n?)$/], ['sis', /^(сестра(та)?|sister|motr[aë]n?|mot[eë]r)$/], ['daughter', /^(ќерка(та)?|ќерки(те)?|ќеркичка(та)?|daughter|vajz[aë]n?|bij[aë]n?)$/], ['kid', /^(дете(то)?|син(от)?|внук(а|от)?|бебе(то)?|child|kid|kids|son|baby|f[eë]mij[aeë]n?|djal[iëe]n?)$/], ['him', /^(маж(от)?|сопруг(от)?|дечко(то)?|татко(то)?|брат(от)?|другар(от)?|него|husband|boyfriend|dad|father|him|brother|burr[iëe]n?|bab[aië]n?|v[eë]lla(in)?)$/],
];
const FILL = /^(за|мојата|мојот|моето|мојата|ми|мое|подарок|подароци|на|нешто|for|my|a|gift|gifts|the|per|p[eë]r|dhurat[aeë]|dhurat[eë]|tim|time|sime)$/;
export function whoIn(q: string): { rel: Rel | null; rest: string } {
  let rel: Rel | null = null;
  const w = q.toLowerCase().split(/[\s,.!?]+/).filter(Boolean), rest: string[] = [];
  for (const x of w) {
    const hit: Rel | undefined = rel ? undefined : WHO.find(([, r]) => r.test(x))?.[0];
    if (hit) rel = hit;
    else rest.push(x);
  }
  return { rel, rest: rel ? rest.filter((x) => !FILL.test(x)).join(' ') : q };
}

export function nextDate(day: number, month: number, from = new Date()): Date {
  const t = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const d = new Date(t.getFullYear(), month - 1, day);
  return d < t ? new Date(t.getFullYear() + 1, month - 1, day) : d;
}
export const daysTo = (d: Date, from = new Date()): number => Math.round((+d - +new Date(from.getFullYear(), from.getMonth(), from.getDate())) / 864e5);

/** What tends to please whom, on top of the shop's own order: nothing is hidden, only moved up or down. */
const LIKES: Record<Rel, Partial<Record<string, number>>> = {
  gf: { bouquet: 3, box: 2, sweets: 1, bear: 0 },
  wife: { bouquet: 3, box: 3, sweets: 1, bear: -2 },
  mom: { bouquet: 4, box: 3, sweets: 1, bear: -4 },
  friend: { bouquet: 2, box: 3, sweets: 3, bear: 0 },
  sis: { bouquet: 2, box: 2, sweets: 3, bear: 1 },
  daughter: { bouquet: 2, box: 2, sweets: 3, bear: 1 },
  kid: { bear: 5, sweets: 3, box: 0, bouquet: -2 },
  him: { sweets: 4, box: 3, bear: 0, bouquet: -1 },
  other: {},
};
const FOR_KIDS = /stitch|hello kitty|киндер|kinder|мече/i;
const FOR_WOMEN = /шминка|balea|козметика|круна/i;
/** By name and colour: what makes a gift for a girlfriend another one than for a mother. */
const TASTE: Record<Rel, [RegExp, number][]> = {
  gf: [[/срце|валентајн|фотографии|101/i, 4], [/меч/i, 1]],
  wife: [[/фиока|101|сатенски|круна/i, 4], [/шминка/i, 2], [/stitch|kitty|киндер|kinder/i, -6]],
  mom: [[/круна|balea|пеперутка|купола|една роза/i, 5], [/срце|валентајн|stitch|kitty|киндер|kinder|меч|happy/i, -6]],
  friend: [[/шминка|raffaello|ferrero|киндер/i, 3], [/срце|валентајн|сакам/i, -4]],
  sis: [[/stitch|kitty|шминка|киндер/i, 4], [/валентајн|срце/i, -3]],
  // A sister's taste, with Stitch and Kinder a little higher.
  daughter: [[/stitch|kinder|киндер/i, 6], [/kitty|шминка/i, 4], [/валентајн|срце/i, -3]],
  kid: [[/stitch|kitty|киндер|kinder/i, 3]],
  him: [[/ferrero|raffaello|киндер|kinder/i, 4], [/kitty|stitch|розе|пеперутка/i, -5]],
  other: [],
};
export function likes(p: ProductListItem, rel: Rel | null, kind: string): number {
  if (!rel) return 0;
  let s = LIKES[rel][kind] ?? 0;
  if (rel === 'kid' && FOR_KIDS.test(p.name)) s += 3;
  if ((rel === 'kid' || rel === 'him') && FOR_WOMEN.test(p.name)) s -= 6;
  if (rel === 'kid' && p.categories.includes('Деца')) s += 2;
  for (const [re, n] of TASTE[rel]) if (re.test(p.name)) s += n;
  if (rel === 'mom' && p.categories.includes('Денот на жената')) s += 1;
  return s;
}
