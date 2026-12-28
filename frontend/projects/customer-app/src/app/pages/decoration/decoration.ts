import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ContactInfo, resolveAssetUrl, resolveLocalizedText } from '@dekora/shared';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DecorItem, DecorItemsApi } from '../../core/api/decor-items.api';
import { ContactInfoApi } from '../../core/api/faq.api';
import { INSTAGRAM_HANDLE } from '../../core/brand';
import { SITE_URL, SeoService } from '../../core/seo.service';
import { fill, texts } from '../../core/texts';
import { DecorAskForm } from '../../decor/ask-form';
import { like } from '../../decor/like';
import { AskForm, DecorRequests } from '../../decor/request';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { NavService } from '../../shell/nav.service';
import { Icon } from '../../ui/icon';
import { isMissing, loadFailure } from '../../core/load-failure';
import { TryAgain } from '../../components/try-again/try-again';

/**
 * One decoration the shop has made: its photos as they are, a request for the price with the day and
 * the place, a ready message for Instagram / WhatsApp / Viber, and a similar one in the designer.
 */
@Component({
  selector: 'app-decoration',
  imports: [TranslatePipe, RouterLink, Icon, DecorAskForm, TryAgain],
  templateUrl: './decoration.html',
  styleUrl: './decoration.scss',
})
export class Decoration {
  private readonly api = inject(DecorItemsApi);
  private readonly doc = inject(DOCUMENT);
  protected readonly translation = inject(TranslationService);
  protected readonly nav = inject(NavService);
  private readonly rq = inject(DecorRequests);
  protected readonly fill = fill;
  protected readonly t = texts({
    mk: { all: 'Сите декорации', gone: 'Можеби ја тргнавме од страницата. Погледнете ги другите.', quote: 'Цена на барање', from: 'од {p} ден.', ask: 'Прашај за цена', like: 'Составете слична', likeS: 'Боите, цвеќињата и натписот ги прилагодуваме за вас.', f1: 'Плаќате во готово на денот на поставувањето, ништо однапред.', f2: 'Цената и датумот ги потврдуваме во рок од 24 часа.', askT: 'Ја сакате оваа?', askS: 'Кажете ни кога и каде, ние ви ја праќаме цената.', first: 'Или пишете ни прво вие', copied: 'Копирано, залепете ја' },
    en: { all: 'All decorations', gone: 'Maybe we took it off the page. Look at the others.', quote: 'Price on request', from: 'from {p} den.', ask: 'Ask for the price', like: 'Make a similar one', likeS: 'We adapt the colours, the flowers and the words for you.', f1: 'You pay in cash on the day we set it up, nothing in advance.', f2: 'We confirm the price and the date within 24 hours.', askT: 'Would you like this one?', askS: 'Tell us when and where, we send you the price.', first: 'Or write to us first', copied: 'Copied, paste it' },
    sq: { all: 'Të gjitha dekorimet', gone: 'Ndoshta e hoqëm nga faqja. Shihni të tjerat.', quote: 'Çmimi me kërkesë', from: 'nga {p} den.', ask: 'Pyet për çmimin', like: 'Krijoni një të ngjashëm', likeS: 'Ngjyrat, lulet dhe mbishkrimin i përshtatim për ju.', f1: 'Paguani me para në dorë ditën e vendosjes, asgjë paraprakisht.', f2: 'Çmimin dhe datën i konfirmojmë brenda 24 orëve.', askT: 'E doni këtë?', askS: 'Na tregoni kur dhe ku, ne ju dërgojmë çmimin.', first: 'Ose na shkruani ju të parët', copied: 'U kopjua, ngjiteni' },
  });

  protected readonly item = signal<DecorItem | null>(null);
  protected readonly missing = signal(false);
  /** Couldn't load (not 'gone'): a 'try again' for the visitor, a 503 for Google. */
  protected readonly failed = signal(false);
  private readonly failure = loadFailure();
  private readonly again = signal(0);
  protected readonly photo = signal(0);
  protected readonly zoom = signal(false);
  protected readonly contact = signal<ContactInfo | null>(null);

  protected readonly copied = signal<'ig' | 'viber' | null>(null);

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
      this.again();
      if (!s) return;
      this.photo.set(0);
      this.failed.set(false);
      this.api.get(s).subscribe({
        next: (it) => {
          this.item.set(it);
          this.missing.set(false);
        },
        error: (e) => {
          if (isMissing(e)) {
            this.missing.set(true);
            this.failure.missing();
          } else {
            this.failure.unavailable();
            this.failed.set(true);
          }
        },
      });
    });
    inject(ContactInfoApi).get().subscribe({ next: (c) => this.contact.set(c), error: () => {} });

    const seo = inject(SeoService);
    // Gone for good: out of Google (the 404 is set where the answer comes in).
    effect(() => {
      if (this.missing() && !this.item()) seo.set({ title: this.translation.translate('ui.dd.goneTitle'), description: 'Dekora', path: '', noindex: true });
    });
    effect(() => {
      const it = this.item();
      if (!it) return;
      const desc = this.description(it) || this.translation.translate('ui.dg.seoDesc');
      seo.set({
        title: this.title(it),
        description: desc,
        path: `decorations/${it.slug}`,
        share: 'decorations',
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

  protected retryLoad(): void {
    this.again.update((n) => n + 1);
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

  // ---------- asking ----------
  protected readonly request = (f: AskForm) => this.rq.photo(this.item()!, f);
  /** The designer opens with a drawn decoration in the same shape and colours. */
  protected readonly similar = computed(() => { const i = this.item(); return i ? like(i) : {}; });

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
}
