import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GiftSet, GiftSetRequest } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class GiftSetsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/gift-sets`;

  getAll(): Observable<GiftSet[]> {
    return this.http.get<GiftSet[]>(`${this.base}/all`);
  }
  create(r: GiftSetRequest): Observable<GiftSet> {
    return this.http.post<GiftSet>(this.base, r);
  }
  update(id: string, r: GiftSetRequest): Observable<GiftSet> {
    return this.http.put<GiftSet>(`${this.base}/${id}`, r);
  }
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
  reorder(order: string[]): Observable<void> {
    return this.http.put<void>(`${this.base}/order`, { order });
  }
}
