import { isPlatformBrowser } from '@angular/common';
import { MyOrdersService } from '../my-orders.service';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { Order } from '@dekora/shared';

export interface PlacedOrder {
  order: Order;
  cardMessage: string | null;
  coinsUsed: boolean;
  reviewCoins: number;
}

const KEY = 'dekora.last-order';

/** Hands the just-placed order to the "Order confirmed" page (survives a refresh in this tab). */
@Injectable({ providedIn: 'root' })
export class LastOrderService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly mine = inject(MyOrdersService);
  readonly placed = signal<PlacedOrder | null>(this.read());

  set(p: PlacedOrder): void {
    this.placed.set(p);
    this.mine.remember({ number: p.order.orderNumber, phone: p.order.phone });
    if (this.isBrowser) sessionStorage.setItem(KEY, JSON.stringify(p));
  }

  private read(): PlacedOrder | null {
    if (!this.isBrowser) return null;
    try {
      const raw = sessionStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as PlacedOrder) : null;
    } catch {
      return null;
    }
  }
}
