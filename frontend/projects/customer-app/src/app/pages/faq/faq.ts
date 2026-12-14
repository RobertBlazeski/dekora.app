import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContactInfo, FaqEntry, resolveLocalizedText } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { ContactInfoApi, FaqApi } from '../../core/api/faq.api';
import { INSTAGRAM_DM_URL } from '../../core/brand';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

/** Help & contact (prototype FAQ.dc.html). */
@Component({
  selector: 'app-faq',
  imports: [TranslatePipe, RouterLink, EmText],
  templateUrl: './faq.html',
  styleUrl: './faq.scss',
})
export class Faq {
  protected readonly translation = inject(TranslationService);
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
  }

  protected q(e: FaqEntry): string {
    return resolveLocalizedText(this.translation.currentLocale(), e.question, e.questionEn, e.questionSq);
  }
  protected a(e: FaqEntry): string {
    return resolveLocalizedText(this.translation.currentLocale(), e.answer, e.answerEn, e.answerSq);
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
