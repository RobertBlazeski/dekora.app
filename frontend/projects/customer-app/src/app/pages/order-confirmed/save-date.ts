import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { DateKind, PeopleService } from '../../core/people.service';
import { fill, texts } from '../../core/texts';
import { MONTHS_LONG } from '../../shell/who.service';
import { Icon } from '../../ui/icon';
import { Ribbon } from '../../ui/ribbon';

/** The day this gift was for, kept on this device so the shop shows it when it comes round again. */
@Component({
  selector: 'fr-save-date',
  imports: [Icon, Ribbon],
  template: `
    @if (kept(); as k) {
      <div class="ok" role="status">
        <h2 class="t3">{{ fill(t()[k.kind === 'anniv' ? 'annivOf' : k.kind === 'other' ? 'dayOf' : 'bdayOf'], { name: k.name }) }}, {{ k.day }} {{ months()[k.month! - 1] }}</h2>
        <p>{{ t().done }}</p><button type="button" class="lnk" (click)="again.set(true)">{{ t().change }}</button>
      </div>
    } @else {
      <h2 class="t2">{{ who() ? fill(t().titleN, { name: who() }) : t().title }}</h2>
      <p class="lead">{{ t().sub }}</p>
      @if (!mine()) {<div class="rib"><span class="cu-lab">{{ t().name }}</span><fr-ribbon [text]="typed()" [placeholder]="t().ph" [editable]="true" [max]="24" [label]="t().name" (typed)="typed.set($event)" /></div>}
      <div class="kinds" role="group" [attr.aria-label]="t().what">
        @for (k of kinds; track k) {<button type="button" class="ch" [class.on]="kind() === k" [attr.aria-pressed]="kind() === k" (click)="kind.set(kind() === k ? null : k)">{{ t()[k] }}</button>}
      </div>
      <div class="dm">
        <span class="sl"><select class="fld" [attr.aria-label]="t().day" (change)="day.set(+$any($event.target).value)"><option [value]="0" [selected]="!day()">{{ t().day }}</option>@for (d of days(); track d) {<option [value]="d" [selected]="d === day()">{{ d }}</option>}</select><fr-i n="down" [s]="20" /></span>
        <span class="sl"><select class="fld" [attr.aria-label]="t().month" (change)="month.set(+$any($event.target).value)"><option [value]="0" [selected]="!month()">{{ t().month }}</option>@for (m of months(); track m; let i = $index) {<option [value]="i + 1" [selected]="i + 1 === month()">{{ m }}</option>}</select><fr-i n="down" [s]="20" /></span>
      </div>
      <button type="button" class="b b--wide" [disabled]="!ready()" (click)="save()">{{ t().save }}</button>
      <p class="priv">{{ t().priv }}</p>
    }
  `,
  styles: `
    :host { display: block; padding: 20px 18px 18px; border-radius: 22px; background: var(--color-sand); }
    .t2 { font-size: 23px; } .lead { margin: 8px 0 0; font-size: 15px; }
    .rib { margin-top: 4px; }
    .kinds { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 14px; .ch { min-height: 48px; } }
    .dm { display: grid; grid-template-columns: 1fr 1.4fr; gap: 8px; margin: 8px 0 12px; }
    .sl { position: relative; .fld { appearance: none; -webkit-appearance: none; } fr-i { position: absolute; right: 14px; top: 17px; color: var(--ink2); pointer-events: none; } }
    .priv { margin: 10px 0 0; font-size: 14.5px; line-height: 1.45; color: var(--ink2); text-align: center; }
    .ok p { margin: 6px 0 0; font-size: 15px; line-height: 1.45; color: var(--ink2); }
  `,
})
export class SaveDate {
  protected readonly people = inject(PeopleService);
  private readonly tags = inject(MarketingTagsService);
  /** The delivery day they chose (yyyy-MM-dd): a good guess for the day itself. */
  readonly near = input<string | null>(null);
  /** The gift just ordered carries the name of the person of this visit; otherwise whose day it is is asked. */
  readonly theirs = input(true);
  private readonly saved = signal<string | null>(null);
  protected readonly mine = computed(() => (this.theirs() ? this.people.name() : ''));
  protected readonly fill = fill;
  protected readonly kinds: readonly DateKind[] = ['bday', 'anniv', 'other'];
  protected readonly months = texts(MONTHS_LONG);
  protected readonly typed = signal('');
  protected readonly who = computed(() => this.mine() || this.typed().trim());
  protected readonly kind = signal<DateKind | null>(null);
  protected readonly day = linkedSignal(() => +(this.near()?.slice(8, 10) ?? 0));
  protected readonly month = linkedSignal(() => +(this.near()?.slice(5, 7) ?? 0));
  protected readonly days = computed(() => Array.from({ length: [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][(this.month() || 1) - 1] }, (_, i) => i + 1));
  protected readonly ready = computed(() => !!this.who() && !!this.kind() && this.day() > 0 && this.month() > 0);
  protected readonly again = signal(false);
  protected readonly kept = computed(() => {
    const id = this.saved(), p = id ? this.people.all().find((x) => x.id === id) : this.theirs() ? this.people.current() : null;
    return p?.day && p.month && !this.again() ? p : null;
  });
  protected readonly t = texts({
    mk: {
      title: 'Зачувајте го датумот', titleN: 'Зачувајте го датумот за {name}', sub: 'Догодина, кога ќе се приближи, ќе го видите на почетната страница.', ph: 'Напишете име', name: 'За кого е датумот?', what: 'Повод', bday: 'Роденден', anniv: 'Годишнина', other: 'Друг ден', day: 'Ден', month: 'Месец', save: 'Зачувај го датумот', change: 'Измени',
      priv: 'Останува само на овој уред. Не праќаме пораки.', bdayOf: 'Роденден: {name}', annivOf: 'Годишнина: {name}', dayOf: 'Ден за {name}', done: 'Зачувано. Ќе го видите на почетната страница кога ќе се приближи.',
    },
    en: {
      title: 'Save the date', titleN: 'Save the date for {name}', sub: "Next year, when it gets close, you'll see it on the home page.", ph: 'Write a name', name: 'Whose date is it?', what: 'Occasion', bday: 'Birthday', anniv: 'Anniversary', other: 'Another day', day: 'Day', month: 'Month', save: 'Save the date', change: 'Change',
      priv: "It stays on this device only. We don't send messages.", bdayOf: 'Birthday: {name}', annivOf: 'Anniversary: {name}', dayOf: 'A day for {name}', done: "Saved. You'll see it on the home page when it gets close.",
    },
    sq: {
      title: 'Ruajeni datën', titleN: 'Ruajeni datën për {name+}', sub: 'Vitin tjetër, kur të afrohet, do ta shihni në ballinë.', ph: 'Shkruani emrin', name: 'E kujt është data?', what: 'Rasti', bday: 'Ditëlindje', anniv: 'Përvjetor', other: 'Ditë tjetër', day: 'Dita', month: 'Muaji', save: 'Ruaje datën', change: 'Ndrysho',
      priv: 'Mbetet vetëm në këtë pajisje. Nuk dërgojmë mesazhe.', bdayOf: 'Ditëlindje: {name}', annivOf: 'Përvjetor: {name}', dayOf: 'Ditë për {name+}', done: 'U ruajt. Do ta shihni në ballinë kur të afrohet.',
    },
  });
  protected save(): void {
    if (!this.ready()) return;
    if (!this.mine()) this.people.nameIt(this.typed());
    const id = this.people.current()?.id;
    if (!id) return;
    this.people.patch(id, { kind: this.kind(), day: Math.min(this.day(), this.days().length), month: this.month() });
    this.saved.set(id);
    this.again.set(false);
    this.tags.track('date_saved', { kind: this.kind()!, page: 'order_confirmed' });
  }
}
