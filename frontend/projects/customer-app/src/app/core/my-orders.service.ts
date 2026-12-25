import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

export interface MyOrder { number: string; phone: string; at?: number }
const KEY = 'dekora.track';

/** The last orders placed or looked up on this device, so "where is my gift?" needs no typing. Kept here only, nothing is sent. */
@Injectable({ providedIn: 'root' })
export class MyOrdersService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly list = signal<MyOrder[]>(this.read());

  remember(m: MyOrder): void {
    const old = this.list().find((x) => x.number === m.number);
    const list = [{ ...m, at: old?.at ?? m.at ?? Date.now() }, ...this.list().filter((x) => x.number !== m.number)].slice(0, 3);
    this.list.set(list);
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      /* private mode */
    }
  }
  private read(): MyOrder[] {
    if (!this.browser) return [];
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(v) ? v.filter((x) => x?.number && x?.phone).slice(0, 3) : [];
    } catch {
      return [];
    }
  }
}
