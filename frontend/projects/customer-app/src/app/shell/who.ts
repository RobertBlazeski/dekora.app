import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { BottomSheet, burst, canMove } from '@dekora/ui';
import { MarketingTagsService } from '../core/marketing-tags.service';
import { DateKind, PeopleService, Person, RELS, Rel } from '../core/people.service';
import { environment } from '../../environments/environment';
import { toCalendar } from '../core/calendar';
import { fill, texts } from '../core/texts';
import { MONTHS_LONG, REL_TEXT, WhoService } from './who.service';
import { NavService } from './nav.service';
import { Icon } from '../ui/icon';
import { Ribbon } from '../ui/ribbon';

/** The standalone preview runs in a frame that can't open files. */
const IN_PREVIEW = (environment as { preview?: boolean }).preview === true;
const texts3 = (t: { calB: string; calA: string; calO: string }, k: string) => (k === 'anniv' ? t.calA : k === 'other' ? t.calO : t.calB);
@Component({
  selector: 'fr-who',
  imports: [BottomSheet, Ribbon, Icon],
  template: `
    <dk-bottom-sheet [open]="who.open()" [label]="t().title" (closed)="who.open.set(false)">
      <div class="w">
        <h2 class="t2">{{ editing() ? t().edit : t().title }}</h2>
        @if (!editing() && people.all().length) {
          <div class="old">
            @for (p of people.all(); track p.id) {
              <button type="button" class="ch" [class.on]="p.id === people.current()?.id" (click)="pick(p)">{{ p.name }}</button>
            }
            @if (people.current()) {<button type="button" class="lnk" (click)="nobody()">{{ t().nobody }}</button>}
          </div>
          <p class="new">{{ t().another }}</p>
        }
        <fr-ribbon [text]="name()" [placeholder]="t().ph" [editable]="true" [max]="24" [label]="t().name" (typed)="name.set($event)" (done)="save()" />
        <div class="rel" role="group" [attr.aria-label]="t().rel">
          @for (r of rels; track r) {<button type="button" class="ch" [class.on]="rel() === r" [attr.aria-pressed]="rel() === r" (click)="rel.set(rel() === r ? null : r)">{{ rt()[r] }}</button>}
        </div>
        <div class="date" [class.date--on]="hasDate()">
          <span class="dt"><fr-i n="cal" /> <span><b>{{ t().dateT }}</b><small>{{ t().dateS }}</small></span></span>
          <div class="row">
            <select class="fld" [value]="kind()" [attr.aria-label]="t().what" (change)="kind.set($any($event.target).value)">
              <option value="bday">{{ t().bday }}</option><option value="anniv">{{ t().anniv }}</option><option value="other">{{ t().other }}</option>
            </select>
            <select class="fld" [value]="day()" [attr.aria-label]="t().day" (change)="day.set(+$any($event.target).value)">
              <option [value]="0">{{ t().day }}</option>@for (d of days(); track d) {<option [value]="d" [selected]="d === day()">{{ d }}</option>}
            </select>
            <select class="fld" [value]="month()" [attr.aria-label]="t().month" (change)="month.set(+$any($event.target).value)">
              <option [value]="0">{{ t().month }}</option>@for (m of months(); track m; let i = $index) {<option [value]="i + 1" [selected]="i + 1 === month()">{{ m }}</option>}
            </select>
          </div>
        </div>
        @if (hasDate() && name().trim()) {<button type="button" class="lnk cal" (click)="remind()"><fr-i n="cal" [s]="22" />{{ calText() }}</button>}
        <button type="button" class="b b--wide" [disabled]="!name().trim()" (click)="save()">{{ editing() ? t().saveIt : name().trim() ? fillName(t().go) : t().goEmpty }}</button>
        @if (editing(); as e) {<button type="button" class="lnk del" (click)="people.remove(e.id); who.open.set(false)"><fr-i n="trash" [s]="20" />{{ t().remove }}</button>}
        <p class="priv">{{ t().priv }}</p>
      </div>
    </dk-bottom-sheet>
  `,
  styles: `
    .w { display: grid; gap: 18px; padding: 6px 0 4px; }
    .t2 { font-size: 30px; }
    .old, .rel { display: flex; flex-wrap: wrap; gap: 8px; }
    .cal { margin: -4px 0 0; }
    .rel .ch, .old .ch { background: #fff; } .rel .ch.on, .old .ch.on { background: var(--wine); }
    .new { margin: 2px 0 -10px; font-weight: 700; }
    .date { padding: 16px; border-radius: 26px; background: var(--butter); }
    .dt { display: flex; gap: 12px; align-items: center; color: var(--ink); b { display: block; font: 400 19px/1.2 var(--show); } small { display: block; margin-top: 3px; font-size: 15px; line-height: 1.35; } }
    .row { display: grid; grid-template-columns: 1.35fr .8fr 1.2fr; gap: 8px; margin-top: 12px; }
    .fld { min-height: 52px; padding: 0 10px 0 14px; border-radius: 16px; font-size: 16px; appearance: none; -webkit-appearance: none; text-overflow: ellipsis; }
    .del { justify-self: center; color: var(--ink2); }
    .priv { margin: -4px 0 0; font-size: 14px; line-height: 1.4; color: var(--ink2); text-align: center; }
  `,
})
export class Who {
  protected readonly who = inject(WhoService);
  protected readonly people = inject(PeopleService);
  private readonly marketing = inject(MarketingTagsService);
  private readonly nav = inject(NavService);
  private readonly router = inject(Router);
  protected readonly rels = RELS;
  protected readonly rt = texts(REL_TEXT);
  protected readonly months = texts(MONTHS_LONG);
  protected readonly days = computed(() => Array.from({ length: [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][(this.month() || 1) - 1] }, (_, i) => i + 1));
  protected readonly editing = computed(() => this.who.person());
  protected readonly name = signal('');
  protected readonly rel = signal<Rel | null>(null);
  protected readonly kind = signal<DateKind>('bday');
  protected readonly day = signal(0);
  protected readonly month = signal(0);
  protected readonly hasDate = computed(() => this.day() > 0 && this.month() > 0);
  protected readonly t = texts({
    mk: {
      cal: 'Стави го во календарот на телефонот', calNo: 'Во овој преглед не може да се отвори календарот. На вистинскиот сајт може.', calNote: 'Време е за подарок. Нарачајте барем една недела порано:', calB: 'Роденденот на {name}', calA: 'Годишнината со {name}', calO: 'Важниот ден на {name}', title: 'Кого ќе израдуваме?', edit: 'Промени', another: 'Некој друг?', ph: 'Ана', name: 'Име', rel: 'Кој ви е?', nobody: 'Без име', go: 'Подароци за {name}', goEmpty: 'Напишете име', saveIt: 'Зачувај', remove: 'Избриши',
      dateT: 'Кога славиме?', dateS: 'Ќе го видите на почетната кога ќе се приближи.', what: 'Повод', bday: 'Роденден', anniv: 'Годишнина', other: 'Друг ден', day: 'Ден', month: 'Месец', priv: 'Имињата и датумите остануваат само на овој телефон.',
    },
    en: {
      cal: 'Put it in my phone’s calendar', calNo: 'This preview can’t open your calendar. The real site can.', calNote: 'Time for a gift. Order at least a week ahead:', calB: '{name}’s birthday', calA: 'Anniversary with {name}', calO: '{name}’s big day', title: 'Who is it for?', edit: 'Change', another: 'Someone else?', ph: 'Ana', name: 'Their name', rel: 'Who are they to you?', nobody: 'No name', go: 'Gifts for {name}', goEmpty: 'Write a name', saveIt: 'Save', remove: 'Delete',
      dateT: 'When do we celebrate?', dateS: 'It shows up on the home page when it gets close.', what: 'Occasion', bday: 'Birthday', anniv: 'Anniversary', other: 'Another day', day: 'Day', month: 'Month', priv: 'Names and dates stay on this phone only.',
    },
    sq: {
      cal: 'Vendose në kalendarin e telefonit', calNo: 'Kjo parapamje nuk mund ta hapë kalendarin. Faqja e vërtetë mundet.', calNote: 'Koha për një dhuratë. Porositni të paktën një javë më herët:', calB: 'Ditëlindja: {name}', calA: 'Përvjetori: {name}', calO: 'Dita e veçantë: {name}', title: 'Kë do ta gëzojmë?', edit: 'Ndrysho', another: 'Dikush tjetër?', ph: 'Ana', name: 'Emri', rel: 'Çfarë e keni?', nobody: 'Pa emër', go: 'Dhurata për {name+}', goEmpty: 'Shkruani një emër', saveIt: 'Ruaj', remove: 'Fshi',
      dateT: 'Kur festojmë?', dateS: 'Do ta shihni në ballinë kur të afrohet.', what: 'Rasti', bday: 'Ditëlindje', anniv: 'Përvjetor', other: 'Ditë tjetër', day: 'Dita', month: 'Muaji', priv: 'Emrat dhe datat mbeten vetëm në këtë telefon.',
    },
  });

