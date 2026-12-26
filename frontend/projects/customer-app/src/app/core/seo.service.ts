import { DOCUMENT } from '@angular/common';
import { environment } from '../../environments/environment';
import { Injectable, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SUPPORTED_LOCALES } from '../i18n/locale';
import { TranslationService } from '../i18n/translation.service';
import { ShopSettingsStore } from './shop-settings.store';

/** The live shop address; used for canonical links and social previews (set at build time). */
export const SITE_URL = (environment.siteUrl.startsWith('http') ? environment.siteUrl : 'https://dekora.mk').replace(/\/$/, '');

const OG_LOCALE: Record<string, string> = { mk: 'mk_MK', en: 'en_US', sq: 'sq_AL' };
/** Link pictures (1200 × 630), one per page and language: /brand/og/{page}-{lang}.jpg. Raise the version when one is replaced. */
export type SharePicture = 'home' | 'shop' | 'teddies' | 'build' | 'bouquets' | 'valentines' | 'decorations';
const SHARE_VERSION = 1;

export interface SeoPage {
  /** Page title without the brand; the home page passes its full title with `fullTitle`. */
  title: string;
  fullTitle?: boolean;
  description: string;
  /** Path after the language, e.g. '' (home), 'shop', 'product/buket-blagodaram'. */
  path: string;
  /** Extra query that makes this a different page for Google, e.g. '?category=Букети'. */
  query?: string;
  /** The ready link picture for this page (default: home). */
  share?: SharePicture;
  /** A made-to-measure 1200 × 630 link picture instead (product pages). */
  image?: string | null;
  /** Words for the picture (default: the page title). */
  imageAlt?: string;
  type?: 'website' | 'product' | 'article';
  noindex?: boolean;
  /** Structured data for Google (schema.org JSON-LD). */
  jsonLd?: object | object[];
}

