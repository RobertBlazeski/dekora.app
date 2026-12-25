import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';

const NO = 'dekora.app.no', VISITS = 'dekora.visits', SEEN = 'dekora.visit';
/** After "No, thanks" the offer stays away this long. */
const QUIET = 60 * 24 * 3600 * 1000;

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * "Dekora on your phone": the shop added to the home screen (opens full screen, own icon).
 * Android/Chrome gives a real install window; an iPhone only allows it by hand (Share › Add to Home Screen),
 * so there a short guide is shown instead. Offered gently: after an order, from the second visit, and in the menu;
 * never on a computer, never once installed, and not again for a while after "No, thanks".
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private prompt: InstallPrompt | null = null;
  /** The browser has its own install window ready (Android, Chrome, Edge, Samsung). */
  private readonly native = signal(false);
  readonly installed = signal(false);
  readonly ios = signal(false);
  private readonly phone = signal(false);
  private readonly declined = signal(false);
  private visits = 0;
  /** The iPhone steps are on screen. */
  readonly guide = signal(false);

  /** Something can be offered on this phone at all. */
  readonly can = computed(() => this.phone() && !this.installed() && (this.native() || this.ios()));

  constructor() {
    if (!this.browser) return;
    const nav = navigator as Navigator & { standalone?: boolean };
    const ua = nav.userAgent;
    this.ios.set(/iPhone|iPad|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));
    this.phone.set(this.ios() || /Android|Mobi/i.test(ua));
    this.installed.set(matchMedia('(display-mode: standalone)').matches || nav.standalone === true);
    // caught by the small script in index.html (it can come before the shop has started)
    const take = () => {
      const e = (window as Window & { __dkInstall?: InstallPrompt }).__dkInstall;
      if (!e) return;
      this.prompt = e;
      this.native.set(true);
    };
    take();
    window.addEventListener('dk-install', take);
    window.addEventListener('appinstalled', () => {
      this.installed.set(true);
      this.native.set(false);
      this.prompt = null;
    });
    try {
      const no = +(localStorage.getItem(NO) ?? 0);
      this.declined.set(!!no && Date.now() - no < QUIET);
      this.visits = +(localStorage.getItem(VISITS) ?? 0);
      if (!sessionStorage.getItem(SEEN)) {
        sessionStorage.setItem(SEEN, '1');
        localStorage.setItem(VISITS, String(++this.visits));
      }
    } catch {
      /* private mode: the offer simply follows the defaults */
    }
  }

  /** The card is shown here: always right after an order, on the home page from the second visit. */
  offer(where: 'order' | 'home'): boolean {
    return this.can() && !this.declined() && (where === 'order' || this.visits >= 2);
  }

  async install(): Promise<void> {
    const p = this.prompt;
    if (p) {
      this.prompt = null;
      this.native.set(false);
      await p.prompt();
      const r = await p.userChoice.catch(() => null);
      if (r?.outcome === 'accepted') this.installed.set(true);
      return;
    }
    if (this.ios()) this.guide.set(true);
  }

  no(): void {
    this.declined.set(true);
    try { localStorage.setItem(NO, String(Date.now())); } catch { /* nothing to keep */ }
  }
}
