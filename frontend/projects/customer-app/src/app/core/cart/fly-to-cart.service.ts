import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { wrapGift } from '@dekora/ui';

/**
 * Adding to the bag: the photos drop into a Dekora box that closes, ties itself and hops into the
 * header's bag (shared/ui/fx.ts). The header registers its bag icon; any page calls wrap() with
 * what goes in and from where. The product is in the bag before this starts, so it never delays
 * anything; one tap anywhere ends it.
 */
@Injectable({ providedIn: 'root' })
export class FlyToCartService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private cartTarget: HTMLElement | null = null;
  /** The box is on the screen: good news waits until it has left. */
  readonly wrapping = signal(false);

  registerCartTarget(el: HTMLElement): void {
    this.cartTarget = el;
  }

  /** The header's bag icon, for motion that ends there (the bouquet from „Составете свој букет“). */
  get target(): HTMLElement | null {
    return this.cartTarget;
  }

  /** One photo (kept for older callers). */
  fly(sourceEl: HTMLElement, imageUrl: string | null): void {
    this.wrap(sourceEl, imageUrl ? [imageUrl] : []);
  }

  /** `gone` runs when the box has left for the bag (or at once, without motion): open the drawer there. */
  wrap(source: HTMLElement | null | undefined, photos: (string | null)[], gone?: () => void): void {
    const pics = photos.filter((p): p is string => !!p);
    if (!this.isBrowser || !pics.length) {
      gone?.();
      return;
    }
    const r = source?.getBoundingClientRect();
    // From the photo if it's on screen, else from the middle: nothing flies in from nowhere.
    const seen = r && r.width > 0 && r.bottom > 60 && r.top < innerHeight - 40;
    const side = Math.min(innerWidth * 0.42, 190);
    const from = seen ? r : new DOMRect(innerWidth / 2 - side / 2, innerHeight * 0.3, side, side * 1.2);
    this.wrapping.set(true);
    wrapGift({ photos: pics, from, to: this.cartTarget, onGone: () => {
      this.wrapping.set(false);
      gone?.();
    } });
  }
}
