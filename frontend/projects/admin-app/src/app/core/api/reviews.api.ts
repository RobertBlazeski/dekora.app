import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ReviewAdmin, ReviewStats, ReviewStatus } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly http = inject(HttpClient);

  getAll(): Observable<ReviewAdmin[]> {
    return this.http.get<ReviewAdmin[]>(`${environment.apiUrl}/reviews`);
  }

  getStats(): Observable<ReviewStats> {
    return this.http.get<ReviewStats>(`${environment.apiUrl}/reviews/stats`);
  }

  setStatus(id: string, status: ReviewStatus): Observable<ReviewAdmin> {
    return this.http.patch<ReviewAdmin>(`${environment.apiUrl}/reviews/${id}/status`, { status });
  }

  /** One photo of a review: approved (shows in the shop) or hidden. Answers with the whole review. */
  setPhotoStatus(photoId: string, status: ReviewStatus): Observable<ReviewAdmin> {
    return this.http.patch<ReviewAdmin>(`${environment.apiUrl}/reviews/photos/${photoId}/status`, { status });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/reviews/${id}`);
  }
}
