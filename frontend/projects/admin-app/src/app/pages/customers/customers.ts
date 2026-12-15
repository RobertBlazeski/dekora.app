import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerListItem } from '@dekora/shared';
import { PeopleTabs } from '../../components/people-tabs/people-tabs';
import { CustomersApi } from '../../core/api/customers.api';

/** Customers (prototype AdminPeople.dc.html › Customers): readable rows, tap for details. */
@Component({
  selector: 'app-customers',
  imports: [PeopleTabs, DatePipe, RouterLink],
  templateUrl: './customers.html',
  styleUrl: './customers.scss',
})
export class Customers {
  private readonly api = inject(CustomersApi);
  protected readonly search = signal('');
  protected readonly customers = signal<CustomerListItem[]>([]);
  protected readonly open = signal<string | null>(null);
  protected readonly sort = signal<'spent' | 'orders' | 'recent'>('spent');
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly sorted = computed(() => {
    const l = [...this.customers()];
    switch (this.sort()) {
      case 'orders':
        return l.sort((a, b) => b.orderCount - a.orderCount);
      case 'recent':
        return l.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      default:
        return l.sort((a, b) => b.totalSpent - a.totalSpent);
    }
  });
  protected readonly totals = computed(() => ({
    count: this.customers().length,
    spent: this.customers().reduce((s, c) => s + c.totalSpent, 0),
    coins: this.customers().reduce((s, c) => s + c.points, 0),
  }));

  constructor() {
    effect(() => {
      const q = this.search();
      this.api.getAll(q || undefined).subscribe({ next: (c) => this.customers.set(c), error: () => {} });
    });
  }

  protected onSearch(v: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.search.set(v), 250);
  }
  protected initial(name: string): string {
    return (name.trim()[0] ?? '?').toUpperCase();
  }
  protected den(n: number): string {
    return Math.round(n).toLocaleString('en-US');
  }
  protected tel(p: string): string {
    return 'tel:' + p.replace(/[^\d+]/g, '');
  }
  protected toggle(id: string): void {
    this.open.set(this.open() === id ? null : id);
  }
  protected exportCsv(): void {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [['Name', 'Email', 'Phone', 'Customer since', 'Orders', 'Spent (MKD)', 'Coins']].concat(
      this.sorted().map((c) => [c.fullName, c.email, c.phone ?? '', c.createdAt.slice(0, 10), String(c.orderCount), String(Math.round(c.totalSpent)), String(c.points)]),
    );
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dekora-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
