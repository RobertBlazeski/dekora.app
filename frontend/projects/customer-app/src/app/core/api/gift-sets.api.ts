import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';
import { GiftSetsNow } from '@dekora/shared';
import { environment } from '../../../environments/environment';

/** Ready-made sets for now (the occasion coming up first). Loaded once per visit. */
@Injectable({ providedIn: 'root' })
export class GiftSetsApi {
  private readonly http = inject(HttpClient);
  private cached?: Observable<GiftSetsNow>;

  now(): Observable<GiftSetsNow> {
    this.cached ??= this.http.get<GiftSetsNow>(`${environment.apiUrl}/gift-sets`).pipe(
      catchError(() => of({ season: null, daysLeft: null, sets: [] })),
      shareReplay(1),
    );
    return this.cached;
  }
}
