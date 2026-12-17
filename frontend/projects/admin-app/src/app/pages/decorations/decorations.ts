import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { DecorTabs } from '../../components/decor-tabs/decor-tabs';

export interface DecorRequest {
  id: string;
  reference: string;
  status: Status;
  summary: string;
  base: string;
  balloonCount: number;
  sizesJson: string;
  eventType: string;
  eventDate: string | null;
  contactVia?: string;
  instagram?: string | null;
  source?: string;
  decorItemId?: string | null;
  eventTime: string | null;
  city: string;
  venue: string;
  indoor: boolean;
  customerName: string;
  phone: string;
  note: string | null;
  locale: string;
  previewUrl: string | null;
  attachmentsJson?: string;
  configJson?: string;
  quotedPrice: number | null;
  ownerNote: string | null;
  createdAt: string;
}

interface DecorSettings {
  enabled: boolean;
  minNoticeDays: number;
  allowSundays: boolean;
  cities: string[];
  blockedDates: string[];
}

type Status = 'New' | 'Contacted' | 'Confirmed' | 'Declined' | 'Done';
type View = Status | 'all';

const STATUS: { key: Status; label: string }[] = [
  { key: 'New', label: 'New' },
  { key: 'Contacted', label: 'Contacted' },
  { key: 'Confirmed', label: 'Confirmed' },
  { key: 'Done', label: 'Done' },
  { key: 'Declined', label: 'Declined' },
];

const BASES: Record<string, string> = { arch1: 'Arch panel', arch2: 'Two arch panels', ring: 'Hoop', sign: 'Welcome sign', mirror: 'Arched mirror', door: 'Door frame', pillars: 'Entrance pillars' };

/**
 * Decorations: requests from the decoration designer on the shop (/mk/decor-designer), and the
 * rules the designer's form follows (cities, notice, Sundays, busy days).
 */
