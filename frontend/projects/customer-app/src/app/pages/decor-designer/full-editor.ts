import { Component, DOCUMENT, DestroyRef, PLATFORM_ID, computed, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SeoService } from '../../core/seo.service';
import { TranslationService } from '../../i18n/translation.service';
import { TranslatePipe } from '../../i18n/translate.pipe';

/** Bump when designer.html changes, so browsers fetch the new version. */
const DESIGNER_VERSION = '8';

/**
 * "Повеќе можности": the first, detailed editor (public/designer/designer.html) for own pictures,
 * figures and balloons drawn with a finger. It opens with the decoration from the new designer,
 * because both use the same design object.
 */
@Component({
  selector: 'app-full-editor',
  imports: [TranslatePipe],
  template: `
    @if (src(); as s) {
      <iframe class="dd" [src]="s" [title]="'ui.decor.menu' | translate" allow="clipboard-write; web-share"></iframe>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 200;
      background: #f7f1ea;
    }
    .dd {
      display: block;
      width: 100%;
      height: 100%;
      border: 0;
    }
  `,
})
export class FullEditor {
  private readonly translation = inject(TranslationService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  // Extra wishes from the address are passed on (?start=…).
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly src = computed(() => {
    if (!this.browser) return null;
    const q = new URLSearchParams({ lang: this.translation.currentLocale(), api: environment.apiUrl, v: DESIGNER_VERSION });
    for (const k of ['start', 'base']) {
      const v = this.query.get(k);
      if (v && /^[a-z0-9]{1,20}$/.test(v)) q.set(k, v);
    }
    // A design somebody shared ("Копирај линк до дизајнот"): checked again and merged onto the defaults there.
    const d = this.query.get('d');
    if (d && /^[A-Za-z0-9_-]{2,6000}$/.test(d)) q.set('d', d);
    const file = { en: 'designer.en.html', sq: 'designer.sq.html' }[this.translation.currentLocale() as string] ?? 'designer.html';
    return this.sanitizer.bypassSecurityTrustResourceUrl(`designer/${file}?${q}`);
  });

  constructor() {
    inject(SeoService).set({
      title: this.translation.translate('ui.decor.seoTitle'),
      description: this.translation.translate('ui.decor.seoDesc'),
      path: 'decor-designer',
      image: '/brand/decor/decor-ena.jpg',
    });
    // The page underneath must not scroll behind the designer.
    if (this.browser) {
      const doc = inject(DOCUMENT);
      doc.documentElement.style.overflow = 'hidden';
      inject(DestroyRef).onDestroy(() => (doc.documentElement.style.overflow = ''));
    }
  }
}
