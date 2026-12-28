import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { OrderNotifications } from '../../core/orders/order-notifications.service';

// A stack of "you missed this order" cards, bottom-right — built up right after login (or live,
// as new orders come in while the dashboard is open) and cleared one at a time as the owner
// dismisses or opens each one.
@Component({
  selector: 'app-order-toast-stack',
  imports: [],
  templateUrl: './order-toast-stack.html',
  styleUrl: './order-toast-stack.scss',
})
export class OrderToastStack {
  protected readonly notifications = inject(OrderNotifications);
  private readonly router = inject(Router);
  /** The Overview has its own "new orders" line: no toast on top of it. */
  protected readonly onOverview = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/overview')),
      startWith(this.router.url.startsWith('/overview')),
    ),
    { initialValue: false },
  );

  protected den(n: number): string {
    return Math.round(n).toLocaleString('de-DE');
  }

  protected open(orderId: string): void {
    this.notifications.markViewedLocally(orderId);
    this.router.navigate(['/orders'], { queryParams: { open: orderId } });
  }

  protected openAll(): void {
    this.notifications.dismissAllToasts();
    this.router.navigate(['/orders'], { queryParams: { tab: 'new' } });
  }
  protected dismissAll(event: Event): void {
    event.stopPropagation();
    this.notifications.dismissAllToasts();
  }
  protected names(q: { customerName: string }[]): string {
    const n = q.map((o) => o.customerName.split(' ')[0]);
    return n.length > 3 ? n.slice(0, 3).join(', ') + '…' : n.join(', ');
  }

  protected dismiss(event: Event, orderId: string): void {
    event.stopPropagation();
    this.notifications.dismissToast(orderId);
  }
}
