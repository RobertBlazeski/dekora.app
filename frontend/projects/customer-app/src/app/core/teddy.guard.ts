import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProductListItem } from '@dekora/shared';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import { sizeOf } from '../pages/teddies/teddies.data';
import { ProductsApi } from './api/products.api';

// The catalogue, asked for at most once a minute by this check (it's small and public).
let list$: Observable<ProductListItem[]> | null = null;
let at = 0;

/**
 * Every teddy opens on the teddy page (Мечиња), already chosen, wherever it was tapped: home,
 * shop, search, the bag or an old link. A sold-out teddy keeps its own page, where people can
 * ask to be told when it's back; so does anything the teddy page doesn't show (a teddy without
 * a size, a bouquet or box with a teddy in it).
 */
export const teddyGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id') ?? '';
  const lang = route.parent?.paramMap.get('lang') ?? 'mk';
  const router = inject(Router);
  // The made-to-order bouquet has no page of its own: it is made in the builder. A review link keeps the page.
  if (id === 'buket-po-vasha-zelba' && !route.queryParamMap.has('review'))
    return router.createUrlTree(['/', lang, 'bouquets'], { queryParams: { own: 1 } });
  if (!list$ || Date.now() - at > 60_000) {
    at = Date.now();
    list$ = inject(ProductsApi).getAll().pipe(shareReplay(1));
  }
  return list$.pipe(
    map((all) => {
      const p = all.find((x) => x.slug === id || x.id === id);
      // A review link (?review) keeps the teddy's own page, where the review is written.
      return p && p.kind === 'bear' && !route.queryParamMap.has('review') && !p.soldOut && p.slug && sizeOf(p)
        ? router.createUrlTree(['/', lang, 'teddies'], { queryParams: { bear: p.slug } })
        : true;
    }),
    // Never keep anyone off a product page because the list didn't come.
    catchError(() => {
      list$ = null;
      return of(true);
    }),
  );
};
