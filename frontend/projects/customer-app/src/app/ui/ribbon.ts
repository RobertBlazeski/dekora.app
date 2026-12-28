import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';

export type RibbonTone = 'wine' | 'red' | 'pink' | 'gold' | 'cream' | 'lilac' | 'blue' | 'black' | 'brown' | 'beige';

/**
 * The words on the ribbon, said quietly: a small line in the handwriting of the vinyl letters.
 * `editable` makes it an ordinary field to write in. Never laid over a photo.
 */
@Component({
  selector: 'fr-ribbon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.ed]': 'editable()' },
  template: `
    @if (editable()) {
      <input #f type="text" [value]="text()" [placeholder]="placeholder()" [maxLength]="max()" [attr.aria-label]="label()" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done"
        (input)="typed.emit($any($event.target).value)" (focus)="on.set(true)" (blur)="on.set(false)" (keydown.enter)="$any($event.target).blur(); done.emit()" />
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4.5-1L19.500 8a2.100 2.100 0 0 0-3-3L5.500 16z" /></svg>
    } @else {
      <span class="w">{{ text() || placeholder() }}</span>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    input { display: block; width: 100%; height: 56px; padding: 0 46px 0 18px; border: 1px solid var(--color-line-strong); border-radius: 14px; background: var(--card); color: var(--wine); font: 400 25px/1 var(--hand-ribbon); outline: 0; transition: border-color .2s, box-shadow .2s; -webkit-appearance: none; &::placeholder { color: #a08f91; opacity: 1; } &:focus { border-color: var(--wine); box-shadow: var(--shadow-focus); } }
    svg { position: absolute; right: 16px; top: 50%; margin-top: -9px; color: var(--ink2); pointer-events: none; }
    .w { color: var(--wine); font: 400 23px/1.2 var(--hand-ribbon); }
  `,
})
export class Ribbon {
  readonly text = input('');
  readonly placeholder = input('');
  readonly tone = input<RibbonTone | string | null>('wine');
  readonly editable = input(false);
  readonly max = input(28);
  readonly label = input('');
  readonly still = input(false);
  readonly typed = output<string>();
  readonly done = output<void>();
  protected readonly on = signal(false);
  private readonly f = viewChild<ElementRef<HTMLInputElement>>('f');
  focus(): void {
    this.f()?.nativeElement.focus();
  }
}
/** The ribbon that suits a gift, from the shop's own colour families. */
export function ribbonTone(t: string | null | undefined): RibbonTone {
  return ({ red: 'wine', pink: 'pink', purple: 'lilac', gold: 'gold', cream: 'cream', beige: 'beige', brown: 'brown', blue: 'blue' } as Record<string, RibbonTone>)[t ?? ''] ?? 'wine';
}
