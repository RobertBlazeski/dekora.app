import { BuilderSettingsPage } from './builder-settings';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DayKind, PRIVACY_CONTENT, REFUND_CONTENT, SavedColor, ShopSettings, TERMS_CONTENT, legalToText } from '@dekora/shared';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ShopSettingsApi } from '../../core/api/shop-settings.api';
import { SavedColorsApi } from '../../core/api/saved-colors.api';
import { Faq } from '../faq/faq';
import { Notifications } from '../notifications/notifications';

type Section = 'delivery' | 'builder' | 'marketing' | 'alerts' | 'contact' | 'legal' | 'colours' | 'account';
type LegalKey = 'terms' | 'privacy' | 'refund';
interface LegalRow { key: string; body: string; bodyEn: string | null; bodySq: string | null; updatedAt: string; }

/**
 * Settings (prototype AdminSettings.dc.html): section buttons (left column on computers,
 * wrapping chips on phones). Order alerts & team and Contact/FAQ reuse the existing editors.
 */
@Component({
  selector: 'app-settings',
  imports: [FormsModule, Notifications, Faq, BuilderSettingsPage],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly colorsApi = inject(SavedColorsApi);

  protected readonly sections: { key: Section; label: string; hint: string }[] = [
    { key: 'delivery', label: 'Delivery & coins', hint: 'ELS Kargo, days, Tetovo, Dekora coins' },
    { key: 'builder', label: 'Составете букет', hint: 'Bouquet builder: on/off, prices, colours we have' },
    { key: 'alerts', label: 'Order alerts & team', hint: 'Email, Telegram, WhatsApp · who can sign in' },
    { key: 'marketing', label: 'Instagram, ads & Google', hint: 'DM greeting, Meta Pixel, Analytics, Search Console' },
    { key: 'contact', label: 'Contact & FAQ', hint: 'Instagram, phones, questions' },
    { key: 'legal', label: 'Legal pages', hint: 'Terms, privacy, returns' },
    { key: 'colours', label: 'Colours', hint: 'Saved colour gallery for products' },
    { key: 'account', label: 'Your password', hint: 'Change the password you sign in with' },
  ];

  // ---------- your password ----------
  private readonly http = inject(HttpClient);
  protected readonly pwCurrent = signal('');
  protected readonly pwNew = signal('');
  protected readonly pwAgain = signal('');
  protected readonly pwShow = signal(false);
  protected readonly pwBusy = signal(false);
  protected readonly pwMsg = signal<{ ok: boolean; text: string } | null>(null);
  protected readonly pwRules = computed(() => {
    const p = this.pwNew();
    return { length: p.length >= 8, letter: /[a-zA-Zа-шА-Ш]/.test(p), digit: /\d/.test(p), same: !!p && p === this.pwAgain() };
  });
  protected changePassword(): void {
    const r = this.pwRules();
    if (!this.pwCurrent() || !r.length || !r.letter || !r.digit || !r.same) {
      this.pwMsg.set({ ok: false, text: 'Fill in your current password and a new one that meets all the rules.' });
      return;
    }
    this.pwBusy.set(true);
    this.pwMsg.set(null);
    this.http.post(`${environment.apiUrl}/auth/change-password`, { currentPassword: this.pwCurrent(), newPassword: this.pwNew() }).subscribe({
      next: () => {
        this.pwBusy.set(false);
        this.pwCurrent.set('');
        this.pwNew.set('');
        this.pwAgain.set('');
        this.pwMsg.set({ ok: true, text: 'Password changed. Use the new one next time you sign in.' });
      },
      error: (e) => {
        this.pwBusy.set(false);
        this.pwMsg.set({ ok: false, text: e?.error?.detail ?? 'Could not change the password. Try again.' });
      },
    });
  }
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
    this.loadLegal();
  }

  // ---------- Legal pages ----------
  protected readonly legalDocs: { key: LegalKey; label: string; path: string }[] = [
    { key: 'terms', label: 'Terms of sale', path: 'terms' },
    { key: 'privacy', label: 'Privacy', path: 'privacy' },
    { key: 'refund', label: 'Returns', path: 'refund-policy' },
  ];
  protected readonly legalKey = signal<LegalKey>('terms');
  protected readonly legalRows = signal<LegalRow[]>([]);
  protected readonly legalText = signal('');
  protected readonly legalSaving = signal(false);
  protected readonly legalMsg = signal<string | null>(null);
  protected readonly shopUrl = (environment as { shopUrl?: string }).shopUrl ?? 'http://localhost:4200';
  protected readonly legalRow = computed(() => this.legalRows().find((r) => r.key === this.legalKey()) ?? null);
  private builtIn(key: LegalKey): string {
    const set = key === 'privacy' ? PRIVACY_CONTENT : key === 'refund' ? REFUND_CONTENT : TERMS_CONTENT;
    return legalToText(set.mk);
  }
  private loadLegal(): void {
    this.http.get<LegalRow[]>(`${environment.apiUrl}/legal`).subscribe({
      next: (rows) => {
        this.legalRows.set(rows);
        this.pickLegal(this.legalKey());
      },
      error: () => {},
    });
  }
  protected pickLegal(key: LegalKey): void {
    this.legalKey.set(key);
    this.legalMsg.set(null);
    this.legalText.set(this.legalRows().find((r) => r.key === key)?.body ?? this.builtIn(key));
  }
  protected saveLegal(reset = false): void {
    this.legalSaving.set(true);
    const key = this.legalKey();
    this.http.put<LegalRow | null>(`${environment.apiUrl}/legal/${key}`, { body: reset ? '' : this.legalText(), bodyEn: null, bodySq: null }).subscribe({
      next: () => {
        this.legalSaving.set(false);
        this.legalMsg.set(reset ? 'Back to the standard text.' : 'Saved and translated. The shop shows it now ✓');
        this.loadLegal();
      },
      error: () => {
        this.legalSaving.set(false);
        this.legalMsg.set('Could not save. Try again.');
      },
    });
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
  /** The colour whose "Remove" is being confirmed (products using it keep their own copy). */
  protected readonly confirmColor = signal<string | null>(null);
  protected removeColor(c: SavedColor): void {
    this.confirmColor.set(null);
    this.colorsApi.delete(c.id).subscribe(() => this.colors.update((l) => l.filter((x) => x.id !== c.id)));
  }
}
