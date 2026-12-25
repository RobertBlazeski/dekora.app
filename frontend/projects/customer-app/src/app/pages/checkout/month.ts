import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { texts } from '../../core/texts';
import { MONTHS_LONG } from '../../shell/who.service';

export interface FarDay { iso: string; n: number; kind: 'home' | 'office' | 'none' }

/** Days further ahead, a month at a time. Six columns: there is no Sunday to choose. */
@Component({
  selector: 'app-month',
  template: `
    <div class="ms" role="group" [attr.aria-label]="t().month">
      @for (m of months(); track m.key) {<button type="button" class="ch" [class.on]="m.key === at()" [attr.aria-pressed]="m.key === at()" (click)="at.set(m.key)">{{ names()[m.month] }}</button>}
    </div>
    <div class="g">
      @for (w of t().wd; track w) {<small aria-hidden="true">{{ w }}</small>}
      @for (c of cells(); track $index) {
        @if (c) {<button type="button" [class.sel]="c.iso === chosen()" [class.of]="c.kind === 'office'" [disabled]="c.kind === 'none'" [attr.aria-pressed]="c.iso === chosen()" [attr.aria-label]="c.n + ' ' + names()[+at().slice(5) - 1] + (c.kind === 'office' ? ', ' + t().office : '')" (click)="pick.emit(c.iso)">{{ c.n }}</button>} @else {<span></span>}
      }
    </div>
    @if (valentine()) {<p><b>{{ t().val }}</b></p>}
    <p>{{ t().note }}</p>
  `,
  styles: `
    :host { display: block; margin-top: 8px; padding: 12px 8px 14px; border: 1px solid var(--color-line-strong); border-radius: 16px; animation: rise .3s var(--glide) both; }
    .ms { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 2px; } .ch { min-height: 48px; padding: 0 14px; &.on { background: var(--color-blush); border-color: var(--wine); color: var(--wine); font-weight: 600; } }
    .g { display: grid; grid-template-columns: repeat(6, 1fr); gap: 3px; margin-top: 12px; justify-items: center; small { padding: 6px 0; font: 400 14.5px/1 var(--text); color: var(--ink2); } }
    .g button { width: 100%; max-width: 62px; min-height: 48px; padding: 0; border: 1px solid transparent; border-radius: 12px; background: none; color: var(--ink); font: 500 17px/1 var(--text); cursor: pointer; transition: background .2s; &:disabled { color: #b9aaa8; cursor: default; } }
    .g .of { border-color: var(--color-line-rose); } .g .sel { background: var(--wine); border-color: var(--wine); color: #fff; }
    p { margin: 10px 8px 0; font-size: 15px; line-height: 1.45; color: var(--ink2); b { font-weight: 500; color: var(--ink); } }
  `,
})
export class Month {
  readonly days = input.required<FarDay[]>();
  readonly chosen = input<string | null>(null);
  readonly pick = output<string>();
  protected readonly names = texts(MONTHS_LONG);
  protected readonly months = computed(() => [...new Set(this.days().map((d) => d.iso.slice(0, 7)))].map((key) => ({ key, month: +key.slice(5) - 1 })));
  protected readonly at = linkedSignal(() => this.chosen()?.slice(0, 7) ?? this.days().at(14)?.iso.slice(0, 7) ?? '');
  /** The whole month from its first Monday; days that can't be chosen stay, greyed. */
  protected readonly cells = computed(() => {
    const [y, m] = this.at().split('-').map(Number);
    if (!m) return [];
    const by = new Map(this.days().map((d) => [d.iso, d])), out: (FarDay | null)[] = [];
    const first = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate();
    for (let i = 1; i < first; i++) out.push(null);
    for (let d = 1; d <= n; d++) {
      if (new Date(y, m - 1, d).getDay() === 0) continue;
      const iso = `${this.at()}-${String(d).padStart(2, '0')}`;
      out.push(by.get(iso) ?? { iso, n: d, kind: 'none' });
    }
    return out;
  });
  /** The 14th on a Sunday is simply missing here: say why, and which day is the last one for home. */
  protected readonly valentine = computed(() => this.at().endsWith('-02') && new Date(+this.at().slice(0, 4), 1, 14).getDay() === 0 && this.days().some((d) => d.iso === this.at() + '-12' && d.kind === 'home'));
  protected readonly t = texts({
    mk: { month: 'Месец', wd: ['пон', 'вто', 'сре', 'чет', 'пет', 'саб'], office: 'подигање во ELS', note: 'Заокружените денови се за подигање во канцеларија на ELS Kargo.', val: '14 февруари е недела и нема достава. Последен ден за дома е петок, 12 февруари.' },
    en: { month: 'Month', wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], office: 'office pickup', note: 'Outlined days are for pickup at an ELS Kargo office.', val: '14 February is a Sunday, with no delivery. The last day for home is Friday, 12 February.' },
    sq: { month: 'Muaji', wd: ['hën', 'mar', 'mër', 'enj', 'pre', 'sht'], office: 'marrje në zyrë', note: 'Ditët e rrethuara janë për marrje në një zyrë të ELS Kargo.', val: '14 shkurti është e diel dhe nuk ka dërgesa. Dita e fundit për në shtëpi është e premte, 12 shkurt.' },
  });
}
