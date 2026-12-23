import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ContactInfo, resolveAssetUrl, resolveLocalizedText } from '@dekora/shared';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DecorItem, DecorItemsApi } from '../../core/api/decor-items.api';
import { ContactInfoApi } from '../../core/api/faq.api';
import { INSTAGRAM_HANDLE } from '../../core/brand';
import { SITE_URL, SeoService } from '../../core/seo.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

type Via = 'phone' | 'viber' | 'wa' | 'ig';

/**
 * One showcase decoration: photos, description and two ways to ask for a price — a short form
 * (the owner gets it in the Decorations inbox, by email and Telegram) or a ready message for
 * Instagram / WhatsApp / Viber, so nobody has to wait for the shop to write first.
 */
@Component({
  selector: 'app-decoration',
  imports: [TranslatePipe, RouterLink],
  templateUrl: './decoration.html',
  styleUrl: './decoration.scss',
})
export class Decoration {
  private readonly api = inject(DecorItemsApi);
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  protected readonly translation = inject(TranslationService);

  protected readonly item = signal<DecorItem | null>(null);
  protected readonly missing = signal(false);
  protected readonly photo = signal(0);
  protected readonly zoom = signal(false);
  protected readonly contact = signal<ContactInfo | null>(null);

  // form
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly via = signal<Via>('phone');
  protected readonly ig = signal('');
  protected readonly date = signal('');
  protected readonly city = signal('');
  protected readonly note = signal('');
  protected readonly website = signal('');
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly sentRef = signal<string | null>(null);
  protected readonly copied = signal<'ig' | 'viber' | 'link' | null>(null);

