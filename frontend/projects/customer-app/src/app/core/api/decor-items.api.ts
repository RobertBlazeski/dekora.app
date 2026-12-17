import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface DecorItem {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  titleSq: string | null;
  description: string;
  descriptionEn: string | null;
  descriptionSq: string | null;
  occasion: string;
  images: string[];
  priceFrom: number | null;
  isVisible: boolean;
  sortOrder: number;
}

export interface DecorInquiry {
  name: string;
  phone: string;
  contactVia: 'phone' | 'viber' | 'wa' | 'ig';
  instagram: string | null;
  date: string | null;
  city: string | null;
  note: string | null;
  locale: string;
  website: string;
}

/** Occasion keys shared with the designer and the owner's showcase editor. */
export const DECOR_OCCASIONS = ['bday', 'first', 'christ', 'wed', 'baby', 'grad', 'biz', 'other'] as const;

@Injectable({ providedIn: 'root' })
export class DecorItemsApi {
  private readonly http = inject(HttpClient);

  list(): Observable<DecorItem[]> {
    return this.http.get<DecorItem[]>(`${environment.apiUrl}/decor-items`);
  }
  get(slug: string): Observable<DecorItem> {
    return this.http.get<DecorItem>(`${environment.apiUrl}/decor-items/${encodeURIComponent(slug)}`);
  }
  inquire(id: string, body: DecorInquiry): Observable<{ id: string; reference: string }> {
    return this.http.post<{ id: string; reference: string }>(`${environment.apiUrl}/decor-items/${id}/inquiry`, body);
  }
}
