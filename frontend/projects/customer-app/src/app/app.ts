import { MarketingTagsService } from './core/marketing-tags.service';
import { InstallGuide } from './components/install-offer/install-guide';
import { SeoService } from './core/seo.service';
import { isPlatformBrowser } from '@angular/common';
import { Component, Injector, PLATFORM_ID, afterNextRender, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Header } from './layout/header/header';
import { Footer } from './layout/footer/footer';
import { Who } from './shell/who';
import { WhoService } from './shell/who.service';
import { NavService } from './shell/nav.service';
import { ConsentBanner } from './layout/consent-banner/consent-banner';
import { BagMoment } from './components/bag-moment/bag-moment';
import { Celebration } from './components/celebration/celebration';
import { WishlistToast } from './components/wishlist-toast/wishlist-toast';
import { TappedCard } from './core/tapped-card.service';
import { AnalyticsApi } from './core/api/analytics.api';

const VISIT_PINGED_KEY = 'dekora.visit-pinged';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, Who, ConsentBanner, WishlistToast, Celebration, BagMoment, InstallGuide],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly nav = inject(NavService);
  protected readonly who = inject(WhoService);
  constructor() {
    inject(MarketingTagsService).init();
    // Created at start so the Search Console verification tag is in every server-rendered page.
    inject(SeoService);
    inject(TappedCard);
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    if (isBrowser) this.landAtTopOnNewPage();
    // Once per browser tab session, not once per page — matches "a visit" rather than "a page
    // view." Best-effort: skipped entirely on the server (no session to dedupe against there).
    if (isBrowser && !sessionStorage.getItem(VISIT_PINGED_KEY)) {
      sessionStorage.setItem(VISIT_PINGED_KEY, '1');
      inject(AnalyticsApi).recordVisit().subscribe({ error: () => {} });
    }
  }

  /**
   * On slower phones the router scrolls up while the old page is still showing; when the new,
   * shorter page appears the browser stays at its bottom (the footer). So once the new page has
   * rendered, go to the top again. Only when the page itself changes (not shop filters in the
   * query) and never when a #fragment asks for a specific spot.
   */
  private landAtTopOnNewPage(): void {
    const router = inject(Router);
    const injector = inject(Injector);
    let lastPath = router.url.split(/[?#]/)[0];
    // Links in the footer and the menus always mean "take me there", even when only the shop
    // category changes (e.g. Bouquets → Gift boxes from the footer while already on Bouquets).
    let fromNav = false;
    document.addEventListener(
      'click',
      (ev) => {
        const link = (ev.target as Element | null)?.closest?.('a[href]');
        fromNav = !!link?.closest('footer, nav.drawer, .more-menu, .mega, .pills, .search');
      },
      true,
    );
    router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      const [path] = e.urlAfterRedirects.split(/[?#]/);
      const hasFragment = e.urlAfterRedirects.includes('#');
      const changed = path !== lastPath || fromNav;
      lastPath = path;
      fromNav = false;
      if (!changed || hasFragment) return;
      const toTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      toTop();
      afterNextRender(toTop, { injector });
      // Lazy pages and their data can land a moment later on slow phones.
      setTimeout(toTop, 120);
    });
  }
}
