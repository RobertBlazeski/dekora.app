import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

const KEY = 'dekora.viewed';
const MAX = 12;

/**
 * The products this visitor opened lately (this device only, newest first). Home shows them again
 * as "Still deciding?", so someone coming back from an ad finds the gift they were looking at.
 */
@Injectable({ providedIn: 'root' })
export class RecentlyViewedService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly ids = signal<string[]>(this.read());

  add(id: string): void {
    if (!this.isBrowser || !id) return;
    const next = [id, ...this.ids().filter((x) => x !== id)].slice(0, MAX);
    this.ids.set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* private mode: just not remembered */
    }
  }

  private read(): string[] {
    if (!this.isBrowser) return [];
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, MAX) : [];
    } catch {
      return [];
    }
  }
}
