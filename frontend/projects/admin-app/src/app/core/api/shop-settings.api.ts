import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ShopSettings } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ShopSettingsApi {
  private readonly http = inject(HttpClient);

  get(): Observable<ShopSettings> {
    return this.http.get<ShopSettings>(`${environment.apiUrl}/shop-settings/admin`);
  }

  update(s: ShopSettings): Observable<ShopSettings> {
    return this.http.put<ShopSettings>(`${environment.apiUrl}/shop-settings`, s);
  }

  dmLeadCount(days = 7): Observable<number> {
    return this.http.get<number>(`${environment.apiUrl}/dm-leads/count`, { params: { days } });
  }
}
