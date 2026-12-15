import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DayKind, SavedColor, ShopSettings } from '@dekora/shared';
import { ShopSettingsApi } from '../../core/api/shop-settings.api';
import { SavedColorsApi } from '../../core/api/saved-colors.api';
import { Faq } from '../faq/faq';
import { Notifications } from '../notifications/notifications';

type Section = 'delivery' | 'alerts' | 'contact' | 'colours';

/**
 * Settings (prototype AdminSettings.dc.html): section buttons (left column on computers,
 * wrapping chips on phones). Order alerts & team and Contact/FAQ reuse the existing editors.
 */
@Component({
  selector: 'app-settings',
  imports: [FormsModule, Notifications, Faq],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly colorsApi = inject(SavedColorsApi);

  protected readonly sections: { key: Section; label: string; hint: string }[] = [
    { key: 'delivery', label: 'Delivery & coins', hint: 'ELS Kargo, days, Tetovo, Dekora coins' },
    { key: 'alerts', label: 'Order alerts & team', hint: 'Email, Telegram, WhatsApp · who can sign in' },
    { key: 'contact', label: 'Contact, FAQ & legal', hint: 'Instagram, phones, questions' },
    { key: 'colours', label: 'Colours', hint: 'Saved colour gallery for products' },
  ];
  protected readonly section = signal<Section>((this.route.snapshot.queryParamMap.get('s') as Section) || 'delivery');

  private readonly settingsApi = inject(ShopSettingsApi);
  /** Delivery & coins form (ShopSettings); saved with one button. */
  protected readonly shop = signal<ShopSettings | null>(null);
  private savedJson = '';
  protected readonly dirty = computed(() => !!this.shop() && JSON.stringify(this.shop()) !== this.savedJson);
  protected readonly saving = signal(false);
  protected readonly savedFlash = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly newClosed = signal('');
  protected readonly weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  protected readonly dayLabel: Record<DayKind, string> = { home: 'Home delivery', office: 'Office pickup', none: 'No delivery' };
  protected readonly colors = signal<SavedColor[]>([]);
  protected readonly newName = signal('');
  protected readonly newHex = signal('#8E1330');

  constructor() {
    this.settingsApi.get().subscribe({
      next: (s) => {
        this.shop.set(s);
        this.savedJson = JSON.stringify(s);
      },
      error: () => {},
    });
    this.colorsApi.getAll().subscribe({ next: (c) => this.colors.set(c), error: () => {} });
  }

  protected patch(p: Partial<ShopSettings>): void {
    this.shop.update((s) => (s ? { ...s, ...p } : s));
    this.saveError.set(null);
  }
  protected num(v: unknown, min = 0): number {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, n) : min;
  }
  /** Each weekday cycles Home delivery → Office pickup → No delivery. */
  protected cycleDay(i: number): void {
    const s = this.shop();
    if (!s) return;
    const order: DayKind[] = ['home', 'office', 'none'];
    const days = [...s.weekdays];
    days[i] = order[(order.indexOf(days[i]) + 1) % 3];
    this.patch({ weekdays: days });
  }
  protected addClosed(): void {
    const d = this.newClosed();
    const s = this.shop();
    if (!d || !s || s.closedDates.includes(d)) return;
    this.patch({ closedDates: [...s.closedDates, d].sort() });
    this.newClosed.set('');
  }
  protected removeClosed(d: string): void {
    const s = this.shop();
    if (s) this.patch({ closedDates: s.closedDates.filter((x) => x !== d) });
  }
  protected closedLabel(d: string): string {
    return new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }
  protected saveShop(): void {
    const s = this.shop();
    if (!s || this.saving()) return;
    this.saving.set(true);
    this.settingsApi.update(s).subscribe({
      next: (saved) => {
        this.shop.set(saved);
        this.savedJson = JSON.stringify(saved);
        this.saving.set(false);
        this.savedFlash.set(true);
        setTimeout(() => this.savedFlash.set(false), 2200);
      },
      error: (e) => {
        this.saving.set(false);
        this.saveError.set(e?.error?.detail ?? 'Could not save. Try again.');
      },
    });
  }

  protected pick(s: Section): void {
    this.section.set(s);
    this.router.navigate([], { queryParams: { s }, replaceUrl: true });
  }
  protected addColor(): void {
    const name = this.newName().trim();
    if (!name) return;
    this.colorsApi.save({ name, hexValue: this.newHex() }).subscribe((c) => {
      this.colors.update((l) => [...l, c]);
      this.newName.set('');
    });
  }
  protected removeColor(c: SavedColor): void {
    this.colorsApi.delete(c.id).subscribe(() => this.colors.update((l) => l.filter((x) => x.id !== c.id)));
  }
}
