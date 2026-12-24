import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CartItem } from './cart.model';

const STORAGE_KEY = 'dekora.cart';

// crypto.randomUUID only exists on secure pages (https / localhost). On plain http — e.g. the
// shop opened from a phone over Wi-Fi — it's undefined, which made "Add to bag" silently fail.
function newLineId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly items = signal<CartItem[]>(this.readStoredItems());

  readonly cartItems = this.items.asReadonly();
  readonly itemCount = computed(() => this.items().reduce((sum, i) => sum + i.quantity, 0));
  readonly subtotal = computed(() => this.items().reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));

  addItem(item: Omit<CartItem, 'id'>): void {
    const newItem: CartItem = { ...item, id: newLineId() };
    this.items.update((items) => [...items, newItem]);
    this.persist();
  }

  removeItem(id: string): void {
    this.items.update((items) => items.filter((i) => i.id !== id));
    this.persist();
  }

  /** "Врати": the removed line comes back where it was. */
  restoreItem(item: CartItem, index: number): void {
    this.items.update((items) => (items.some((i) => i.id === item.id) ? items : [...items.slice(0, index), item, ...items.slice(index)]));
    this.persist();
  }

  updateQuantity(id: string, quantity: number): void {
    if (quantity < 1) return;
    this.items.update((items) => items.map((i) => (i.id === id ? { ...i, quantity } : i)));
    this.persist();
  }

  updateItem(id: string, patch: Partial<Omit<CartItem, 'id'>>): void {
    this.items.update((items) => items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    this.persist();
  }

  clear(): void {
    this.items.set([]);
    this.persist();
  }

  private persist(): void {
    if (this.isBrowser) localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items()));
  }

  private readStoredItems(): CartItem[] {
    if (!this.isBrowser) return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as CartItem[];
    } catch {
      return [];
    }
  }
}