  protected readonly vias: Via[] = ['phone', 'viber', 'wa', 'ig'];
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (this.name().trim().length < 2) e['name'] = 'ui.dd.errName';
    if (this.phone().replace(/\D/g, '').length < 8) e['phone'] = 'ui.dd.errPhone';
    if (this.via() === 'ig' && !/^@?[A-Za-z0-9._]{2,30}$/.test(this.ig().trim())) e['ig'] = 'ui.dd.errIg';
    if (this.date() && this.date() < this.today) e['date'] = 'ui.dd.errDate';
    return e;
  });

  protected readonly shopIg = computed(() => this.contact()?.instagramHandle?.replace(/^@/, '').trim() || INSTAGRAM_HANDLE);
  protected readonly shopPhone = computed(() => this.contact()?.phoneNumbers?.[0] ?? '');
  protected readonly pageUrl = computed(() => {
    const it = this.item();
    return it ? `${SITE_URL}/${this.translation.currentLocale()}/decorations/${it.slug}` : SITE_URL;
  });
  protected readonly message = computed(() => {
    const it = this.item();
    if (!it) return '';
    return [this.translation.translate('ui.dd.msgHello', { title: this.title(it) }), this.pageUrl()].join('\n');
  });
  protected readonly waUrl = computed(() => {
    const p = this.intl(this.shopPhone());
    return p ? `https://wa.me/${p}?text=${encodeURIComponent(this.message())}` : '';
  });
  protected readonly viberUrl = computed(() => {
    const p = this.intl(this.shopPhone());
    return p ? `viber://chat?number=%2B${p}` : '';
  });

  constructor() {
    const slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
    effect(() => {
      const s = slug();
      if (!s) return;
      this.photo.set(0);
      this.api.get(s).subscribe({
        next: (it) => {
          this.item.set(it);
          this.missing.set(false);
        },
        error: () => this.missing.set(true),
      });
    });
    inject(ContactInfoApi).get().subscribe({ next: (c) => this.contact.set(c), error: () => {} });

    const seo = inject(SeoService);
    effect(() => {
      const it = this.item();
      if (!it) return;
      const desc = this.description(it) || this.translation.translate('ui.dg.seoDesc');
      seo.set({
        title: this.title(it),
        description: desc,
        path: `decorations/${it.slug}`,
        image: this.img(it.images[0]),
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: this.title(it),
          description: desc,
          image: it.images.map((u) => this.img(u)),
          provider: { '@type': 'Organization', name: 'Dekora', url: SITE_URL },
          areaServed: 'MK',
          ...(it.priceFrom ? { offers: { '@type': 'Offer', priceCurrency: 'MKD', price: it.priceFrom } } : {}),
        },
      });
    });
  }

  protected title(i: DecorItem): string {
    return resolveLocalizedText(this.translation.currentLocale(), i.title, i.titleEn, i.titleSq);
  }
  protected description(i: DecorItem): string {
    return resolveLocalizedText(this.translation.currentLocale(), i.description, i.descriptionEn, i.descriptionSq);
  }
  protected img(url: string | undefined): string {
    return resolveAssetUrl(environment.apiUrl, url ?? null, 1080) ?? '';
  }
  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected price(n: number): string {
    return String(Math.round(n));
  }
  private intl(p: string): string {
    const d = p.replace(/[^\d+]/g, '');
    if (!d) return '';
    if (d.startsWith('+')) return d.slice(1);
    if (d.startsWith('00')) return d.slice(2);
    if (d.startsWith('0')) return '389' + d.slice(1);
    return d;
  }

  // ---------- gallery ----------
  protected go(i: number): void {
    const n = this.item()?.images.length ?? 0;
    if (!n) return;
    this.photo.set((i + n) % n);
  }
  protected onScroll(e: Event): void {
    const el = e.target as HTMLElement;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== this.photo()) this.photo.set(i);
  }
  protected show(i: number, strip: HTMLElement): void {
    this.photo.set(i);
    strip.scrollTo({ left: strip.clientWidth * i, behavior: 'smooth' });
  }

  // ---------- form ----------
  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
  protected send(): void {
    this.tried.set(true);
    this.serverError.set(null);
    const it = this.item();
    if (!it || this.sending()) return;
    if (Object.keys(this.errors()).length) {
      setTimeout(() => this.doc.querySelector<HTMLElement>('.ask [aria-invalid="true"]')?.focus(), 0);
      return;
    }
    this.sending.set(true);
    this.api
      .inquire(it.id, {
        name: this.name().trim(),
        phone: this.phone().trim(),
        contactVia: this.via(),
        instagram: this.via() === 'ig' ? this.ig().trim() : null,
        date: this.date() || null,
        city: this.city().trim() || null,
        note: this.note().trim() || null,
        locale: this.translation.currentLocale(),
        website: this.website(),
      })
      .subscribe({
        next: (r) => {
          this.sending.set(false);
          this.sentRef.set(r.reference);
          setTimeout(() => this.doc.querySelector<HTMLElement>('.sent')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
        },
        error: (e: HttpErrorResponse) => {
          this.sending.set(false);
          this.serverError.set(e.status === 429 ? this.translation.translate('ui.dd.errBusy') : e.error?.detail || this.translation.translate('ui.dd.errSend'));
        },
      });
  }

  // ---------- message us first ----------
  private async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard can be blocked; the app still opens and the message stays on screen.
    }
  }
  protected async openIg(): Promise<void> {
    await this.copy(this.message());
    this.copied.set('ig');
    setTimeout(() => this.doc.defaultView?.open(`https://ig.me/m/${this.shopIg()}`, '_blank', 'noopener'), 700);
    setTimeout(() => this.copied.set(null), 6000);
  }
  protected async openViber(): Promise<void> {
    await this.copy(this.message());
    this.copied.set('viber');
    setTimeout(() => (this.doc.location.href = this.viberUrl()), 700);
    setTimeout(() => this.copied.set(null), 6000);
  }
  protected async copyLink(): Promise<void> {
    await this.copy(this.pageUrl());
    this.copied.set('link');
    setTimeout(() => this.copied.set(null), 3000);
  }
  protected back(): void {
    this.router.navigate(this.link('decorations'));
  }
}
