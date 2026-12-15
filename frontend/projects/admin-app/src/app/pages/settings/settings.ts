import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BusinessRules, SavedColor } from '@dekora/shared';
import { BusinessRulesApi } from '../../core/api/business-rules.api';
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

  protected readonly rules = signal<BusinessRules | null>(null);
  protected readonly colors = signal<SavedColor[]>([]);
  protected readonly newName = signal('');
  protected readonly newHex = signal('#8E1330');
  protected readonly days = [
    { d: 'Mon', mode: 'Home delivery' },
    { d: 'Tue', mode: 'Home delivery' },
    { d: 'Wed', mode: 'Home delivery' },
    { d: 'Thu', mode: 'Home delivery' },
    { d: 'Fri', mode: 'Home delivery' },
    { d: 'Sat', mode: 'Office pickup' },
    { d: 'Sun', mode: 'No delivery' },
  ];

  constructor() {
    inject(BusinessRulesApi).get().subscribe({ next: (r) => this.rules.set(r), error: () => {} });
    this.colorsApi.getAll().subscribe({ next: (c) => this.colors.set(c), error: () => {} });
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
