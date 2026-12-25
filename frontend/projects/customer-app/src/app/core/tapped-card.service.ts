import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';

/** What the customer just tapped, so the product page can show it before the server answers. */
export interface Handoff { slug: string; name: string; price: string; image: string }

/** Remembers the photo, name and price of the card that was tapped: no grey boxes while the gift loads. */
@Injectable({ providedIn: 'root' })
export class TappedCard {
  private handoff: Handoff | null = null;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    inject(DOCUMENT).addEventListener(
      'click',
      (e) => {
        const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
        const slug = a && (/product[/-]([^/?#]+)$/.exec((a.getAttribute('href') ?? '').split('?')[0])?.[1] ?? null);
        const img = a?.querySelector('img');
        if (!a || !slug || !img?.currentSrc) return;
        const text = (s: string) => a.querySelector(s)?.textContent?.trim() ?? '';
        this.handoff = { slug, name: a.getAttribute('aria-label') || text('.name, .res-name'), price: text('.now') || text('.price, .res-price'), image: img.currentSrc };
      },
      true,
    );
  }

  /** The tapped card for this product, once. */
  take(slug: string): Handoff | null {
    const h = this.handoff;
    this.handoff = null;
    return h?.slug === slug ? h : null;
  }
}
