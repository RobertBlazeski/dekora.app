import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

interface SizeRow { roses: number; price: number; cm: number; gypsophila: number; bow: number }
interface Colour { mk: string; en: string; hex: string; shown: boolean; on: boolean }
interface BuilderSettings {
  on: boolean; maxExtras: number; sizes: SizeRow[]; roses: Colour[]; papers: Colour[];
  gypsophilaOn: boolean; ribbonOn: boolean; bowOn: boolean; crownOn: boolean; butterfliesOn: boolean; nameOn: boolean;
  crown: number; butterflies: { count: number; price: number }[]; name: { perCm: number; from: number; each: number };
  [k: string]: unknown;
}
interface Checked { price: number | null; lines: { text: string; price: number }[]; problem: string | null }

/** „51 роза, срце, гипсофила, Ана“: the bouquet the live example prices. */
const EXAMPLE = (() => {
  const s = JSON.stringify([51, 1, [0], 'mix', 0, 'T', 1, null, ['Ана', 0], null, 0, 0, '', '', 0]);
  return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
})();

/** Settings › „Составете букет“: the switch, the prices, what we have, the extras. Saved with one button. */
@Component({
  selector: 'app-builder-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './builder-settings.html',
  styleUrl: './builder-settings.scss',
})
export class BuilderSettingsPage {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/bouquet-builder`;
  protected readonly s = signal<BuilderSettings | null>(null);
  private saved = '';
  protected readonly dirty = computed(() => !!this.s() && JSON.stringify(this.s()) !== this.saved);
  protected readonly msg = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly example = signal<Checked | null>(null);
  protected readonly extras: { key: keyof BuilderSettings; label: string }[] = [
    { key: 'gypsophilaOn', label: 'Gypsophila around the roses' }, { key: 'ribbonOn', label: 'Ribbon with words' }, { key: 'nameOn', label: 'Name in gypsophila' },
    { key: 'bowOn', label: 'Satin bow on the roses' }, { key: 'crownOn', label: 'Gold crown' }, { key: 'butterfliesOn', label: 'Gold butterflies' },
  ];
  private t: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.http.get<{ settings: BuilderSettings }>(this.url).subscribe({
      next: (r) => { this.saved = JSON.stringify(r.settings); this.s.set(r.settings); this.price(); },
      error: () => this.msg.set('Could not load the builder settings.'),
    });
  }

  protected set(patch: Partial<BuilderSettings>): void {
    this.s.update((v) => (v ? { ...v, ...patch } : v));
    this.price();
  }
  protected flip(k: keyof BuilderSettings): void {
    const s = this.s();
    if (s) this.set({ [k]: !s[k] } as Partial<BuilderSettings>);
  }
  protected size(i: number, k: keyof SizeRow, v: unknown): void {
    this.s.update((s) => (s ? { ...s, sizes: s.sizes.map((z, j) => (j === i ? { ...z, [k]: Number(v) || 0 } : z)) } : s));
    this.price();
  }
  protected have(list: 'roses' | 'papers', i: number): void {
    this.s.update((s) => (s ? { ...s, [list]: s[list].map((c, j) => (j === i ? { ...c, on: !c.on } : c)) } : s));
    this.price();
  }
  protected fly(i: number, v: unknown): void {
    this.s.update((s) => (s ? { ...s, butterflies: s.butterflies.map((b, j) => (j === i ? { ...b, price: Number(v) || 0 } : b)) } : s));
  }
  protected name(k: 'perCm' | 'from' | 'each', v: unknown): void {
    this.s.update((s) => (s ? { ...s, name: { ...s.name, [k]: Number(v) || 0 } } : s));
    this.price();
  }

  /** The live example, priced by the server with these (unsaved) settings. */
  private price(): void {
    clearTimeout(this.t);
    this.t = setTimeout(() => {
      const s = this.s();
      if (s) this.http.post<Checked>(`${this.url}/try`, { settings: s, code: EXAMPLE }).subscribe({ next: (r) => this.example.set(r), error: () => this.example.set(null) });
    }, 350);
  }

  protected save(): void {
    const s = this.s();
    if (!s) return;
    this.busy.set(true);
    this.msg.set(null);
    this.http.put<BuilderSettings>(this.url, s).subscribe({
      next: (r) => { this.saved = JSON.stringify(r); this.s.set(r); this.busy.set(false); this.msg.set('Saved. The shop shows it within a minute.'); },
      error: (e) => { this.busy.set(false); this.msg.set(e?.error?.detail || 'Could not save. Check the numbers and try again.'); },
    });
  }
  protected den(n: number): string {
    return `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ден`;
  }
}
