import { MarketingTagsService } from '../../core/marketing-tags.service';
import { Component, inject, signal } from '@angular/core';
import { ContactInfoApi } from '../../core/api/faq.api';
import { Router, RouterLink } from '@angular/router';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../../core/brand';
import { texts } from '../../core/texts';
import { Locale, SUPPORTED_LOCALES } from '../../i18n/locale';
import { GoogleReview } from '../../components/google-review/google-review';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Small and calm on purpose: how to reach us, two links people look for down here, the language and the legal pages. */
@Component({
  selector: 'app-footer',
  imports: [TranslatePipe, RouterLink, GoogleReview],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  protected readonly x = texts({
    mk: { help: 'Помош и контакт', about: 'За нас' },
    en: { help: 'Help and contact', about: 'About us' },
    sq: { help: 'Ndihmë dhe kontakt', about: 'Rreth nesh' },
  });
  protected readonly tags = inject(MarketingTagsService);
  private readonly router = inject(Router);
  protected readonly translation = inject(TranslationService);
  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly localeLabel: Record<Locale, string> = { mk: 'MK', en: 'EN', sq: 'AL' };
  protected readonly igHandle = INSTAGRAM_HANDLE;
  protected readonly igUrl = INSTAGRAM_URL;

  /** The first phone from Settings › Contact (owner-editable); the rest is on the help page. */
  protected readonly phones = signal<string[]>([]);


  protected tel(p: string): string {
    return 'tel:+389' + p.replace(/\D/g, '').replace(/^0/, '');
  }

  constructor() {
    inject(ContactInfoApi).get().subscribe({
      next: (c) => {
        this.phones.set(c.phoneNumbers ?? []);
      },
      error: () => {},
    });
  }

  protected link(...parts: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...parts];
  }

  protected switchLanguage(locale: Locale): void {
    const [pathPart, query = ''] = this.router.url.split('?');
    const segments = pathPart.split('/').filter(Boolean);
    segments[0] = locale;
    this.router.navigateByUrl('/' + segments.join('/') + (query ? '?' + query : ''));
  }
}
