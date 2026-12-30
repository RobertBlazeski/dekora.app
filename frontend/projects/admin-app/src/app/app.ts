import { Component, HostListener, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from './layout/sidebar/sidebar';
import { Topbar } from './layout/topbar/topbar';
import { OrderToastStack } from './components/order-toast-stack/order-toast-stack';
import { SaveError } from './components/save-error/save-error';
import { AuthService } from './core/auth/auth.service';
import { UnsavedChangesService } from './core/unsaved-changes/unsaved-changes.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, Topbar, OrderToastStack, SaveError],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly unsavedChanges = inject(UnsavedChangesService);

  // Closing the tab, refreshing, or typing a new URL are all ways to silently lose an open edit
  // — this is the browser's own "are you sure" prompt for exactly that, and it only fires when
  // some page has actually registered unsaved changes (see UnsavedChangesService).
  @HostListener('window:beforeunload', ['$event'])
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.unsavedChanges.hasUnsavedChanges) return;
    event.preventDefault();
    event.returnValue = '';
  }

  // After an update a phone may still run the old admin from its cache. Each time the admin is
  // opened or comes back to the screen it asks the server for the start page; if that names a
  // newer version, it reloads (never over unsaved changes).
  constructor() {
    if (typeof document === 'undefined') return;
    const mine = () => document.querySelector<HTMLScriptElement>('script[src*="main-"]')?.getAttribute('src') ?? '';
    const check = async () => {
      if (document.visibilityState !== 'visible' || this.unsavedChanges.hasUnsavedChanges || !mine()) return;
      try {
        const html = await (await fetch(`/index.html?v=${Date.now()}`, { cache: 'no-store' })).text();
        const live = /src="(main-[^"]+\.js)"/.exec(html)?.[1];
        if (live && !mine().endsWith(live)) location.reload();
      } catch {
        /* offline: keep going */
      }
    };
    void check();
    document.addEventListener('visibilitychange', () => void check());
  }
}
