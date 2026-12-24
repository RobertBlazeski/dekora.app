import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Category } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CategoriesApi {
  private readonly http = inject(HttpClient);

  getAll(): Observable<Category[]> {
    // A category with no products yet (e.g. Балони) isn't offered anywhere in the shop.
    return this.http.get<Category[]>(`${environment.apiUrl}/categories`).pipe(map((l) => l.filter((c) => c.productCount !== 0)));
  }
}