/**
 * Search-engine and social-sharing tags for every page (rendered on the server, so Google and
 * Instagram/Facebook link previews see them): title, description, canonical, the MK/EN/AL
 * alternates (hreflang), Open Graph / Twitter cards and schema.org structured data.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly translation = inject(TranslationService);

  constructor() {
    // Search Console ownership check, when the owner has pasted the code in Settings.
    // Routes marked { private: '<title key>' } (bag, checkout, account…) are kept out of Google.
    const router = inject(Router);
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      let r: ActivatedRouteSnapshot | null = router.routerState.snapshot.root;
      while (r?.firstChild) r = r.firstChild;
      const key = r?.data['private'] as string | undefined;
      if (key) this.private(this.translation.translate(key));
    });
    const shop = inject(ShopSettingsStore);
    effect(() => {
      const code = shop.settings()?.googleSiteVerification;
      if (code) this.meta.updateTag({ name: 'google-site-verification', content: code });
    });
  }

  set(page: SeoPage): void {
    const locale = this.translation.currentLocale();
    const fullTitle = page.fullTitle ? page.title : `${page.title} | Dekora`;
    const description = clip(page.description, 158);
    const path = page.path ? `/${page.path}` : '';
    const url = `${SITE_URL}/${locale}${path}${page.query ?? ''}`;
    const image = page.image ? absolute(page.image) : `${SITE_URL}/brand/og/${page.share ?? 'home'}-${locale}.jpg?v=${SHARE_VERSION}`;
    const alt = page.imageAlt ?? fullTitle;

    this.title.setTitle(fullTitle);
    this.tag('name', 'description', description);
    this.tag('name', 'robots', page.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');

    this.tag('property', 'og:site_name', 'Dekora');
    this.tag('property', 'og:title', fullTitle);
    this.tag('property', 'og:description', description);
    this.tag('property', 'og:url', url);
    this.tag('property', 'og:type', page.type === 'product' ? 'product' : 'website');
    this.tag('property', 'og:image', image);
    this.tag('property', 'og:image:width', '1200');
    this.tag('property', 'og:image:height', '630');
    this.tag('property', 'og:image:type', 'image/jpeg');
    this.tag('property', 'og:image:alt', alt);
    this.tag('property', 'og:locale', OG_LOCALE[locale] ?? 'mk_MK');
    this.tag('name', 'twitter:card', 'summary_large_image');
    this.tag('name', 'twitter:title', fullTitle);
    this.tag('name', 'twitter:description', description);
    this.tag('name', 'twitter:image', image);
    this.tag('name', 'twitter:image:alt', alt);

    this.link('canonical', url);
    this.clearAlternates();
    if (!page.noindex) {
      for (const l of SUPPORTED_LOCALES) this.alternate(l, `${SITE_URL}/${l}${path}${page.query ?? ''}`);
      this.alternate('x-default', `${SITE_URL}/mk${path}${page.query ?? ''}`);
    }
    this.jsonLd(page.jsonLd ?? null);
  }

  /** Pages with personal data (bag, checkout, account…): keep them out of Google. */
  private(title: string): void {
    this.set({ title, description: 'Dekora', path: '', noindex: true });
  }

  // ---------- schema.org helpers ----------
  /** The shop itself: shown on the home page so Google knows who and where Dekora is. */
  storeLd(phones: string[], email: string, instagram: string): object {
    return {
      '@context': 'https://schema.org',
      '@type': 'Store',
      '@id': `${SITE_URL}/#store`,
      name: 'Dekora',
      url: SITE_URL,
      logo: `${SITE_URL}/brand/dekora_emblem.png`,
      image: absolute('/brand/hero-valentine.jpg'),
      description: 'Рачно изработени букети, подарочни кутии и вечни рози од Тетово. Достава низ цела Македонија.',
      telephone: phones[0] ? `+389${phones[0].replace(/\D/g, '').replace(/^0/, '')}` : undefined,
      email: email || undefined,
      priceRange: '400–6000 MKD',
      currenciesAccepted: 'MKD',
      paymentAccepted: 'Cash',
      address: { '@type': 'PostalAddress', addressLocality: 'Тетово', addressCountry: 'MK' },
      areaServed: { '@type': 'Country', name: 'North Macedonia' },
      sameAs: instagram ? [`https://www.instagram.com/${instagram.replace(/^@/, '')}`] : undefined,
    };
  }

  websiteLd(): object {
    const locale = this.translation.currentLocale();
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Dekora',
      url: SITE_URL,
      inLanguage: ['mk', 'en', 'sq'],
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/${locale}/shop?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    };
  }

  breadcrumbLd(items: { name: string; path: string }[]): object {
    const locale = this.translation.currentLocale();
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((it, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: it.name,
        item: `${SITE_URL}/${locale}${it.path ? '/' + it.path : ''}`,
      })),
    };
  }

  // ---------- DOM ----------
  private tag(attr: 'name' | 'property', key: string, content: string): void {
    this.meta.updateTag({ [attr]: key, content } as never);
  }

  private link(rel: string, href: string): void {
    let el = this.doc.head.querySelector(`link[rel="${rel}"]:not([hreflang])`) as HTMLLinkElement | null;
    if (!el) {
      el = this.doc.createElement('link');
      el.setAttribute('rel', rel);
      this.doc.head.appendChild(el);
    }
    el.setAttribute('href', href);
  }

  private clearAlternates(): void {
    this.doc.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
  }

  private alternate(lang: string, href: string): void {
    const el = this.doc.createElement('link');
    el.setAttribute('rel', 'alternate');
    el.setAttribute('hreflang', lang);
    el.setAttribute('href', href);
    this.doc.head.appendChild(el);
  }

  private jsonLd(data: object | object[] | null): void {
    this.doc.head.querySelectorAll('script[data-seo-ld]').forEach((el) => el.remove());
    if (!data) return;
    for (const d of Array.isArray(data) ? data : [data]) {
      const s = this.doc.createElement('script');
      s.setAttribute('type', 'application/ld+json');
      s.setAttribute('data-seo-ld', '');
      // "<" escaped so text from the database can never close the script tag.
      s.textContent = JSON.stringify(d).replace(/</g, '\\u003c');
      this.doc.head.appendChild(s);
    }
  }
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').replace(/\*/g, '').trim();
  return t.length <= max ? t : t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function absolute(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
