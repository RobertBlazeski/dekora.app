import { CanDeactivateFn, Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { accessGuard } from './core/auth/access.guard';

/** Pages with a form ask before leaving with unsaved changes (back swipe, links, Exit). */
const unsavedChanges: CanDeactivateFn<{ canLeave?: () => boolean | Promise<boolean> }> = (c) => (c?.canLeave ? c.canLeave() : true);

// This app is intended to be deployed under its own protected area (e.g. an /admin/
// base path or subdomain) per the handoff spec — routes below are relative to that root.
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login').then((m) => m.Login) },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', loadComponent: () => import('./pages/overview/overview').then((m) => m.Overview) },
      { path: 'analytics', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/analytics/analytics').then((m) => m.Analytics) },
      { path: 'orders', loadComponent: () => import('./pages/orders/orders').then((m) => m.Orders) },
      { path: 'decorations', loadComponent: () => import('./pages/decorations/decorations').then((m) => m.Decorations) },
      { path: 'decorations/showcase', loadComponent: () => import('./pages/decor-showcase/decor-showcase').then((m) => m.DecorShowcase) },
      { path: 'products', canActivate: [accessGuard('products')], loadComponent: () => import('./pages/products/products').then((m) => m.Products) },
      { path: 'products/new', canActivate: [accessGuard('products')], canDeactivate: [unsavedChanges], loadComponent: () => import('./pages/product-editor/product-editor').then((m) => m.ProductEditor) },
      { path: 'products/:id', canActivate: [accessGuard('products')], canDeactivate: [unsavedChanges], loadComponent: () => import('./pages/product-editor/product-editor').then((m) => m.ProductEditor) },
      { path: 'sets', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/gift-sets/gift-sets').then((m) => m.GiftSetsPage) },
      { path: 'homepage', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/homepage/homepage').then((m) => m.Homepage) },
      { path: 'customers', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/customers/customers').then((m) => m.Customers) },
      { path: 'reviews', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/reviews/reviews').then((m) => m.Reviews) },
      { path: 'faq', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/faq/faq').then((m) => m.Faq) },
      {
        path: 'notifications',
        canActivate: [accessGuard('everything')],
        loadComponent: () => import('./pages/notifications/notifications').then((m) => m.Notifications),
      },
      { path: 'settings', canActivate: [accessGuard('everything')], loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings) },
      { path: '**', redirectTo: 'overview' },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
