import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateReviewRequest, Review, ReviewAdmin } from '@dekora/shared';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReviewsApi {
  private readonly http = inject(HttpClient);

  getForProduct(productId: string): Observable<Review[]> {
    return this.http.get<Review[]>(`${environment.apiUrl}/products/${productId}/reviews`);
  }

  /** Approved reviews of several products at once (the teddy page: all of its teddies). */
  getForProducts(ids: string[]): Observable<Review[]> {
    return this.http.get<Review[]>(`${environment.apiUrl}/reviews/for`, { params: { ids: ids.join(',') } });
  }

  getRecent(take = 8): Observable<ReviewAdmin[]> {
    return this.http.get<ReviewAdmin[]>(`${environment.apiUrl}/reviews/recent`, { params: { take } });
  }

  create(request: CreateReviewRequest): Observable<Review> {
    return this.http.post<Review>(`${environment.apiUrl}/reviews`, request);
  }

  /** The same with up to 3 photos (already made smaller in the browser). */
  createWithPhotos(request: CreateReviewRequest, photos: Blob[]): Observable<Review> {
    const form = new FormData();
    form.append('productId', request.productId);
    form.append('rating', String(request.rating));
    form.append('text', request.text);
    if (request.reviewerName) form.append('reviewerName', request.reviewerName);
    photos.forEach((p, i) => form.append('photos', p, `photo-${i + 1}.jpg`));
    return this.http.post<Review>(`${environment.apiUrl}/reviews/with-photos`, form);
  }
}
