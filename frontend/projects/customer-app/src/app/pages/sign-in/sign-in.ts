import { Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Coin, EmText } from '@dekora/ui';
import { AuthApi } from '../../core/auth/auth.api';
import { describeAuthError } from '../../core/auth/auth-error.util';
import { AuthService } from '../../core/auth/auth.service';
import { passwordRuleStatus } from '../../core/auth/password-policy.validator';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';

type Mode = 'in' | 'new' | 'reset';

/**
 * Sign in (prototype SignIn.dc.html): one page, three modes — Sign in, New here?, Reset password.
 * The old /login, /signup and /forgot-password routes all land here (route data `mode`).
 */
@Component({
  selector: 'app-sign-in',
  imports: [TranslatePipe, RouterLink, Coin, EmText],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
})
export class SignIn {
  protected readonly shop = inject(ShopSettingsStore);
  private readonly auth = inject(AuthService);
  private readonly authApi = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly translation = inject(TranslationService);

  /** Where they came from: back to the order they were placing, otherwise to the account. */
  protected readonly next = this.route.snapshot.queryParamMap.get('next') === 'checkout' ? 'checkout' : 'profile';
  protected readonly mode = signal<Mode>((this.route.snapshot.data['mode'] as Mode) ?? 'in');
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly showPw = signal(false);
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly tried = signal(false);

  protected readonly rules = computed(() => passwordRuleStatus(this.password()));
  protected readonly titleKey = computed(() => ({ in: 'ui.si.inTitle', new: 'ui.si.newTitle', reset: 'ui.si.resetTitle' })[this.mode()]);
  protected readonly subKey = computed(() => ({ in: 'ui.si.inSub', new: 'ui.si.newSub', reset: 'ui.si.resetSub' })[this.mode()]);
  protected readonly btnKey = computed(() => ({ in: 'ui.si.inBtn', new: 'ui.si.newBtn', reset: 'ui.si.resetBtn' })[this.mode()]);

  private readonly emailOk = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));
  protected readonly invalid = computed(() => {
    if (!this.emailOk()) return 'ui.si.errEmail';
    if (this.mode() === 'in' && !this.password()) return 'ui.si.errPassword';
    if (this.mode() === 'new') {
      if (this.name().trim().length < 2) return 'ui.si.errName';
      const r = this.rules();
      if (!r.length || !r.letter || !r.digit) return 'ui.si.errRules';
    }
    return null;
  });

  /** Google's own button goes in here once it's set up on the server (Google:ClientId). */
  private readonly googleSlot = viewChild<ElementRef<HTMLElement>>('googleBtn');
  protected readonly googleReady = signal(false);
  private googleClientId: string | null = null;

  constructor() {
    if (this.auth.isLoggedIn() && this.mode() !== 'reset') {
      this.router.navigate(['/', this.translation.currentLocale(), this.next], { replaceUrl: true });
    }
    if (typeof window !== 'undefined') {
      this.authApi.config().subscribe({
        next: (c) => {
          if (!c.googleClientId) return;
          this.googleClientId = c.googleClientId;
          this.loadGoogle();
        },
        error: () => {},
      });
    }
    // The tabs re-create the form: draw the button again into the new slot.
    effect(() => {
      this.mode();
      const slot = this.googleSlot();
      if (slot && this.googleReady()) untracked(() => this.renderGoogle(slot.nativeElement));
    });
    // Google's button has a fixed width: when its room changes (a turned phone, a narrower window) it is drawn again to fit.
    effect((off) => {
      const slot = this.googleSlot()?.nativeElement;
      if (!slot || !this.googleReady() || typeof ResizeObserver === 'undefined') return;
      let w = slot.clientWidth, t: ReturnType<typeof setTimeout> | undefined;
      const ro = new ResizeObserver(() => {
        if (Math.abs(slot.clientWidth - w) < 8) return;
        w = slot.clientWidth;
        clearTimeout(t);
        t = setTimeout(() => this.renderGoogle(slot), 150);
      });
      ro.observe(slot);
      off(() => { ro.disconnect(); clearTimeout(t); });
    });
  }

  private loadGoogle(): void {
    const w = window as unknown as { google?: GoogleApi };
    if (w.google?.accounts?.id) return this.initGoogle();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => this.initGoogle();
    document.head.appendChild(s);
  }

  private initGoogle(): void {
    const g = (window as unknown as { google?: GoogleApi }).google;
    if (!g?.accounts?.id || !this.googleClientId) return;
    g.accounts.id.initialize({
      client_id: this.googleClientId,
      callback: (r: { credential: string }) => this.onGoogle(r.credential),
      ux_mode: 'popup',
    });
    this.googleReady.set(true);
  }

  private renderGoogle(el: HTMLElement): void {
    const g = (window as unknown as { google?: GoogleApi }).google;
    if (!g?.accounts?.id) return;
    el.innerHTML = '';
    const locale = this.translation.currentLocale();
    g.accounts.id.renderButton(el, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: this.mode() === 'new' ? 'signup_with' : 'continue_with',
      // Google draws its frame about 20px wider than asked (its own margin): ask for less so it fits.
      width: Math.max(200, Math.min(400, Math.floor(el.clientWidth - 24) || 280)),
      locale: locale === 'sq' ? 'sq' : locale === 'en' ? 'en' : 'mk',
    });
  }

  private onGoogle(credential: string): void {
    this.busy.set(true);
    this.errors.set([]);
    this.auth.google(credential).subscribe({
      next: () => this.router.navigate(['/', this.translation.currentLocale(), this.next], { replaceUrl: true }),
      error: (err) => {
        this.errors.set(describeAuthError(err));
        this.busy.set(false);
      },
    });
  }

  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected setMode(m: Mode): void {
    this.mode.set(m);
    this.sent.set(false);
    this.errors.set([]);
    this.tried.set(false);
    // Keep the URL honest so refresh/back behave (no navigation flash: same component).
    const path = { in: 'login', new: 'signup', reset: 'forgot-password' }[m];
    this.router.navigate(['/', this.translation.currentLocale(), path], { replaceUrl: true, queryParamsHandling: 'preserve' });
  }

  protected submit(): void {
    this.tried.set(true);
    if (this.invalid() || this.busy()) return;
    this.busy.set(true);
    this.errors.set([]);
    const done = () => this.router.navigate(['/', this.translation.currentLocale(), this.next], { replaceUrl: true });
    const fail = (err: unknown) => {
      this.errors.set(describeAuthError(err));
      this.busy.set(false);
    };
    const m = this.mode();
    if (m === 'in') {
      this.auth.login({ email: this.email().trim(), password: this.password() }).subscribe({ next: done, error: fail });
    } else if (m === 'new') {
      this.auth
        .register({ fullName: this.name().trim(), email: this.email().trim(), password: this.password(), phone: this.phone().trim() || null })
        .subscribe({ next: done, error: fail });
    } else {
      this.authApi.forgotPassword({ email: this.email().trim() }).subscribe({
        next: () => {
          this.sent.set(true);
          this.busy.set(false);
        },
        error: fail,
      });
    }
  }
}

/** The parts of Google Identity Services the page uses. */
interface GoogleApi {
  accounts: {
    id: {
      initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
}