  constructor() {
    effect(() => {
      if (!this.who.open()) return;
      untracked(() => {
        const p = this.who.person();
        this.calDone.set(false);
        this.name.set(p?.name ?? '');
        this.rel.set(p?.rel ?? null);
        this.kind.set(p?.kind ?? 'bday');
        this.day.set(p?.day ?? 0);
        this.month.set(p?.month ?? 0);
      });
    });
  }
  protected fillName(s: string): string {
    return fill(s, { name: this.name().trim() });
  }
  protected readonly calDone = signal(false);
  protected calText(): string {
    return this.calDone() ? this.t().calNo : this.t().cal;
  }
  /** The shop can only speak when it's open; the phone's calendar speaks by itself. */
  protected remind(): void {
    if (IN_PREVIEW) return this.calDone.set(true);
    const k = this.kind(), h = texts3(this.t(), k), site = environment.siteUrl.startsWith('http') ? environment.siteUrl : 'https://dekora.mk';
    toCalendar({ title: fill(h, { name: this.name().trim() }), note: this.t().calNote, day: this.day(), month: this.month(), url: site });
    this.marketing.track('date_to_calendar', { kind: k });
  }
  protected pick(p: Person): void {
    this.people.choose(p.id);
    this.who.open.set(false);
  }
  protected nobody(): void {
    this.people.choose(null);
    this.who.open.set(false);
  }
  protected save(): void {
    const n = this.name().trim();
    if (!n) return;
    const e = this.editing();
    if (e) this.people.patch(e.id, { name: n, rel: this.rel() });
    else {
      this.people.nameIt(n, this.rel());
      this.marketing.track('person_added', { rel: this.rel() ?? 'none' });
    }
    const id = e?.id ?? this.people.current()?.id;
    if (id && this.hasDate()) {
      this.people.patch(id, { kind: this.kind(), day: this.day(), month: this.month() });
      this.marketing.track('date_saved', { kind: this.kind() });
    }
    if (canMove()) burst('petal', innerWidth / 2, innerHeight * 0.55, { n: 16, speed: 260, spread: 2.4 });
    this.who.open.set(false);
    // "Подароци за Весна" shows them.
    if (!this.hasDate() && !['', 'shop', 'product', 'build', 'decorations', 'decor-designer', 'cart', 'checkout'].includes(this.nav.page())) void this.router.navigate(this.nav.link('shop'));
  }
}
