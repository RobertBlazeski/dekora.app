import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ContactInfo } from '@dekora/shared';
import { Observable, from, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { DecorItem, DecorItemsApi } from '../core/api/decor-items.api';
import { ContactInfoApi } from '../core/api/faq.api';
import { INSTAGRAM_HANDLE } from '../core/brand';
import { TranslationService } from '../i18n/translation.service';
import { Design, Line, Occ } from './designs';
import * as E from './engine';
import { picture } from './export';
import { dataUrl } from './fonts';
import { Work } from './store';
import { DECOR } from './words';

export type Via = 'phone' | 'viber' | 'wa' | 'ig';
export interface AskForm { date: string; time: string; city: string; venue: string; indoor: boolean; /** they said so themselves */ sure: boolean; name: string; phone: string; via: Via; ig: string; note: string; website: string }
interface Info { enabled: boolean; minNoticeDays: number; allowSundays: boolean; cities: string[]; busyDates: string[] }
export interface Sent { reference: string }
/** Kept on the device, so "Мое" can list what was asked for. */
export interface Kept { ref: string; date: string; city: string; title: string; at: string }
const KEPT = 'dekora.decorRequests';

/** Asking for a price: the same two requests the shop already receives (a design, or a photo from the gallery). */
@Injectable({ providedIn: 'root' })
export class DecorRequests {
  private readonly http = inject(HttpClient);
  private readonly items = inject(DecorItemsApi);
  private readonly contactApi = inject(ContactInfoApi);
  private readonly tr = inject(TranslationService);
  private readonly contact = signal<ContactInfo | null>(null);
  readonly info = signal<Info>({ enabled: true, minNoticeDays: 3, allowSundays: true, cities: ['Тетово', 'Гостивар', 'Скопје', 'Кичево'], busyDates: [] });
  readonly phone = computed(() => this.contact()?.phoneNumbers?.[0] ?? '');
  readonly insta = computed(() => this.contact()?.instagramHandle?.replace(/^@/, '').trim() || INSTAGRAM_HANDLE);
  readonly dm = computed(() => `https://ig.me/m/${this.insta()}`);
  readonly tel = computed(() => 'tel:' + this.phone().replace(/\s/g, ''));
  private asked = false;

  /** The owner's rules: cities, days already taken, how early to ask. */
  load(): void {
    if (this.asked) return;
    this.asked = true;
    this.http.get<Info>(`${environment.apiUrl}/decor/info`).subscribe({ next: (i) => i && this.info.set({ ...this.info(), ...i }), error: () => {} });
    this.contactApi.get().subscribe({ next: (c) => this.contact.set(c), error: () => {} });
  }

  remember(k: Kept): void {
    try {
      const v = JSON.parse(localStorage.getItem(KEPT) ?? '[]') as unknown;
      localStorage.setItem(KEPT, JSON.stringify([k, ...(Array.isArray(v) ? (v as Kept[]).filter((x) => x?.ref !== k.ref) : [])].slice(0, 10)));
    } catch { /* private mode */ }
  }
  private readonly intl = computed(() => { const d = this.phone().replace(/\D/g, ''); return d ? '389' + d.replace(/^(00)?389/, '').replace(/^0/, '') : ''; });
  readonly viber = computed(() => (this.intl() ? `viber://chat?number=%2B${this.intl()}` : ''));
  wa(text: string): string {
    return this.intl() ? `https://wa.me/${this.intl()}?text=${encodeURIComponent(text)}` : '';
  }

  /** The first day that can be asked for. */
  readonly earliest = computed(() => iso(new Date(Date.now() + this.info().minNoticeDays * 864e5)));

  design(w: Work, f: AskForm): Observable<Sent> {
    const occ = DECOR.mk.occ[w.ask.occ], G = E.countBalloons(w.d) as { list: unknown[]; cnt: Record<string, number> };
    const shot = picture(w.d, 1000).then(dataUrl).catch(() => null);
    return from(shot).pipe(
      switchMap((preview) => {
        const cfg = E.withoutPictures(w.d) as Record<string, unknown>;
        delete cfg['form'];
        cfg['origin'] = { start: 'fresh', pick: w.look, edited: null };
        return this.http.post<Sent>(`${environment.apiUrl}/decor-requests`, {
          config: JSON.stringify(cfg), summary: summary(w.d, w.ask.occ, f), base: w.d.base, balloonCount: G.list.length, sizes: { 18: G.cnt[18] || 0, 12: G.cnt[12] || 0, 10: G.cnt[10] || 0, 5: G.cnt[5] || 0 },
          eventType: occ, date: f.date, time: f.time || null, city: f.city.trim(), contactVia: f.via, instagram: f.via === 'ig' ? handle(f.ig) : null, venue: f.venue, indoor: f.indoor,
          name: f.name.trim(), phone: f.phone.trim(), note: f.note.trim(), locale: this.tr.currentLocale(), preview, images: [], website: f.website,
        });
      }),
    );
  }
  photo(it: Pick<DecorItem, 'id'>, f: AskForm): Observable<Sent> {
    return this.items.inquire(it.id, {
      name: f.name.trim(), phone: f.phone.trim(), contactVia: f.via, instagram: f.via === 'ig' ? handle(f.ig) : null, date: f.date || null, city: f.city.trim() || null,
      note: [f.time && `${f.time} ч.`, f.sure && (f.indoor ? 'внатре' : 'надвор'), f.venue.trim(), f.note.trim()].filter(Boolean).join(' · ').slice(0, 600) || null, locale: this.tr.currentLocale(), website: f.website,
    });
  }
  /** The words of the server when it has any, otherwise none. */
  static why(e: HttpErrorResponse): string {
    return (e.error && typeof e.error === 'object' && typeof e.error.detail === 'string' && e.error.detail) || '';
  }
}
export const iso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const handle = (h: string): string => h.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');

/** What the owner reads first, always in Macedonian. */
function summary(d: Design, occ: Occ, f: AskForm): string {
  const G = E.countBalloons(d) as { list: unknown[]; cnt: Record<string, number> }, B = E.BASES as Record<string, string[]>, ST = E.STYLES as Record<string, Record<string, string[]>>;
  const col = (h: string, l: unknown) => (l as [string, string][]).find((x) => x[1] === h)?.[0] ?? h, said = (l: Line[]) => l.map((x) => x.t).filter(Boolean).join(' / ');
  const arch = d.base === 'arch1' || d.base === 'arch2', biz = E.isBiz(d.base), via = { phone: 'Повик', viber: 'Viber', wa: 'WhatsApp', ig: 'Instagram' }[f.via];
  return [
    'Здраво Dekora! Сакам декорација:',
    `• ${B[d.base][0]} – ${ST[d.base][d.style[d.base]]?.[0] ?? ''}`,
    `• Бои: ${d.cols.map((c) => col(c, E.COLS)).join(', ')}`,
    d.strokes[d.base]?.length || d.rub?.[d.base]?.length || d.hand ? `• Нацртано со рака: ${[d.strokes[d.base]?.length ? 'балони' : '', d.hand && d.fstrokes[d.base]?.length ? 'цвеќиња' : '', d.rub?.[d.base]?.length ? 'тргнати делови' : ''].filter(Boolean).join(', ')} (точно како на сликата)` : '',
    `• Балони: ~${G.list.length} (${(E.SIZES as [number, string][]).filter(([k]) => G.cnt[k]).map(([k, l]) => `${l}×${G.cnt[k]}`).join(', ')})`,
    d.base === 'sign' ? `• Табла: ${said(d.sign.lines) || 'без текст'}` : (arch || (d.base === 'ring' && d.ringBack === 'print')) && said(d.vin.lines) ? `• Натпис: ${said(d.vin.lines)}` : '',
    d.base === 'arch2' && said(d.vin2.lines) ? `• Мал панел: ${said(d.vin2.lines)}` : '',
    arch ? `• Панел: ${(E.ARTS as Record<string, string[]>)[d.panel.big.art][0]}${d.panel.big.art === 'sbow' ? ` (${col(d.panel.big.acol, E.BOWCOLS)})` : ''}` : '',
    d.base === 'ring' ? `• Позадина на кругот: ${{ none: 'само круг', cloth: 'бело платно', drape: `драперија ${col(d.drape.col, E.DRAPECOLS).toLowerCase()}`, print: 'печатена табла' }[d.ringBack]}` : '',
    d.base === 'door' && d.biz.bow ? `• Машна: ${col(d.biz.bowcol, E.BOWCOLS)}` : '', d.base === 'pillars' ? `• Столбови: ${String(d.biz.h).replace('.', ',')} m` : '',
    d.fstrokes[d.base]?.length ? `• Цвеќиња: ${(E.FLOKINDS as Record<string, string>)[d.flo.kind].toLowerCase()}, ${d.flo.pal === 'match' ? 'во боите на балоните' : (E.FLOPAL as Record<string, string[]>)[d.flo.pal][0].toLowerCase()}` : '',
    d.neon.on && !biz && d.base !== 'mirror' ? `• Неон натпис: „${d.neon.t}“` : '',
    d.base === 'mirror' || (d.mirror.on && (arch || d.base === 'ring')) ? `• Огледало: ${said(d.mirror.lines) || 'без текст'}` : '',
    d.peds.n && !biz ? `• Златни постаменти: ${d.peds.n}` : '', d.num && !biz ? `• Број: ${d.num} (голем балон)` : '',
    `• Настан: ${DECOR.mk.occ[occ]}, ${f.date} ${f.time}, ${f.city}${f.venue ? ', ' + f.venue : ''} (${f.indoor ? 'внатре' : 'надвор'})`,
    `• ${f.name.trim()} ${f.phone.trim()}`, `• Контакт: ${via}${f.via === 'ig' ? ' @' + handle(f.ig) : ''}`,
  ].filter(Boolean).join('\n');
}
