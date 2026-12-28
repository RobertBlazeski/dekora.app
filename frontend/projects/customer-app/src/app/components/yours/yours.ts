import { Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmText } from '@dekora/ui';
import { Person, PeopleService, Rel } from '../../core/people.service';
import { PicksService } from '../../core/picks.service';
import { fill, texts } from '../../core/texts';
import { NavService } from '../../shell/nav.service';
import { REL_TEXT, WhoService } from '../../shell/who.service';
import { Icon } from '../../ui/icon';
import { Card } from '../card/card';

/**
 * "За вашите луѓе": say who the gift is for and the shop suggests; save a name and a day and it
 * remembers, on this device. Somebody's day coming up is said here, with a few gifts for them.
 */
@Component({
  selector: 'fr-yours',
  imports: [RouterLink, EmText, Icon, Card],
  template: `
    <section class="y">
      <div class="hd">
        <h2><dk-em [text]="title()" /></h2>
        @if (soon(); as s) {<span class="day"><b>{{ s.person.day }}</b>{{ mon(s.person.month!) }}</span>}
      </div>
      <div class="who" role="group" [attr.aria-label]="t().whom">
        @for (p of people.all().slice(0, 6); track p.id) {<button type="button" class="ch" [class.on]="p.id === people.current()?.id" [attr.aria-pressed]="p.id === people.current()?.id" (click)="person(p)">{{ p.name }}</button>}
        @if (!people.all().length) {@for (r of rels; track r) {<button type="button" class="ch" [class.on]="people.rel() === r" [attr.aria-pressed]="people.rel() === r" (click)="rel(r)">{{ rt()[r] }}</button>}}
        @if (people.all().length) {<button type="button" class="ch add" (click)="who.ask(null, true)"><fr-i n="plus" [s]="18" [w]="2" />{{ t().add }}</button>}
      </div>
      <div class="rail list" #rl>@for (p of list(); track p.id) {<fr-card [p]="p" variant="rail" />}</div>
      <p class="ft"><a class="lnk" [routerLink]="nav.link('shop')">{{ people.name() ? fill(t().allN, { name: people.name() }) : t().all }}</a>
        @if (people.current(); as c) {@if (!c.day) {<button type="button" class="lnk" (click)="who.ask(c, true)">{{ fill(t().when, { name: c.name }) }}</button>} @else {<a class="lnk" [routerLink]="nav.link('mine')">{{ t().mine }}</a>}}
        @else if (!people.all().length) {<button type="button" class="lnk" (click)="who.ask(null, true)">{{ t().add }}</button>}</p>
    </section>
  `,
  styles: `
    :host { display: block; --side: 14px; }
    .y { padding-top: 34px; } .hd { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 0 var(--side); } h2 { margin: 0; font: 400 27px/1.16 var(--font-display); text-wrap: balance; }
    .day { flex: none; display: grid; justify-items: center; min-width: 56px; padding: 7px 10px 8px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); font-size: 14px; color: var(--ink2); b { font: 400 25px/1 var(--font-display); color: var(--wine); } }
    .who { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; padding: 0 var(--side); .ch { min-height: 44px; padding: 0 13px; font-size: 15px; } } .add { border-style: dashed; color: var(--wine); }
    .y .list { margin: 16px 0 0; padding-left: var(--side); padding-right: var(--side); scroll-padding-left: var(--side); align-items: flex-start; } .ft { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 22px; margin: 2px var(--side) 0; }
    @media (min-width: 900px) { :host { --side: 32px; } .y { padding-top: 56px; } h2 { font-size: 36px; } .y .list { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 20px; margin-top: 22px; overflow: visible; > :nth-child(n + 7) { display: none; } > * { min-width: 0; --rail-card: 100%; } } .ft { justify-content: flex-start; margin-top: 8px; } }
  `,
})
export class Yours {
  protected readonly people = inject(PeopleService);
  protected readonly picks = inject(PicksService);
  protected readonly nav = inject(NavService);
  protected readonly who = inject(WhoService);
  /** In two full rows on a small phone. */
  protected readonly rels: readonly Rel[] = ['gf', 'wife', 'mom', 'daughter', 'kid', 'sis', 'friend', 'him'];
  protected readonly rt = texts(REL_TEXT);
  protected readonly fill = fill;
  protected readonly t = texts({
    mk: {
      h: 'За *кого* барате подарок?', hr: 'Што би ѝ се *допаднало*', hn: 'Подароци за *{name}*', b: 'Роденденот на *{name}* е за {n} дена', b0: 'Денес е роденденот на *{name}*', b1: 'Утре е роденденот на *{name}*', a: 'Годишнината со *{name}* е за {n} дена', o: 'Важниот ден на *{name}* е за {n} дена',
      whom: 'За кого е подарокот', add: 'Додај име и датум', all: 'Сите подароци', allN: 'Сите подароци за {name}', when: 'Кога слави {name}?', mine: 'Моите луѓе и датуми', m: ['јан', 'фев', 'мар', 'апр', 'мај', 'јуни', 'јули', 'авг', 'сеп', 'окт', 'ное', 'дек'],
    },
    en: {
      h: 'Who is the gift *for*?', hr: 'What they might *like*', hn: 'Gifts for *{name}*', b: '*{name}’s* birthday is in {n} days', b0: '*{name}’s* birthday is today', b1: '*{name}’s* birthday is tomorrow', a: 'Your anniversary with *{name}* is in {n} days', o: '*{name}’s* big day is in {n} days',
      whom: 'Who the gift is for', add: 'Add a name and a date', all: 'All gifts', allN: 'All gifts for {name}', when: 'When does {name} celebrate?', mine: 'My people and dates', m: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    },
    sq: {
      h: 'Për *kë* kërkoni dhuratë?', hr: 'Çfarë mund t’i *pëlqejë*', hn: 'Dhurata për *{name+}*', b: 'Ditëlindja: *{name}*, pas {n} ditësh', b0: 'Sot është ditëlindja: *{name}*', b1: 'Nesër është ditëlindja: *{name}*', a: 'Përvjetori: *{name}*, pas {n} ditësh', o: 'Dita e veçantë: *{name}*, pas {n} ditësh',
      whom: 'Për kë është dhurata', add: 'Shto emër dhe datë', all: 'Të gjitha dhuratat', allN: 'Të gjitha dhuratat për {name+}', when: 'Kur feston {name}?', mine: 'Njerëzit dhe datat e mia', m: ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'korr', 'gush', 'sht', 'tet', 'nën', 'dhj'],
    },
  });
  /** The person's own day, when it's near. */
  protected readonly soon = computed(() => this.people.upcoming().find((u) => u.person.id === this.people.current()?.id && u.days <= 60) ?? null);
  protected readonly title = computed(() => {
    const s = this.soon(), t = this.t(), name = this.people.name();
    if (s) return fill(s.person.kind === 'anniv' ? t.a : s.person.kind === 'other' ? t.o : s.days === 0 ? t.b0 : s.days === 1 ? t.b1 : t.b, { name, n: s.days });
    return name ? fill(t.hn, { name }) : this.people.rel() ? t.hr : t.h;
  });
  /** The gift the owner put forward: first, until somebody is chosen. */
  readonly first = input<string | null>(null);
  protected readonly list = computed(() => {
    const l = this.picks.forNow(), f = !this.people.rel() && l.find((p) => p.id === this.first());
    return (f ? [f, ...l.filter((p) => p !== f)] : l).slice(0, 10);
  });

  private readonly rl = viewChild<ElementRef<HTMLElement>>('rl');
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Other suggestions start from the first one (a snapping row would keep hold of the old card).
    afterRenderEffect(() => {
      this.list();
      const r = this.rl()?.nativeElement;
      if (r) r.scrollLeft = 0;
    });
    // Somebody's day within a month: the visit starts with them.
    const near = this.people.upcoming()[0];
    if (near && near.days <= 30 && !this.people.current()) this.people.choose(near.person.id);
    afterNextRender(() => this.drift());
  }

  /**
   * On a phone the row moves on by itself, slowly, so it's clear there are more gifts to the
   * right; back to the start at the end. The first touch, wheel or key on it hands it over for
   * good. Only while it's on screen; never with reduced motion; nothing to do where it's a grid.
   */
  private drift(): void {
    const r = this.rl()?.nativeElement;
    if (!r || typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const SPEED = 24; // px a second
    let raf = 0, last = 0, pos = r.scrollLeft, wait = performance.now() + 1400, back = false, seen = false, over = false, done = false;
    const step = (t: number) => {
      raf = 0;
      if (done || !seen) return;
      const max = r.scrollWidth - r.clientWidth;
      if (Math.abs(r.scrollLeft - pos) > 3) pos = r.scrollLeft; // the suggestions changed and the row started again
      if (max > 4 && !over && t >= wait) {
        if (back) {
          back = false;
          pos = 0;
          r.scrollTo({ left: 0, behavior: 'smooth' });
          wait = t + 2600;
        } else {
          pos = Math.min(max, pos + (last ? Math.min(t - last, 50) : 0) * SPEED / 1000);
          r.scrollLeft = pos;
          if (pos >= max - 0.5) { back = true; wait = t + 1600; }
        }
      }
      last = t;
      raf = requestAnimationFrame(step);
    };
    const go = () => { if (!raf && !done && seen) { last = 0; raf = requestAnimationFrame(step); } };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }, { threshold: 0.4 });
    const stop = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      r.style.scrollSnapType = '';
      for (const k of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'focusin'] as const) r.removeEventListener(k, stop);
    };
    const hover = (e: PointerEvent) => { if (e.pointerType === 'mouse') over = e.type === 'pointerenter'; };
    r.style.scrollSnapType = 'none'; // snapping would pull the slow movement back to a card
    for (const k of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'focusin'] as const) r.addEventListener(k, stop, { passive: true });
    r.addEventListener('pointerenter', hover);
    r.addEventListener('pointerleave', hover);
    io.observe(r);
    this.destroyRef.onDestroy(stop);
  }
  protected mon(m: number): string {
    return this.t().m[m - 1];
  }
  protected person(p: Person): void {
    this.people.choose(p.id === this.people.current()?.id ? null : p.id);
  }
  protected rel(r: Rel): void {
    this.people.early.set(this.people.rel() === r ? null : r);
  }
}
