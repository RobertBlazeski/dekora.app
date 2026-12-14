import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateOrderRequest, Order, TrackedOrder } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);

  create(request: CreateOrderRequest): Observable<Order> {
    return this.http.post<Order>(`${environment.apiUrl}/orders`, request);
  }

  track(number: string, phone: string): Observable<TrackedOrder> {
    return this.http.get<TrackedOrder>(`${environment.apiUrl}/orders/track`, { params: { number, phone } });
  }

  getMine(): Observable<Order[]> {
    return this.http.get<Order[]>(`${environment.apiUrl}/orders/mine`);
  }
}
