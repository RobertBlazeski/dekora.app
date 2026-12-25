import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { formatDay } from '../core/dates';
import { texts } from '../core/texts';
import { TranslationService } from '../i18n/translation.service';
import { Icon } from '../ui/icon';
import { fill } from './fonts';
import { AskForm, DecorRequests, Sent, Via, iso } from './request';

/** City names stay Macedonian for the shop; the other languages see their own. */
const CITY: Record<string, [string, string]> = { Тетово: ['Tetovo', 'Tetovë'], Гостивар: ['Gostivar', 'Gostivar'], Скопје: ['Skopje', 'Shkup'], Кичево: ['Kičevo', 'Kërçovë'], Струга: ['Struga', 'Strugë'], Дебар: ['Debar', 'Dibër'], Охрид: ['Ohrid', 'Ohër'], Куманово: ['Kumanovo', 'Kumanovë'] };

/** "Ask for the price": when, where, who. Date and place are needed, a decoration is always set up somewhere. */
@Component({
  selector: 'fr-decor-ask',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (done(); as ref) {
      <div class="ok" role="status">
        <span class="tick"><fr-i n="check" [s]="32" [w]="2.2" /></span>
        <h3 class="t2">{{ t().okT }}</h3>
        <p class="ref">{{ t().ref }} <b>{{ ref }}</b></p>
        <ol>
          <li><span>1</span><div><b>{{ t().n1 }}</b>{{ fill(t().n1s, { d: when() }) }}</div></li>
          <li><span>2</span><div><b>{{ okText() }}</b>{{ via() === 'ig' ? t().n2ig : t().n2s }}</div></li>
          <li><span>3</span><div><b>{{ t().n3 }}</b>{{ t().n3s }}</div></li>
        </ol>
        <div class="fast">
          <p><b>{{ t().fast }}</b> {{ t().fastS }}</p>
          <div class="chs"><button type="button" class="ch" (click)="open('ig')"><fr-i n="ig" [s]="21" />{{ copied() === 'ig' ? t().pasted : 'Instagram' }}</button>@if (rq.wa('x')) {<a class="ch" [href]="rq.wa(ready())" target="_blank" rel="noopener">WhatsApp</a><button type="button" class="ch" (click)="open('viber')">{{ copied() === 'viber' ? t().pasted : 'Viber' }}</button>}</div>
        </div>
        <ng-content />
      </div>
    } @else {
      <form (submit)="$event.preventDefault(); send()" novalidate>
        <div class="f">
          <label [attr.for]="id + 'd'">{{ biz() ? t().dateB : t().date }}</label>
          <input [id]="id + 'd'" class="fld" type="date" [min]="strict() ? rq.earliest() : today" [value]="date()" (input)="date.set(v($event)); dated.emit(date())" [attr.aria-invalid]="bad('date')" [attr.aria-describedby]="id + 'de'" />
          <p class="say" [id]="id + 'de'" [class.err]="bad('date') || dateNote()">{{ bad('date') ? errors().date : dateNote() }}</p>
        </div>
        <div class="f" role="group" [attr.aria-label]="t().time">
          <span class="lb">{{ t().time }} <small>{{ t().opt }}</small></span>
          <div class="hrs">@for (h of hours; track h) {<button type="button" class="ch" [class.on]="!exact() && time() === h" [attr.aria-pressed]="!exact() && time() === h" (click)="exact.set(false); time.set(time() === h ? '' : h)">{{ h }}</button>}<button type="button" class="ch" [class.on]="exact()" [attr.aria-pressed]="exact()" (click)="exact.set(!exact()); time.set('')">{{ t().exact }}</button></div>
          @if (exact()) {<input class="fld" type="time" [attr.aria-label]="t().time" [value]="time()" (input)="time.set(v($event))" />}
        </div>
        <div class="f" role="group" [attr.aria-label]="t().city">
          <span class="lb">{{ t().city }}</span>
          <div class="chs">
            @for (c of rq.info().cities; track c) {<button type="button" class="ch" [class.on]="!other() && city() === c" [attr.aria-pressed]="!other() && city() === c" (click)="other.set(false); city.set(c)">{{ town(c) }}</button>}
            <button type="button" class="ch" [class.on]="other()" [attr.aria-pressed]="other()" (click)="other.set(true); city.set('')">{{ t().else }}</button>
          </div>
          @if (other()) {<input class="fld" [attr.aria-label]="t().cityPh" [placeholder]="t().cityPh" maxlength="60" [value]="city()" (input)="city.set(v($event))" />}
          @if (bad('city')) {<p class="say err">{{ errors().city }}</p>}
          <input class="fld" [attr.aria-label]="biz() ? t().venueB : t().venue" [placeholder]="biz() ? t().venueB : t().venue" maxlength="120" [value]="venue()" (input)="venue.set(v($event))" />
          <div class="chs">@for (x of [true, false]; track x) {<button type="button" class="ch" [class.on]="inside() === x" [attr.aria-pressed]="inside() === x" (click)="where.set(x)">{{ x ? t().inn : t().out }}</button>}</div>
        </div>
        <div class="two">
          <div class="f"><label [attr.for]="id + 'n'">{{ t().name }}</label><input [id]="id + 'n'" class="fld" autocomplete="name" maxlength="80" [value]="name()" (input)="name.set(v($event))" [attr.aria-invalid]="bad('name')" />@if (bad('name')) {<p class="say err">{{ errors().name }}</p>}</div>
          <div class="f"><label [attr.for]="id + 'p'">{{ t().phone }}</label><input [id]="id + 'p'" class="fld" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="070 123 456" [value]="phone()" (input)="phone.set(v($event))" [attr.aria-invalid]="bad('phone')" />@if (bad('phone')) {<p class="say err">{{ errors().phone }}</p>}</div>
        </div>
        <div class="f" role="group" [attr.aria-label]="t().via">
          <span class="lb">{{ t().via }}</span>
          <div class="chs">@for (x of vias; track x) {<button type="button" class="ch" [class.on]="via() === x" [attr.aria-pressed]="via() === x" (click)="via.set(x)">{{ x === 'phone' ? t().call : x === 'viber' ? 'Viber' : x === 'wa' ? 'WhatsApp' : 'Instagram' }}</button>}</div>
          @if (via() === 'ig') {<input class="fld" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" [attr.aria-label]="t().igP" [placeholder]="t().igP" [value]="ig()" (input)="ig.set(v($event))" [attr.aria-invalid]="bad('ig')" />@if (bad('ig')) {<p class="say err">{{ errors().ig }}</p>}}
        </div>
        @if (more()) {<div class="f"><label [attr.for]="id + 'm'">{{ t().note }}</label><textarea [id]="id + 'm'" class="fld" rows="3" maxlength="600" [placeholder]="t().notePh" [value]="note()" (input)="note.set(v($event))"></textarea></div>}
        @else {<button type="button" class="lnk" (click)="more.set(true)">{{ t().addNote }}</button>}
        <input class="hp" tabindex="-1" autocomplete="off" aria-hidden="true" [value]="website()" (input)="website.set(v($event))" />
        @if (fail(); as e) {<div class="no" role="alert"><p>{{ e }}</p><div class="chs"><a class="ch" [href]="rq.dm()" target="_blank" rel="noopener"><fr-i n="ig" [s]="21" />Instagram</a>@if (rq.phone()) {<a class="ch" [href]="rq.tel()"><fr-i n="phone" [s]="21" />{{ rq.phone() }}</a>}</div></div>}
        <button type="submit" class="b b--wide" [disabled]="busy()">{{ busy() ? t().sending : t().send }}</button>
        <p class="free">{{ t().free }}</p>
      </form>
    }
  `,
  styles: `
    :host { display: block; }
    form { display: grid; gap: 20px; }
    .f { display: grid; gap: 9px; min-width: 0; align-content: start; }
    label, .lb { font: 600 16px/1.2 var(--text); }
    .fld[aria-invalid='true'] { border-color: #b0122c; }
    input[type='date'] { appearance: none; min-width: 0; }
    .chs { display: flex; flex-wrap: wrap; gap: 8px; }
    .ch { min-height: 48px; font-size: 16px; }
    .two { display: grid; gap: 20px; }
    .say { margin: 0; font-size: 16px; line-height: 1.35; color: var(--ink2); &:empty { display: none; } } .err { color: #a80f2a; font-weight: 600; }
    .free { margin: -8px 0 0; font-size: 16px; line-height: 1.4; color: var(--ink2); text-align: center; text-wrap: balance; }
    .no { padding: 16px; border-radius: 16px; background: var(--color-sand-2); p { margin: 0 0 12px; font-weight: 600; line-height: 1.4; } .ch { box-shadow: none; } }
    .hrs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; .ch { justify-content: center; padding: 0 6px; } } small { font-size: 16px; font-weight: 500; color: var(--ink2); }
    ol { list-style: none; width: 100%; margin: 4px 0 0; padding: 0; display: grid; gap: 16px; text-align: left; li { display: grid; grid-template-columns: 40px 1fr; gap: 14px; font-size: 16px; line-height: 1.4; color: var(--ink2); } span { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--color-line-rose); color: var(--wine); font: 600 17px/1 var(--text); } b { display: block; color: var(--ink); font: 600 17px/1.3 var(--text); overflow-wrap: anywhere; } }
    .fast { width: 100%; padding: 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); text-align: left; p { margin: 0 0 12px; line-height: 1.4; } .chs { gap: 6px; } .ch { padding: 0 12px; } }
    .hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
    .lnk { justify-self: start; }
    .ok { display: grid; justify-items: center; gap: 14px; text-align: center; padding: 10px 0; .b { margin-top: 4px; } }
    .tick { display: grid; place-items: center; width: 66px; height: 66px; border-radius: 50%; background: var(--wine); color: #fff; }
    .ref { margin: 0; b { font-weight: 600; } }
    @media (min-width: 560px) { .two { grid-template-columns: 1fr 1fr; gap: 14px; } }
  `,
})
export class DecorAskForm {
  protected readonly rq = inject(DecorRequests);
  private readonly doc = inject(DOCUMENT);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tr = inject(TranslationService);
  /** What happens with the answers: a design or a photo from the gallery goes with them. */
  readonly go = input.required<(f: AskForm) => Observable<Sent>>();
  readonly indoor = input(true);
  /** A shop's opening, not a party. */
  readonly biz = input(false);
  /** What was asked for, in a few words (kept with the request on this device). */
  readonly what = input('');
  /** A drawn design follows the shop's settings (notice, Sundays, taken days), as the server does; a photo only needs a day that hasn't passed. */
  readonly strict = input(true);
  /** The day, as soon as it is known: it can stand on the welcome board. */
  readonly dated = output<string>();
  readonly sent = output<string>();
  protected readonly id = 'da' + Math.random().toString(36).slice(2, 7);
  protected readonly today = iso(new Date());
  protected readonly fill = fill;
  protected readonly vias: Via[] = ['phone', 'viber', 'wa', 'ig'];
  protected readonly date = signal('');
  protected readonly city = signal('');
  protected readonly other = signal(false);
  protected readonly venue = signal('');
  protected readonly hours = ['10:00', '12:00', '14:00', '16:00', '18:00', '19:00', '20:00'];
  protected readonly time = signal('');
  protected readonly exact = signal(false);
  protected readonly where = signal<boolean | null>(null);
  protected readonly inside = computed(() => this.where() ?? this.indoor());
  protected readonly copied = signal<'ig' | 'viber' | null>(null);
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly via = signal<Via>('phone');
  protected readonly ig = signal('');
  protected readonly note = signal('');
  protected readonly website = signal('');
  protected readonly more = signal(false);
  protected readonly tried = signal(false);
  protected readonly busy = signal(false);
  protected readonly fail = signal('');
  protected readonly done = signal('');
  protected readonly when = computed(() => (this.date() ? formatDay(this.date(), this.tr.currentLocale(), { weekday: 'long', month: 'long' }) : ''));
  /** Taken days and the shop's own rules, said before anything is sent. */
  protected readonly dateNote = computed(() => {
    const d = this.date(), i = this.rq.info(), t = this.t();
    if (!d) return '';
    if (!this.strict()) return d < iso(new Date()) ? t.ePast : '';
    if (d < this.rq.earliest()) return d < iso(new Date()) ? t.ePast : fill(t.eSoon, { n: i.minNoticeDays });
    if (i.busyDates.includes(d)) return t.eBusy;
    return !i.allowSundays && new Date(d + 'T12:00').getDay() === 0 ? t.eSun : '';
  });
  protected readonly errors = computed(() => {
    const t = this.t(), e: Partial<Record<'date' | 'city' | 'name' | 'phone' | 'ig', string>> = {};
    if (!this.date()) e.date = t.eDate;
    else if (this.dateNote()) e.date = this.dateNote();
    if (!this.city().trim()) e.city = t.eCity;
    if (this.name().trim().length < 2) e.name = t.eName;
    if (this.phone().replace(/\D/g, '').length < 8) e.phone = t.ePhone;
    if (this.via() === 'ig' && !/^@?[A-Za-z0-9._]{2,30}$/.test(this.ig().trim())) e.ig = t.eIg;
    return e;
  });
  constructor() {
    this.rq.load();
  }
  protected bad(k: 'date' | 'city' | 'name' | 'phone' | 'ig'): boolean {
    return this.tried() && !!this.errors()[k];
  }
  protected v(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
  protected okText(): string {
    const t = this.t();
    return fill({ phone: t.ok_phone, viber: t.ok_viber, wa: t.ok_wa, ig: t.ok_ig }[this.via()], { p: this.via() === 'ig' ? '@' + this.ig().trim().replace(/^@/, '') : this.phone().trim() });
  }
  /** The message to send first, for those who don't want to wait. */
  protected readonly ready = computed(() => fill(this.t().msg, { ref: this.done(), d: this.when(), c: this.town(this.city().trim()), name: this.name().trim() }));
  protected async open(k: 'ig' | 'viber'): Promise<void> {
    try { await navigator.clipboard.writeText(this.ready()); this.copied.set(k); setTimeout(() => this.copied.set(null), 5000); } catch { /* blocked: the conversation still opens */ }
    setTimeout(() => (k === 'ig' ? this.doc.defaultView?.open(this.rq.dm(), '_blank', 'noopener') : (this.doc.location.href = this.rq.viber())), 600);
  }
  protected town(c: string): string {
    const l = this.tr.currentLocale();
    return l === 'mk' ? c : (CITY[c]?.[l === 'sq' ? 1 : 0] ?? c);
  }
  protected send(): void {
    this.tried.set(true);
    this.fail.set('');
    if (this.busy()) return;
    if (Object.keys(this.errors()).length) {
      setTimeout(() => { const e = this.el.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"], .err'); e?.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (e?.matches('input')) e.focus({ preventScroll: true }); });
      return;
    }
    if (!this.rq.info().enabled) return this.fail.set(this.t().off);
    this.busy.set(true);
    this.go()({ date: this.date(), time: this.time(), city: this.city(), venue: this.venue().trim(), indoor: this.inside(), sure: this.where() !== null, name: this.name(), phone: this.phone(), via: this.via(), ig: this.ig(), note: this.note(), website: this.website() }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.done.set(r.reference || '✓');
        this.rq.remember({ ref: r.reference, date: this.date(), city: this.city().trim(), title: this.what(), at: new Date().toISOString() });
        this.sent.emit(r.reference);
        setTimeout(() => this.el.nativeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        // the server speaks Macedonian: its reasons are said in the language of the page
        const t = this.t(), why = DecorRequests.why(e);
        this.fail.set(e.status === 429 ? t.eMany : /зафатен/.test(why) ? t.eBusy : /недела/i.test(why) ? t.eSun : /исклучени/.test(why) ? t.off : t.eSend);
      },
    });
  }
  protected readonly t = texts({
    mk: {
      date: 'Кога е прославата?', city: 'Каде?', else: 'Друго место', cityPh: 'Кое место?', venue: 'Сала, ресторан или адреса', name: 'Вашето име', phone: 'Телефон', via: 'Како да ви одговориме?', call: 'Со повик', igP: 'Вашиот Instagram профил', addNote: 'Додајте порака', note: 'Порака', notePh: 'На пример: балоните да се малку пониско, ќе има и торта.',
      send: 'Прашај за цена', sending: 'Се испраќа…', free: 'Бесплатно и без обврска. Датумот и цената ги договараме заедно, пред да потврдите.',
      eDate: 'Изберете датум.', ePast: 'Тој датум е поминат.', eSoon: 'Ни требаат барем {n} дена за подготовка. Изберете подоцнежен датум.', eBusy: 'Тој ден веќе имаме прослава. Изберете друг датум или пишете ни.', eSun: 'За недела не примаме барања преку сајтот. Изберете друг ден или пишете ни на Instagram.',
      eCity: 'Изберете каде е прославата.', eName: 'Напишете го вашето име.', ePhone: 'Напишете телефон, на пример 070 123 456.', eIg: 'Напишете го профилот, на пример @ana.petrova', eSend: 'Барањето не се испрати. Пробајте пак или пишете ни директно.', eMany: 'Премногу обиди. Почекајте малку и пробајте пак.', off: 'Барањата преку сајтот се моментално исклучени. Пишете ни директно.',
      dateB: 'Кога е отворањето?', time: 'Во колку часот?', opt: 'ако знаете', exact: 'Друго', venueB: 'Адреса на локалот', inn: 'Внатре', out: 'Надвор',
      n1: 'Проверуваме дали сме слободни', n1s: '{d}.', n2s: 'Со цената и деталите.', n2ig: 'Со цената и деталите. Погледнете и во „Барања за пораки“.', n3: 'Потврдувате и ние доаѓаме', n3s: 'Плаќате во готово на денот, ништо однапред.', fast: 'Сакате побрзо?', fastS: 'Пишете ни прво вие, пораката е веќе напишана.', pasted: 'Копирано, залепете', msg: 'Здраво Dekora! Го испратив барањето {ref} за декорација, {d} ({c}). Моето име е {name}.',
      okT: 'Барањето е кај нас', ref: 'Број на барање', ok_phone: 'Во рок од 24 часа ве повикуваме на {p}', ok_viber: 'Во рок од 24 часа ви пишуваме на Viber ({p})', ok_wa: 'Во рок од 24 часа ви пишуваме на WhatsApp ({p})', ok_ig: 'Во рок од 24 часа ви пишуваме на Instagram ({p})',
    },
    en: {
      date: 'When is the party?', city: 'Where?', else: 'Somewhere else', cityPh: 'Which place?', venue: 'Hall, restaurant or address', name: 'Your name', phone: 'Phone', via: 'How should we answer?', call: 'By phone', igP: 'Your Instagram profile', addNote: 'Add a message', note: 'Message', notePh: 'For example: the balloons a little lower, there will be a cake too.',
      send: 'Ask for the price', sending: 'Sending…', free: 'Free and with no obligation. We agree on the date and the price together before you confirm.',
      eDate: 'Choose a date.', ePast: 'That date has passed.', eSoon: 'We need at least {n} days to prepare. Choose a later date.', eBusy: 'We already have a party that day. Choose another date or write to us.', eSun: 'Sundays can’t be requested on the site. Choose another day or write to us on Instagram.',
      eCity: 'Choose where the party is.', eName: 'Write your name.', ePhone: 'Write a phone number, for example 070 123 456.', eIg: 'Write the profile, for example @ana.petrova', eSend: 'The request was not sent. Try again or write to us directly.', eMany: 'Too many tries. Wait a little and try again.', off: 'Requests on the site are switched off right now. Write to us directly.',
      dateB: 'When is the opening?', time: 'At what time?', opt: 'if you know', exact: 'Other', venueB: 'Address of the shop', inn: 'Indoors', out: 'Outdoors',
      n1: 'We check if we are free', n1s: '{d}.', n2s: 'With the price and the details.', n2ig: 'With the price and the details. Look in “Message requests” too.', n3: 'You confirm and we come', n3s: 'You pay in cash on the day, nothing in advance.', fast: 'Want it faster?', fastS: 'Write to us first, the message is already written.', pasted: 'Copied, paste it', msg: 'Hello Dekora! I sent the request {ref} for a decoration, {d} ({c}). My name is {name}.',
      okT: 'We have your request', ref: 'Request number', ok_phone: 'Within 24 hours we call you on {p}', ok_viber: 'Within 24 hours we write to you on Viber ({p})', ok_wa: 'Within 24 hours we write to you on WhatsApp ({p})', ok_ig: 'Within 24 hours we write to you on Instagram ({p})',
    },
    sq: {
      date: 'Kur është festa?', city: 'Ku?', else: 'Vend tjetër', cityPh: 'Cili vend?', venue: 'Salla, restoranti ose adresa', name: 'Emri juaj', phone: 'Telefoni', via: 'Si t’ju përgjigjemi?', call: 'Me telefon', igP: 'Profili juaj në Instagram', addNote: 'Shtoni një mesazh', note: 'Mesazhi', notePh: 'Për shembull: balonat pak më poshtë, do të ketë edhe tortë.',
      send: 'Pyet për çmimin', sending: 'Po dërgohet…', free: 'Falas dhe pa detyrim. Datën dhe çmimin i caktojmë bashkë, para se të konfirmoni.',
      eDate: 'Zgjidhni datën.', ePast: 'Ajo datë ka kaluar.', eSoon: 'Na duhen të paktën {n} ditë për përgatitje. Zgjidhni një datë më të vonë.', eBusy: 'Atë ditë kemi tashmë një festë. Zgjidhni datë tjetër ose na shkruani.', eSun: 'Të dielave nuk pranojmë kërkesa në faqe. Zgjidhni ditë tjetër ose na shkruani në Instagram.',
      eCity: 'Zgjidhni ku është festa.', eName: 'Shkruani emrin tuaj.', ePhone: 'Shkruani telefonin, për shembull 070 123 456.', eIg: 'Shkruani profilin, për shembull @ana.petrova', eSend: 'Kërkesa nuk u dërgua. Provoni përsëri ose na shkruani drejtpërdrejt.', eMany: 'Shumë përpjekje. Prisni pak dhe provoni përsëri.', off: 'Kërkesat në faqe janë çaktivizuar për momentin. Na shkruani drejtpërdrejt.',
      dateB: 'Kur është hapja?', time: 'Në çfarë ore?', opt: 'nëse e dini', exact: 'Tjetër', venueB: 'Adresa e lokalit', inn: 'Brenda', out: 'Jashtë',
      n1: 'Kontrollojmë nëse jemi të lirë', n1s: '{d}.', n2s: 'Me çmimin dhe detajet.', n2ig: 'Me çmimin dhe detajet. Shikoni edhe te “Kërkesat për mesazhe”.', n3: 'Ju konfirmoni dhe ne vijmë', n3s: 'Paguani me para në dorë atë ditë, asgjë paraprakisht.', fast: 'Dëshironi më shpejt?', fastS: 'Na shkruani ju të parët, mesazhi është gati.', pasted: 'U kopjua, ngjiteni', msg: 'Përshëndetje Dekora! Dërgova kërkesën {ref} për dekorim, {d} ({c}). Emri im është {name}.',
      okT: 'Kërkesa juaj arriti', ref: 'Numri i kërkesës', ok_phone: 'Brenda 24 orëve ju telefonojmë në {p}', ok_viber: 'Brenda 24 orëve ju shkruajmë në Viber ({p})', ok_wa: 'Brenda 24 orëve ju shkruajmë në WhatsApp ({p})', ok_ig: 'Brenda 24 orëve ju shkruajmë në Instagram ({p})',
    },
  });
}
