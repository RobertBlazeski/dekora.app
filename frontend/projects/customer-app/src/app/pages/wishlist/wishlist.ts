import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductListItem, resolveAssetUrl, resolveProductName } from '@dekora/shared';
import { EmText, EmptyState, SaveHeart } from '@dekora/ui';
import { environment } from '../../../environments/environment';
import { ProductsApi } from '../../core/api/products.api';
import { AuthService } from '../../core/auth/auth.service';
import { WishlistService } from '../../core/wishlist/wishlist.service';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { TranslationService } from '../../i18n/translation.service';
import { formatDen } from '../home/home';

/**
 * Saved gifts (prototype Wishlist.dc.html). Un-saving keeps the card ("Removed · tap the heart to
 * keep it") until the next visit; sold-out gifts offer "Tell me when it's back".
 */
@Component({
  selector: 'app-wishlist',
  imports: [TranslatePipe, RouterLink, SaveHeart, EmText, EmptyState],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.scss',
})
export class Wishlist {
  private readonly http = inject(HttpClient);
  protected readonly wishlist = inject(WishlistService);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);

  private readonly all = signal<ProductListItem[]>([]);
  protected readonly loaded = signal(false);
  /** Ids shown on this visit (snapshot), so un-saved cards stay until the next visit. */
  private readonly shownIds = signal<string[]>(this.wishlist.idsSnapshot());
  protected readonly items = computed(() => {
    const byId = new Map(this.all().map((p) => [p.id, p]));
    return this.shownIds().map((id) => byId.get(id)).filter((p): p is ProductListItem => !!p);
  });

  protected readonly askFor = signal<string | null>(null);
  protected readonly contact = signal('');
  protected readonly asked = signal<Set<string>>(new Set());
  protected readonly askError = signal(false);

  constructor() {
    inject(ProductsApi).getAll().subscribe({
      next: (p) => {
        this.all.set(p);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }

  protected link(...p: (string | number)[]): (string | number)[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected name(p: ProductListItem): string {
    return resolveProductName(this.translation.currentLocale(), p);
  }
  protected img(u: string | null): string | null {
    return resolveAssetUrl(environment.apiUrl, u);
  }
  protected price(p: ProductListItem): string {
    return this.translation.translate('ui.common.fromPrice', { price: formatDen(p.lowestPrice) });
  }
  protected toggle(p: ProductListItem): void {
    this.wishlist.toggle(p.id);
  }

  protected tellMe(p: ProductListItem): void {
    if (this.auth.isLoggedIn()) {
      this.send(p.id, null);
    } else {
      this.askError.set(false);
      this.contact.set('');
      this.askFor.set(p.id);
    }
  }
  protected submitContact(id: string): void {
    const v = this.contact().trim();
    if (v.length < 6) {
      this.askError.set(true);
      return;
    }
    this.send(id, v);
  }
  private send(productId: string, contact: string | null): void {
    const isEmail = !!contact && contact.includes('@');
    this.http
      .post(`${environment.apiUrl}/back-in-stock`, {
        productId,
        email: isEmail ? contact : null,
        phone: contact && !isEmail ? contact : null,
        locale: this.translation.currentLocale(),
      })
      .subscribe({
        next: () => {
          this.asked.update((s) => new Set(s).add(productId));
          this.askFor.set(null);
        },
        error: () => this.askError.set(true),
      });
  }
  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
}