@Component({
  selector: 'app-decorations',
  imports: [DatePipe, FormsModule, DecorTabs],
  templateUrl: './decorations.html',
  styleUrl: './decorations.scss',
})
export class Decorations {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  protected readonly statuses = STATUS;
  protected readonly shopUrl = ((environment as { shopUrl?: string }).shopUrl ?? 'http://localhost:4200') + '/mk/decor-designer';
  protected readonly requests = signal<DecorRequest[]>([]);
  protected readonly loaded = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly view = signal<View | null>(null);
  protected readonly open = signal<string | null>(null);
  protected readonly bigPhoto = signal<string | null>(null);
  protected readonly confirmDelete = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);

  protected readonly settings = signal<DecorSettings | null>(null);
  private savedSettings = '';
  protected readonly settingsDirty = computed(() => !!this.settings() && JSON.stringify(this.settings()) !== this.savedSettings);
  protected readonly settingsOpen = signal(false);
  protected readonly newCity = signal('');
  protected readonly newBlocked = signal('');

  protected readonly counts = computed(() => {
    const c: Record<string, number> = { all: this.requests().length };
    for (const s of STATUS) c[s.key] = this.requests().filter((r) => r.status === s.key).length;
    return c;
  });
  protected readonly activeView = computed<View>(() => this.view() ?? (this.counts()['New'] ? 'New' : 'all'));
  protected readonly shown = computed(() => {
    const v = this.activeView();
    return this.requests().filter((r) => v === 'all' || r.status === v);
  });

  constructor() {
    this.http.get<DecorRequest[]>(`${this.api}/decor-requests`).subscribe({
      next: (list) => {
        this.requests.set(list);
        this.loaded.set(true);
      },
      error: () => this.error.set('Could not load the requests. Is the API running?'),
    });
    this.http.get<DecorSettings>(`${this.api}/decor/settings`).subscribe((s) => {
      this.settings.set(s);
      this.savedSettings = JSON.stringify(s);
    });
  }

  // ---------- display ----------
  protected baseLabel(b: string): string {
    return BASES[b] ?? b;
  }
  protected sizes(r: DecorRequest): string {
    try {
      const s = JSON.parse(r.sizesJson) as Record<string, number>;
      return ['18', '12', '10', '5'].filter((k) => s[k]).map((k) => `${k}″ × ${s[k]}`).join(' · ');
    } catch {
      return '';
    }
  }
  /** The customer's own pictures (prints, sign background, standing figures). */
  protected attachments(r: DecorRequest): { kind: string; url: string }[] {
    try {
      const a = JSON.parse(r.attachmentsJson || '[]') as { kind: string; url: string }[];
      return Array.isArray(a) ? a.filter((x) => x && typeof x.url === 'string') : [];
    } catch {
      return [];
    }
  }
  protected attachLabel(kind: string): string {
    return ({ figure: 'Standing figure', sign: 'Sign picture', ring: 'Hoop print', print: 'Panel print' } as Record<string, string>)[kind] ?? 'Picture';
  }
  /** "From suggestion 2" when the customer started from a ready design. */
  protected origin(r: DecorRequest): string | null {
    try {
      const o = JSON.parse(r.configJson || '{}').origin as { start?: string; pick?: string; edited?: boolean } | undefined;
      if (!o || o.start !== 'suggest') return null;
      const n = (o.pick || '').split('#')[1];
      return `Started from suggestion${n ? ' ' + n : ''}${o.edited === false ? ', unchanged' : o.edited ? ', then edited' : ''}`;
    } catch {
      return null;
    }
  }
  protected date(iso: string | null): Date {
    return new Date(`${iso}T12:00:00`);
  }
  protected isSunday(iso: string | null): boolean {
    return !!iso && this.date(iso).getDay() === 0;
  }
  protected daysTo(iso: string): number {
    const d = this.date(iso);
    const t = new Date();
    t.setHours(12, 0, 0, 0);
    return Math.round((d.getTime() - t.getTime()) / 86_400_000);
  }
  protected tel(p: string): string {
    return `tel:${p.replace(/\s/g, '')}`;
  }
  /** 070 123 456 -> 38970123456 (wa.me and Viber need the international number). */
  protected intl(p: string): string {
    const d = p.replace(/[^\d+]/g, '');
    if (d.startsWith('+')) return d.slice(1);
    if (d.startsWith('00')) return d.slice(2);
    if (d.startsWith('0')) return '389' + d.slice(1);
    return d;
  }
  protected wa(p: string): string {
    return `https://wa.me/${this.intl(p)}`;
  }
  protected viber(p: string): string {
    return `viber://chat?number=%2B${this.intl(p)}`;
  }
  protected igUrl(h: string): string {
    return `https://ig.me/m/${h.replace(/^@/, '')}`;
  }
  protected igName(h: string): string {
    return '@' + h.replace(/^@/, '');
  }
  protected readonly contactLabels: Record<string, string> = { phone: 'a call', viber: 'Viber', wa: 'WhatsApp', ig: 'Instagram' };

  // ---------- actions ----------
  protected setStatus(r: DecorRequest, status: Status): void {
    this.patch(r, { status }, `${r.reference}: ${status.toLowerCase()}`);
  }
  protected saveQuote(r: DecorRequest, v: string): void {
    const n = Number(v);
    this.patch(r, { quotedPrice: v === '' ? -1 : Number.isFinite(n) ? n : -1 }, 'Price saved');
  }
  protected saveNote(r: DecorRequest, v: string): void {
    if ((r.ownerNote ?? '') === v) return;
    this.patch(r, { ownerNote: v }, 'Note saved');
  }
  private patch(r: DecorRequest, body: object, msg: string): void {
    this.http.patch<DecorRequest>(`${this.api}/decor-requests/${r.id}`, body).subscribe({
      next: (u) => {
        this.requests.update((l) => l.map((x) => (x.id === u.id ? u : x)));
        this.flash(msg);
      },
      error: () => this.flash('Could not save. Try again.'),
    });
  }
  protected remove(r: DecorRequest): void {
    this.http.delete(`${this.api}/decor-requests/${r.id}`).subscribe({
      next: () => {
        this.requests.update((l) => l.filter((x) => x.id !== r.id));
        this.confirmDelete.set(null);
        this.flash(`${r.reference} deleted`);
      },
      error: () => this.flash('Could not delete. Try again.'),
    });
  }
  protected copyBrief(r: DecorRequest): void {
    const text = `${r.reference}\n${r.summary}`;
    navigator.clipboard?.writeText(text).then(
      () => this.flash('Brief copied'),
      () => this.flash('Could not copy'),
    );
  }

  // ---------- settings ----------
  protected patchSettings(p: Partial<DecorSettings>): void {
    this.settings.update((s) => (s ? { ...s, ...p } : s));
  }
  protected addCity(): void {
    const c = this.newCity().trim();
    const s = this.settings();
    if (!c || !s || s.cities.includes(c)) return;
    this.patchSettings({ cities: [...s.cities, c] });
    this.newCity.set('');
  }
  protected removeCity(c: string): void {
    const s = this.settings();
    if (s) this.patchSettings({ cities: s.cities.filter((x) => x !== c) });
  }
  protected addBlocked(): void {
    const d = this.newBlocked();
    const s = this.settings();
    if (!d || !s || s.blockedDates.includes(d)) return;
    this.patchSettings({ blockedDates: [...s.blockedDates, d].sort() });
    this.newBlocked.set('');
  }
  protected removeBlocked(d: string): void {
    const s = this.settings();
    if (s) this.patchSettings({ blockedDates: s.blockedDates.filter((x) => x !== d) });
  }
  protected saveSettings(): void {
    const s = this.settings();
    if (!s) return;
    this.http.put<DecorSettings>(`${this.api}/decor/settings`, s).subscribe({
      next: (u) => {
        this.settings.set(u);
        this.savedSettings = JSON.stringify(u);
        this.flash('Saved. The designer uses it now ✓');
      },
      error: () => this.flash('Could not save. Try again.'),
    });
  }

  private timer: ReturnType<typeof setTimeout> | undefined;
  protected flash(m: string): void {
    this.toast.set(m);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.toast.set(null), 2600);
  }
}
