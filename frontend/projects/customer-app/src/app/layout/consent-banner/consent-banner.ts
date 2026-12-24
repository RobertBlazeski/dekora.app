import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

import { CONSENT_KEY as STORAGE_KEY, MarketingTagsService } from '../../core/marketing-tags.service';

// Asks once per browser whether measuring/ad cookies (Google Analytics, Meta Pixel) may be used.
// "Accept" and "Decline" are equal buttons; browsing works either way, and nothing is loaded
// before a "yes". The footer's "Cookies" link opens it again. Also points to the shop's policies.
@Component({
  selector: 'app-consent-banner',
  imports: [TranslatePipe, RouterLink],
  templateUrl: './consent-banner.html',
  styleUrl: './consent-banner.scss',
})
export class ConsentBanner {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly translation = inject(TranslationService);
  private readonly tags = inject(MarketingTagsService);

  private readonly read = signal(this.isBrowser ? localStorage.getItem(STORAGE_KEY) : 'skip');
  protected readonly visible = computed(() => this.isBrowser && (this.tags.asking() || (this.read() !== 'yes' && this.read() !== 'no' && this.tags.choice() === null)));

  protected decide(yes: boolean): void {
    this.read.set(yes ? 'yes' : 'no');
    this.tags.decide(yes);
  }
}
