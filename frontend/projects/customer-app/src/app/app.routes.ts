import { Routes } from '@angular/router';
import { teddyGuard } from './core/teddy.guard';
import { DEFAULT_LOCALE } from './i18n/locale';
import { localeGuard } from './i18n/locale.guard';
import { environment } from '../environments/environment';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: DEFAULT_LOCALE },
  // Hidden design-system gallery (redesign Phase 1): development only, never in the live shop.
  ...(environment.production
    ? []
    : [{ path: 'dev/components', loadComponent: () => import('./pages/dev-components/dev-components').then((m) => m.DevComponents) }]),
  {
    path: ':lang',
    canActivate: [localeGuard],
    // Without this, switching from /mk/shop to /en/shop wouldn't re-run the guard (only the
    // child route changes by default) and the locale would silently fail to update.
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    children: [
      { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.Home) },
      { path: 'shop', loadComponent: () => import('./pages/shop/shop').then((m) => m.Shop) },
      {
        path: 'product/:id',
        canActivate: [teddyGuard],
        loadComponent: () => import('./pages/product-detail/product-detail').then((m) => m.ProductDetail),
      },
      { path: 'teddies', loadComponent: () => import('./pages/teddies/teddies').then((m) => m.Teddies) },
      { path: 'bouquets', loadComponent: () => import('./pages/bouquets/bouquets').then((m) => m.Bouquets) },
      { path: 'build', loadComponent: () => import('./pages/build/build').then((m) => m.Build) },
      { path: 'mine', loadComponent: () => import('./pages/mine/mine').then((m) => m.Mine), data: { private: 'ui.seo.account' } },
      { path: 'cart', loadComponent: () => import('./pages/cart/cart').then((m) => m.Cart), data: { private: 'ui.seo.bag' } },
      { path: 'checkout', loadComponent: () => import('./pages/checkout/checkout').then((m) => m.Checkout), data: { private: 'ui.seo.checkout' } },
      {
        path: 'order-confirmed',
        loadComponent: () => import('./pages/order-confirmed/order-confirmed').then((m) => m.OrderConfirmed),
        data: { private: 'ui.seo.thanks' },
      },
      { path: 'review/:number', loadComponent: () => import('./pages/review/review').then((m) => m.Review), data: { private: 'ui.seo.account' } },
      { path: 'track', loadComponent: () => import('./pages/track/track').then((m) => m.Track) },
      { path: 'not-found', loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound), data: { private: 'ui.seo.notFound' } },
      { path: 'login', loadComponent: () => import('./pages/sign-in/sign-in').then((m) => m.SignIn), data: { mode: 'in', private: 'ui.seo.signIn' } },
      { path: 'signup', loadComponent: () => import('./pages/sign-in/sign-in').then((m) => m.SignIn), data: { mode: 'new', private: 'ui.seo.signUp' } },
      { path: 'forgot-password', loadComponent: () => import('./pages/sign-in/sign-in').then((m) => m.SignIn), data: { mode: 'reset', private: 'ui.seo.reset' } },
      {
        path: 'reset-password',
        loadComponent: () => import('./pages/reset-password/reset-password').then((m) => m.ResetPassword),
        data: { private: 'ui.seo.reset' },
      },
      { path: 'profile', loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile), data: { private: 'ui.seo.account' } },
      { path: 'wishlist', loadComponent: () => import('./pages/wishlist/wishlist').then((m) => m.Wishlist), data: { private: 'ui.seo.saved' } },
      { path: 'decorations', loadComponent: () => import('./pages/decorations/decorations').then((m) => m.Decorations) },
      { path: 'decorations/:slug', loadComponent: () => import('./pages/decoration/decoration').then((m) => m.Decoration) },
      { path: 'decor-designer', loadComponent: () => import('./pages/decor-designer/decor-designer').then((m) => m.DecorDesigner) },
      { path: 'faq', loadComponent: () => import('./pages/faq/faq').then((m) => m.Faq) },
      { path: 'about', loadComponent: () => import('./pages/about/about').then((m) => m.About) },
      { path: 'personalizirani-podaroci', loadComponent: () => import('./pages/personalised/personalised').then((m) => m.Personalised) },
      {
        path: 'terms',
        loadComponent: () => import('./pages/legal/legal-page/legal-page').then((m) => m.LegalPage),
        data: { doc: 'terms' },
      },
      {
        path: 'privacy',
        loadComponent: () => import('./pages/legal/legal-page/legal-page').then((m) => m.LegalPage),
        data: { doc: 'privacy' },
      },
      {
        path: 'refund-policy',
        loadComponent: () => import('./pages/legal/legal-page/legal-page').then((m) => m.LegalPage),
        data: { doc: 'refund' },
      },
      { path: '**', loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound), data: { private: 'ui.seo.notFound' } },
    ],
  },
  { path: '**', redirectTo: DEFAULT_LOCALE },
];
