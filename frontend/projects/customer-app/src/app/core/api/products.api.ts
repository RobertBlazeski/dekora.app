import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of } from 'rxjs';
import { AddonSuggestion, ProductCategory, ProductDetail, ProductListItem, GiftVersion, SwapGroup } from '@dekora/shared';
import { environment } from '../../../environments/environment';

export interface ProductSearchParams {
  search?: string;
  category?: ProductCategory;
  tag?: string;
}

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly http = inject(HttpClient);

  getAll(params: ProductSearchParams = {}): Observable<ProductListItem[]> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.category) httpParams = httpParams.set('category', params.category);
    if (params.tag) httpParams = httpParams.set('tag', params.tag);

    return this.http.get<ProductListItem[]>(`${environment.apiUrl}/products`, { params: httpParams });
  }

  /** Accepts the product id or its readable slug ("buket-blagodaram"). */
  getById(idOrSlug: string): Observable<ProductDetail> {
    const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    return this.http.get<ProductDetail>(
      isId ? `${environment.apiUrl}/products/${idOrSlug}` : `${environment.apiUrl}/products/by-slug/${encodeURIComponent(idOrSlug)}`,
    );
  }

  /** The occasions coming up (the API's gifting calendar), closest first. */
  season(): Observable<{ category: string; daysLeft: number }[]> {
    return this.http.get<{ category: string; daysLeft: number }[]>(`${environment.apiUrl}/season`).pipe(catchError(() => of([])));
  }

  getTrending(take = 12): Observable<ProductListItem[]> {
    return this.http.get<ProductListItem[]>(`${environment.apiUrl}/products/trending`, { params: { take } });
  }

  /** "Complete the gift": small things that go with what's in the bag. */
  getAddons(forIds: string[], exclude: string[] = [], take = 3, mode?: 'bag' | 'page', price?: number | null, left?: number | null): Observable<AddonSuggestion[]> {
    return this.http.get<AddonSuggestion[]>(`${environment.apiUrl}/products/addons`, {
      params: { for: forIds.join(','), exclude: exclude.join(','), take, ...(mode ? { mode } : {}), ...(price ? { price } : {}), ...(left && left > 0 ? { left: Math.round(left) } : {}) },
    });
  }

  /** Which suggestions a visitor saw and which one they added: the ranking learns from it. */
  reportSuggestions(shown: string[], added?: string | null): void {
    if (typeof window === 'undefined' || (!shown.length && !added)) return;
    this.http.post(`${environment.apiUrl}/suggestions/events`, { shown, added: added ?? null }).subscribe({ error: () => {} });
  }

  getVersions(productId: string, price?: number | null): Observable<GiftVersion[]> {
    return this.http.get<GiftVersion[]>(`${environment.apiUrl}/products/${productId}/versions`, { params: price ? { price } : {} });
  }

  /** The same teddy in other colours and the other teddy sizes. */
  getFamily(productId: string): Observable<ProductListItem[]> {
    return this.http.get<ProductListItem[]>(`${environment.apiUrl}/products/${productId}/family`);
  }

  getSwap(productId: string, itemId: string, inSet: string[]): Observable<SwapGroup[]> {
    return this.http.get<SwapGroup[]>(`${environment.apiUrl}/products/${productId}/swap`, { params: { item: itemId, inSet: inSet.join(',') } });
  }

  getAlsoOrdered(productId: string, take = 8): Observable<ProductListItem[]> {
    return this.http.get<ProductListItem[]>(`${environment.apiUrl}/products/${productId}/also-ordered`, {
      params: { take },
    });
  }
}
