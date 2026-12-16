import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Quantity stepper: − n + with 40px buttons (Bag). */
@Component({
  selector: 'dk-qty-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="qty" role="group" [attr.aria-label]="label()">
      <button type="button" (click)="valueChange.emit(value() - 1)" [disabled]="value() <= min()" [attr.aria-label]="decLabel()">−</button>
      <span class="n" aria-live="polite">{{ value() }}</span>
      <button type="button" (click)="valueChange.emit(value() + 1)" [disabled]="value() >= max()" [attr.aria-label]="incLabel()">+</button>
    </div>
  `,
  styles: `
    .qty { display: inline-flex; align-items: center; border: 1px solid #D6C6BC; border-radius: 12px; background: #FFFDF9; height: 40px; }
    button { width: 40px; height: 38px; border: 0; background: transparent; font-size: 18px; color: #2B1E21; cursor: pointer; border-radius: 12px; }
    button:disabled { color: #C8BBBD; cursor: not-allowed; }
    button:not(:disabled):active { background: #F3E3DE; }
    .n { min-width: 22px; text-align: center; font-size: 15px; font-variant-numeric: tabular-nums; }
  `,
})
export class QtyStepper {
  readonly value = input(1);
  readonly min = input(1);
  readonly max = input(99);
  readonly label = input('Quantity');
  readonly decLabel = input('Fewer');
  readonly incLabel = input('More');
  readonly valueChange = output<number>();
}

/**
 * Empty state: line illustration, Playfair line with an italic word, short hint, primary CTA.
 * Project the CTA as content. `art`: 'gift' (Bag), 'heart' (Saved gifts), 'ribbon' (Not found).
 */
@Component({
  selector: 'dk-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty cu-a">
      @switch (art()) {
        @case ('gift') {
          <svg width="120" height="104" viewBox="0 0 120 104" fill="none" aria-hidden="true">
            <rect x="18" y="40" width="84" height="58" rx="8" stroke="#8E1330" stroke-width="1.6" />
            <rect x="12" y="28" width="96" height="16" rx="5" stroke="#8E1330" stroke-width="1.6" />
            <path d="M60 28v70" stroke="#8E1330" stroke-width="1.6" />
            <path d="M60 28c-8-16-26-20-26-8s26 8 26 8c0 0 26 4 26-8s-18-8-26 8" stroke="#C9A9A6" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        }
        @case ('heart') {
          <svg width="96" height="88" viewBox="0 0 24 24" fill="none" stroke="#8E1330" stroke-width=".9" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 7 5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.4 0 5.4 3.3 4 6.4C19 15.6 12 20 12 20z" />
          </svg>
        }
        @default {
          <svg class="hm-draw" width="220" height="80" viewBox="0 0 220 80" fill="none" aria-hidden="true">
            <path d="M4 60 C40 10 70 76 104 40 C118 26 126 14 136 28 C146 42 128 50 120 40 C112 30 140 14 164 30 C186 44 204 36 216 30" stroke="#8E1330" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        }
      }
      <p class="title"><ng-content select="[title]" /></p>
      <p class="hint"><ng-content select="[hint]" /></p>
      <div class="cta"><ng-content /></div>
    </div>
  `,
  styles: `
    .empty { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 40px 18px; }
    .title { margin: 22px 0 0; font-family: var(--font-display); font-size: 30px; line-height: 1.1; }
    .hint { margin: 10px 0 0; font-size: 15px; line-height: 1.55; color: #6E5F61; max-width: 300px; }
    .cta { margin-top: 22px; width: 100%; max-width: 320px; }
  `,
})
export class EmptyState {
  readonly art = input<'gift' | 'heart' | 'ribbon'>('gift');
}

/** "/mk/shop?category=Букети" → { path: '/mk/shop', query: { category: 'Букети' } } for routerLink + queryParams. */
export function splitLink(url: string): { path: string; query: Record<string, string> | null } {
  const [path, qs] = url.split('?');
  if (!qs) return { path, query: null };
  const query: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(qs)) query[k] = v;
  return { path, query };
}
