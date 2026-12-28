import { Component, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_URL, SeoService } from '../../core/seo.service';
import { texts } from '../../core/texts';
import { NavService } from '../../shell/nav.service';
import { TranslationService } from '../../i18n/translation.service';
import { ABOUT, ABOUT_PHOTOS } from './about.texts';

/** A text split into plain and bold pieces (`**…**`). */
export const pieces = (s: string): { t: string; b: boolean }[] =>
  s.split(/\*\*(.+?)\*\*/).map((t, i) => ({ t, b: i % 2 === 1 })).filter((p) => p.t);

/** /about: who makes the gifts. */
@Component({
  selector: 'app-about',
  imports: [RouterLink],
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly nav = inject(NavService);
  protected readonly t = texts(ABOUT);
  protected readonly photo = ABOUT_PHOTOS;
  protected readonly pieces = pieces;

  constructor() {
    const seo = inject(SeoService);
    const translation = inject(TranslationService);
    effect(() => {
      translation.currentLocale();
      const t = this.t();
      seo.set({
        title: t.seoTitle,
        fullTitle: true,
        description: t.seoDesc,
        path: 'about',
        ...(this.photo.us ? { image: `${SITE_URL}/about/${this.photo.us}` } : {}),
      });
    });
  }
}
