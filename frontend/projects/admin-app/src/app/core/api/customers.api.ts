import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CustomerDetail, CustomerListItem } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);

  getAll(search?: string): Observable<CustomerListItem[]> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    return this.http.get<CustomerListItem[]>(`${environment.apiUrl}/customers`, { params });
  }

  getById(id: string): Observable<CustomerDetail> {
    return this.http.get<CustomerDetail>(`${environment.apiUrl}/customers/${id}`);
  }

  /** +/− coins with a reason (logged). */
  adjustCoins(id: string, amount: number, reason: string): Observable<CustomerDetail> {
    return this.http.post<CustomerDetail>(`${environment.apiUrl}/customers/${id}/coins`, { amount, reason });
  }
}
