import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { formatDen } from '../core/money';
import { PicksService } from '../core/picks.service';
import { texts } from '../core/texts';

export interface SizeOption { key: string; label: string; note?: string | null; price: number; on: boolean }

/** Every size at once with its price and what's in it: one tap changes it. `slim`: only names and prices, for a card. */
@Component({
  selector: 'fr-size-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'group', '[attr.aria-label]': 't().size', '[class.slim]': 'slim()', '[style.--n]': 'options().length' },
  template: `@for (o of options(); track o.key) {<button type="button" [class.on]="o.on" [attr.aria-pressed]="o.on" (click)="picked.emit(o)"><b>{{ o.label }}</b>@if (o.note && !slim()) {<i>{{ o.note }}</i>}<span>{{ slim() ? num(o.price) : picks.den(o.price) }}</span></button>}`,
  styles: `
    :host { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; }
    button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 0; min-height: 56px; padding: 8px 4px; border: 1px solid var(--color-line-strong); border-radius: 14px; background: var(--color-card); color: var(--color-ink); font: 500 14px/1.2 var(--font-body); text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: border-color .2s, box-shadow .2s; }
    b { font-weight: 600; font-size: 16px; } i { font-style: normal; font-weight: 400; color: var(--color-muted); text-wrap: balance; } span { margin-top: auto; white-space: nowrap; }
    .on { border-color: var(--color-burgundy); box-shadow: inset 0 0 0 1px var(--color-burgundy); b, span { color: var(--color-burgundy); } span { font-weight: 600; } }
    :host(.slim) { gap: 5px; button { min-height: 48px; padding: 5px 0; border-radius: 12px; } b { font-size: 14px; white-space: nowrap; letter-spacing: -.02em; } }
  `,
})
export class SizeRow {
  readonly options = input.required<SizeOption[]>();
  readonly slim = input(false);
  readonly picked = output<SizeOption>();
  protected readonly picks = inject(PicksService);
  protected readonly num = formatDen;
  protected readonly t = texts({ mk: { size: 'Големина' }, en: { size: 'Size' }, sq: { size: 'Madhësia' } });
}
