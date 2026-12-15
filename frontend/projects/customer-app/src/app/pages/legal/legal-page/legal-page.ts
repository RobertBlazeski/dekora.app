import { HttpClient } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '../../../i18n/translate.pipe';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ContactInfoApi } from '../../../core/api/faq.api';
import { TranslationService } from '../../../i18n/translation.service';
import { SeoService } from '../../../core/seo.service';
import { environment } from '../../../../environments/environment';

interface OwnerLegal {
  key: string;
  body: string;
  bodyEn: string | null;
  bodySq: string | null;
}

const PATHS: Record<string, string> = { terms: 'terms', privacy: 'privacy', refund: 'refund-policy' };
import { LegalDoc, LegalSection, PRIVACY_CONTENT, REFUND_CONTENT, TERMS_CONTENT, parseLegalText } from '@dekora/shared';

const DOCS: Record<string, Record<string, LegalDoc>> = {
  terms: TERMS_CONTENT,
  privacy: PRIVACY_CONTENT,
  refund: REFUND_CONTENT,
};

@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './legal-page.html',
  styleUrl: './legal-page.scss',
})
export class LegalPage {
  private readonly route = inject(ActivatedRoute);
  private readonly contactInfoApi = inject(ContactInfoApi);
  protected readonly translation = inject(TranslationService);

  private readonly docKey = toSignal(this.route.data.pipe(map((d) => d['doc'] as string)), {
    initialValue: this.route.snapshot.data['doc'] as string,
  });

  // Owner-editable (see the admin FAQ & Contact page) — the static legal text below only ever
  // references these as {{email}}/{{phone}} tokens, substituted at render time, so the pages
  // stay static/prerenderable-in-spirit while never going stale against the real contact info.
  private readonly email = signal('dekora.mk.official@gmail.com');
  private readonly phone = signal('');
  protected readonly contactEmail = this.email.asReadonly();
  protected readonly contactPhone = this.phone.asReadonly();

  /** The owner's own text from Settings › Legal pages, when they've written one. */
  private readonly owner = signal<OwnerLegal[]>([]);

  constructor() {
    inject(HttpClient)
      .get<OwnerLegal[]>(`${environment.apiUrl}/legal`)
      .subscribe({ next: (l) => this.owner.set(l), error: () => {} });
    const seo = inject(SeoService);
    effect(() => {
      const d = this.doc();
      seo.set({ title: d.title, description: d.intro, path: PATHS[this.docKey()] ?? 'terms' });
    });
    this.contactInfoApi.get().subscribe((info) => {
      if (info.email) this.email.set(info.email);
      this.phone.set(info.phoneNumbers.join(' / '));
    });
  }

  protected readonly doc = computed<LegalDoc>(() => {
    const set = DOCS[this.docKey()] ?? TERMS_CONTENT;
    const locale = this.translation.currentLocale();
    const builtIn = set[locale] ?? set['en'];
    const own = this.owner().find((l) => l.key === this.docKey());
    const ownText = own ? (locale === 'en' ? own.bodyEn : locale === 'sq' ? own.bodySq : own.body) || own.body : null;
    const raw = ownText ? parseLegalText(builtIn.title, ownText) : builtIn;
    return {
      ...raw,
      sections: raw.sections.map((section): LegalSection => ({
        ...section,
        paragraphs: section.paragraphs.map((p) => this.resolveTokens(p)),
      })),
    };
  });

  private resolveTokens(text: string): string {
    return text.replaceAll('{{email}}', this.email()).replaceAll('{{phone}}', this.phone());
  }
}
