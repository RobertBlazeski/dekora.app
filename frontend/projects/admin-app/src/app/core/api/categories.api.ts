import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Category, CreateCategoryRequest, SetCategoryIconRequest, UpdateCategoryMenuRequest, UpdateCategoryRequest } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CategoriesApi {
  private readonly http = inject(HttpClient);

  getAll(): Observable<Category[]> {
    return this.http.get<Category[]>(`${environment.apiUrl}/categories`);
  }

  create(request: CreateCategoryRequest): Observable<Category> {
    return this.http.post<Category>(`${environment.apiUrl}/categories`, request);
  }

  update(id: string, request: UpdateCategoryRequest): Observable<Category> {
    return this.http.put<Category>(`${environment.apiUrl}/categories/${id}`, request);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/categories/${id}`);
  }

  /** Menu order, hidden categories and the featured one, in one go. */
  updateMenu(request: UpdateCategoryMenuRequest): Observable<void> {
    return this.http.put<void>(`${environment.apiUrl}/categories/menu`, request);
  }

  /** The products the shop shows first in this category (max 5, in order). */
  setPins(id: string, productIds: string[]): Observable<Category> {
    return this.http.put<Category>(`${environment.apiUrl}/categories/${id}/pins`, { productIds });
  }

  /** An icon of the pack, or null to let the apps guess it from the name. */
  setIcon(id: string, icon: string | null): Observable<Category> {
    const request: SetCategoryIconRequest = { icon };
    return this.http.put<Category>(`${environment.apiUrl}/categories/${id}/icon`, request);
  }

  // Pass null to clear whichever product currently showcases this category's homepage tile.
  setShowcase(id: string, productId: string | null): Observable<Category> {
    return this.http.put<Category>(`${environment.apiUrl}/categories/${id}/showcase`, { productId });
  }
}
