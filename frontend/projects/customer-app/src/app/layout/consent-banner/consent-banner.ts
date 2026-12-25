import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { texts } from '../../core/texts';
import { NavService } from '../../shell/nav.service';
import { TranslationService } from '../../i18n/translation.service';

import { CONSENT_KEY as STORAGE_KEY, MarketingTagsService } from '../../core/marketing-tags.service';

// Asks once per browser whether measuring/ad cookies (Google Analytics, Meta Pixel) may be used.
// "Accept" and "Decline" are equal buttons; browsing works either way, and nothing is loaded
// before a "yes". The footer's "Cookies" link opens it again. Also points to the shop's policies.
@Component({
  selector: 'app-consent-banner',
  imports: [RouterLink],
  templateUrl: './consent-banner.html',
  styleUrl: './consent-banner.scss',
})
export class ConsentBanner {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly translation = inject(TranslationService);
  private readonly tags = inject(MarketingTagsService);

  private readonly read = signal(this.isBrowser ? localStorage.getItem(STORAGE_KEY) : 'skip');
  private readonly nav = inject(NavService);
  private readonly first = this.nav.url();
  /** Nothing is measured before a yes, so the question can wait until somebody has looked around. */
  private readonly looked = signal(false);
  protected readonly t = texts({
    mk: { p: 'Смееме ли да користиме колачиња за мерење и реклами? Продавницата работи и без нив.', more: 'Повеќе', no: 'Одбивам', yes: 'Прифаќам' },
    en: { p: 'May we use cookies for measuring and ads? The shop works without them too.', more: 'More', no: 'Decline', yes: 'Accept' },
    sq: { p: 'A mund të përdorim cookie për matje dhe reklama? Dyqani funksionon edhe pa to.', more: 'Më shumë', no: 'Refuzoj', yes: 'Pranoj' },
  });
  protected readonly visible = computed(() => this.isBrowser && (this.tags.asking() || ((this.looked() || this.nav.url() !== this.first) && !['build', 'decor-designer', 'checkout'].includes(this.nav.page()) && this.read() !== 'yes' && this.read() !== 'no' && this.tags.choice() === null)));

  constructor() {
    if (!this.isBrowser) return;
    const see = () => { if (scrollY > innerHeight * 0.7) { this.looked.set(true); off(); } };
    const off = () => window.removeEventListener('scroll', see);
    window.addEventListener('scroll', see, { passive: true });
    const id = setTimeout(() => this.looked.set(true), 25000);
    inject(DestroyRef).onDestroy(() => { off(); clearTimeout(id); });
  }

  protected decide(yes: boolean): void {
    this.read.set(yes ? 'yes' : 'no');
    this.tags.decide(yes);
  }
}
