import { Component, computed, effect, inject, signal } from '@angular/core';
import { SeoService } from '../../core/seo.service';
import { RouterLink } from '@angular/router';
import { ContactInfo, FaqEntry, resolveLocalizedText } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { ContactInfoApi, FaqApi } from '../../core/api/faq.api';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { WhenArrives } from '../../components/when-arrives/when-arrives';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Help & contact (prototype FAQ.dc.html). */
@Component({
  selector: 'app-faq',
  imports: [TranslatePipe, RouterLink, EmText, WhenArrives],
  templateUrl: './faq.html',
  styleUrl: './faq.scss',
})
export class Faq {
  protected readonly translation = inject(TranslationService);
  private readonly shop = inject(ShopSettingsStore);
  protected readonly entries = signal<FaqEntry[]>([]);
  protected readonly contact = signal<ContactInfo | null>(null);
  protected readonly open = signal<string | null>(null);

  protected readonly dmUrl = computed(() => {
    const h = this.contact()?.instagramHandle?.replace(/^@/, '').trim();
    return h ? `https://ig.me/m/${h}` : INSTAGRAM_DM_URL;
  });
  protected readonly phone = computed(() => this.contact()?.phoneNumbers?.[0] ?? '');
  protected readonly sorted = computed(() => [...this.entries()].sort((a, b) => a.sortOrder - b.sortOrder));

  constructor() {
    inject(FaqApi).getAll().subscribe({ next: (e) => this.entries.set(e), error: () => {} });
    inject(ContactInfoApi).get().subscribe({ next: (c) => this.contact.set(c), error: () => {} });
    // FAQPage structured data lets Google show the questions right in the results.
    const seo = inject(SeoService);
    effect(() => {
      const list = this.sorted();
      seo.set({
        title: this.translation.translate('ui.seo.faqTitle'),
        description: this.translation.translate('ui.seo.faqDesc'),
        path: 'faq',
        jsonLd: list.length
          ? {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: list.map((e) => ({
                '@type': 'Question',
                name: this.q(e),
                acceptedAnswer: { '@type': 'Answer', text: this.a(e) },
              })),
            }
          : undefined,
      });
    });
  }

  protected q(e: FaqEntry): string {
    return resolveLocalizedText(this.translation.currentLocale(), e.question, e.questionEn, e.questionSq);
  }
  /** Answers may say {reviewCoins}, {photoReviewCoins} or {signupCoins}: the numbers come from Settings. */
  protected a(e: FaqEntry): string {
    const fill: Record<string, number> = {
      reviewCoins: this.shop.reviewCoins(),
      photoReviewCoins: this.shop.reviewPhotoCoins(),
      signupCoins: this.shop.signupCoins(),
    };
    return resolveLocalizedText(this.translation.currentLocale(), e.answer, e.answerEn, e.answerSq)
      .replace(/\{(reviewCoins|photoReviewCoins|signupCoins)\}/g, (_, k: string) => String(fill[k]))
      // an English or Albanian answer that still says „ден“ says „den“, as the rest of the shop does
      .replace(/ден/g, this.translation.currentLocale() === 'mk' ? 'ден' : 'den');
  }
  protected toggle(id: string): void {
    this.open.set(this.open() === id ? null : id);
  }
  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected tel(p: string): string {
    return 'tel:' + p.replace(/[^\d+]/g, '');
  }
}
