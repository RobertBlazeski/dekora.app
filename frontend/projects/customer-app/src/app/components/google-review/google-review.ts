import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { texts } from '../../core/texts';

/**
 * "Leave a review on Google". Nothing at all until the owner has set the link in Settings.
 * Google's rules: shown to everyone whatever stars they gave, never next to coins or any reward,
 * and we never write the review: `copy` is only the customer's own words, put on the clipboard.
 */
@Component({
  selector: 'dk-google-review',
  template: `
    @if (url(); as href) {
      @if (look() === 'link') {
        <a class="gr-link" [href]="href" target="_blank" rel="noopener" (click)="go()">{{ t().footer }}</a>
      } @else {
        <div class="gr" [class.gr--small]="look() === 'small'">
          @if (look() === 'ask') {
            <p class="gr-q">{{ t().ask }}</p>
          }
          <a class="dk-btn dk-btn--outline gr-b" [href]="href" target="_blank" rel="noopener" (click)="go()">
            <svg class="gr-g" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" /><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" /><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" /><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z" /></svg>
            {{ t().button }}
          </a>
          @if (copied()) {
            <p class="gr-ok" role="status">{{ t().copied }}</p>
          }
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    :host:empty { display: none; }
    .gr { display: grid; justify-items: center; gap: 10px; text-align: center; }
    .gr-q { margin: 0; font-size: 15px; color: var(--color-ink-2); }
    .gr-b { gap: 10px; min-height: 48px; padding: 0 20px; }
    .gr--small .gr-b { height: 40px; min-height: 40px; font-size: 14px; }
    .gr-g { flex: none; }
    .gr-ok { margin: 0; font-size: 14px; color: var(--color-burgundy); }
    .gr-link { display: inline-flex; align-items: center; min-height: 48px; color: inherit; font-size: inherit; text-decoration: none; }
  `,
})
export class GoogleReview {
  /** Where it is, for the analytics event: 'review_thanks', 'track', 'footer'. */
  readonly place = input.required<string>();
  /** 'ask': the question above the button; 'small': a small button; 'link': a text link. */
  readonly look = input<'ask' | 'button' | 'small' | 'link'>('button');
  /** The customer's own review text, copied so they only paste it on Google. */
  readonly copy = input<string | null | undefined>(null);

  protected readonly url = inject(ShopSettingsStore).googleReviewUrl;
  private readonly marketing = inject(MarketingTagsService);
  private readonly doc = inject(DOCUMENT);
  protected readonly copied = signal(false);
  protected readonly t = texts({
    mk: { ask: 'Сакате да го споделите и на Google?', button: 'Оставете мислење на Google', copied: 'Текстот е копиран, само залепете го.', footer: 'Оценете нè на Google' },
    en: { ask: 'Would you like to share it on Google too?', button: 'Leave a review on Google', copied: 'Your text is copied, just paste it.', footer: 'Rate us on Google' },
    sq: { ask: 'Doni ta ndani edhe në Google?', button: 'Lini një mendim në Google', copied: 'Teksti u kopjua, thjesht ngjiteni.', footer: 'Na vlerësoni në Google' },
  });
  private readonly words = computed(() => this.copy()?.trim() || '');

  protected go(): void {
    const text = this.words();
    if (text) {
      this.doc.defaultView?.navigator.clipboard?.writeText(text).then(
        () => this.copied.set(true),
        () => {},
      );
    }
    this.marketing.track('google_review_click', { place: this.place() });
  }
}
