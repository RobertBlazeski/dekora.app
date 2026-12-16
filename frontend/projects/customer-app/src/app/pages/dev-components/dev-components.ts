import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  BalloonPreview,
  BottomSheet,
  Coin,
  CountdownStrip,
  EmptyState,
  Marquee,
  ProductCard,
  QtyStepper,
  RibbonPreview,
  SaveHeart,
} from '@dekora/ui';

/**
 * Hidden component gallery (build plan Phase 1): every shared component in every state, to be
 * compared side by side with the prototype. Not linked from anywhere; route /dev/components.
 */
@Component({
  selector: 'app-dev-components',
  imports: [SaveHeart, Coin, BottomSheet, CountdownStrip, Marquee, ProductCard, RibbonPreview, BalloonPreview, QtyStepper, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dev-components.html',
  styleUrl: './dev-components.scss',
})
export class DevComponents {
  protected readonly heart1 = signal(false);
  protected readonly heart2 = signal(true);
  protected readonly heartPlain = signal(false);
  protected readonly seg = signal(0);
  protected readonly sw1 = signal(false);
  protected readonly sw2 = signal(true);
  protected readonly mode = signal(0);
  protected readonly day = signal(4);
  protected readonly chip = signal(0);
  protected readonly qty = signal(1);
  protected readonly sheetOpen = signal(false);
  protected readonly name = signal('');
  protected readonly where = signal(false);

  protected readonly days = [
    ['Mon', '8', ''],
    ['Tue', '9', ''],
    ['Wed', '10', ''],
    ['Thu', '11', ''],
    ['Fri', '12', ''],
    ['Sat', '13', 'Office pickup'],
    ['Sun', '14', 'No delivery'],
  ] as const;

  protected readonly picks = [
    { name: 'Red rose bouquet', tag: '−20%', saved: false },
    { name: 'Heart balloon set', tag: 'New', saved: false },
    { name: 'Love gift box', tag: '', saved: true },
    { name: 'Blush peonies', tag: 'Bestseller', saved: false },
    { name: 'Roses in a hatbox', tag: '', saved: false },
  ];

  protected readonly countdownEnd = new Date(Date.now() + 47 * 86_400_000 + 5 * 3_600_000).toISOString();

  protected onName(e: Event): void {
    this.name.set((e.target as HTMLInputElement).value);
  }
}
