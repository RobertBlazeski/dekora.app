import { MarketingTagsService } from '../../core/marketing-tags.service';
import { Component, computed, inject, signal } from '@angular/core';
import { Category, resolveProductName } from '@dekora/shared';
import { CategoriesApi } from '../../core/api/categories.api';
import { ContactInfoApi } from '../../core/api/faq.api';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../../core/brand';
import { Locale, SUPPORTED_LOCALES } from '../../i18n/locale';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Footer (prototype Home.dc.html › footer): burgundy-deep, rounded top, MK / EN / AL switch. */
@Component({
  selector: 'app-footer',
  imports: [TranslatePipe, RouterLink],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  protected readonly tags = inject(MarketingTagsService);
  private readonly router = inject(Router);
  protected readonly translation = inject(TranslationService);
  protected readonly auth = inject(AuthService);
  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly localeLabel: Record<Locale, string> = { mk: 'MK', en: 'EN', sq: 'AL' };
  protected readonly igHandle = INSTAGRAM_HANDLE;
  protected readonly igUrl = INSTAGRAM_URL;

  /** Phones + email from Settings › Contact (owner-editable). */
  protected readonly phones = signal<string[]>([]);
  protected readonly email = signal('');

  /** Product types as footer links (also good internal links for Google). */
  private readonly categories = signal<Category[]>([]);
  protected readonly types = computed(() => this.categories().filter((c) => c.isProductType).slice(0, 5));
  protected readonly year = new Date().getFullYear();

  protected catName(c: Category): string {
    return resolveProductName(this.translation.currentLocale(), c);
  }
  protected tel(p: string): string {
    return 'tel:+389' + p.replace(/\D/g, '').replace(/^0/, '');
  }

  constructor() {
    inject(CategoriesApi).getAll().subscribe({ next: (c) => this.categories.set([...c].sort((a, b) => a.sortOrder - b.sortOrder)), error: () => {} });
    inject(ContactInfoApi).get().subscribe({
      next: (c) => {
        this.phones.set(c.phoneNumbers ?? []);
        this.email.set(c.email ?? '');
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
