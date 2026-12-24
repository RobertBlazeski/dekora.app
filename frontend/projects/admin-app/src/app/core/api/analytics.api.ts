import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AnalyticsOverview, CategorySales, ChannelSplit, DailyMetric, DailySales, DashboardToday, OrderQuality, TopProduct } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AnalyticsApi {
  private readonly http = inject(HttpClient);

  getChannels(range: '7d' | '30d'): Observable<ChannelSplit> {
    return this.http.get<ChannelSplit>(`${environment.apiUrl}/analytics/channels`, { params: { range } });
  }

  getQuality(days = 28): Observable<OrderQuality> {
    return this.http.get<OrderQuality>(`${environment.apiUrl}/analytics/quality`, { params: { days } });
  }

  today(): Observable<DashboardToday> {
    return this.http.get<DashboardToday>(`${environment.apiUrl}/dashboard/today`);
  }

  getOverview(): Observable<AnalyticsOverview> {
    return this.http.get<AnalyticsOverview>(`${environment.apiUrl}/analytics/overview`);
  }

  getDaily(range: '7d' | '30d'): Observable<DailyMetric[]> {
    return this.http.get<DailyMetric[]>(`${environment.apiUrl}/analytics/daily`, { params: { range } });
  }

  getSalesPerDay(range: '7d' | '30d'): Observable<DailySales[]> {
    return this.http.get<DailySales[]>(`${environment.apiUrl}/analytics/sales-per-day`, { params: { range } });
  }

  getSalesByCategory(range: '7d' | '30d'): Observable<CategorySales[]> {
    return this.http.get<CategorySales[]>(`${environment.apiUrl}/analytics/by-category`, { params: { range } });
  }

  getTopProducts(range: '7d' | '30d', take = 5): Observable<TopProduct[]> {
    return this.http.get<TopProduct[]>(`${environment.apiUrl}/analytics/top-products`, { params: { range, take } });
  }
}
