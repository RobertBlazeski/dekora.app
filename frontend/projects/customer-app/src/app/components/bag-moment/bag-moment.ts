import { Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { ProductListItem } from '@dekora/shared';
import { CartService } from '../../core/cart/cart.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { PeopleService } from '../../core/people.service';
import { PicksService } from '../../core/picks.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { fill, texts } from '../../core/texts';
import { TranslationService } from '../../i18n/translation.service';
import { NavService } from '../../shell/nav.service';
import { Icon } from '../../ui/icon';
import { Ribbon, ribbonTone } from '../../ui/ribbon';

/** Right after something went into the bag: what it is, the words on it, its size, and good company for it. */
@Component({
  selector: 'app-bag-moment',
  imports: [RouterLink, Icon, Ribbon],
  template: `
    @if (q.moment(); as m) {
      <section class="bm" role="status" (pointerenter)="hold()" (focusin)="hold()" (pointerdown)="hold()">
        <button type="button" class="rb x" (click)="q.close()" [attr.aria-label]="t().close"><fr-i n="close" [s]="22" /></button>
        <p class="t2 h">{{ people.name() ? fill(t().inFor, { name: people.name() }) : t().in }}</p>
        <div class="tp">
          <span class="ps" [class]="'ps ps--' + pics(m.photos).length">@for (p of pics(m.photos); track $index) {<img [src]="p" alt="" />}</span>
          <span class="tt"><b>{{ m.title }}</b><span class="price">{{ picks.den(price()) }}</span></span>
        </div>
        @if (m.lettering) {<div class="rib"><fr-ribbon [text]="m.lettering" [tone]="tone()" [editable]="true" [max]="shop.personal().ribbonMaxLetters" [label]="t().words" (typed)="q.setWords($event)" /></div>}
        @if (sizes().length > 1) {
          <div class="rail sz" role="group" [attr.aria-label]="t().size">
            @for (s of sizes(); track s.name) {<button type="button" class="ch" [class.on]="s.name === m.size" [attr.aria-pressed]="s.name === m.size" (click)="q.pickSize(s.name)">{{ s.label }}<small>{{ picks.den(s.price) }}</small></button>}
          </div>
        }
        @if (q.suggestions(); as list) {
          @if (list.length) {
            <p class="w">{{ t().with }}</p>
            <ul class="ls" role="list">
              @for (s of list.slice(0, 3); track s.item.id) {
                <li><img [src]="picks.img(s.item.primaryImageUrl, 320)" alt="" /><span>{{ picks.name(s.item) }}<b>{{ picks.den(s.item.lowestPrice) }}</b></span>
                  <button type="button" class="b b--white" [disabled]="!!q.busy()" [attr.aria-label]="t().add + ': ' + picks.name(s.item)" (click)="take(s.item, $event)">{{ t().add }}</button></li>
              }
            </ul>
          }
        }
        <div class="ft">
          <button type="button" class="b b--white" (click)="q.close()">{{ t().on }}</button>
          <a class="b" [routerLink]="nav.link('cart')" (click)="q.close()"><span>{{ t().bag }}</span><span class="price">{{ picks.den(cart.subtotal()) }}</span></a>
        </div>
      </section>
    }
  `,
  styles: `
    .bm { position: fixed; z-index: 70; left: 0; right: 0; bottom: 0; max-height: 88svh; overflow: hidden auto; padding: 22px 20px calc(16px + env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0; background: var(--card); box-shadow: 0 -18px 50px -18px rgba(58, 12, 24, .4); animation: bmUp .38s cubic-bezier(.22, .8, .3, 1); --side: 20px; }
    @keyframes bmUp { from { transform: translateY(100%); } }
    .x { position: absolute; right: 10px; top: 12px; } .bm .h { margin: 0; padding-right: 52px; font-size: 25px; }
    .tp { display: flex; align-items: center; gap: 14px; margin-top: 16px; } .tt { flex: 1; min-width: 0; b { display: block; margin-bottom: 5px; font: 400 17.5px/1.25 var(--font-display); } .price { font-size: 17px; color: var(--wine); } }
    .ps { display: flex; flex: none; img { width: 76px; height: 76px; border-radius: 16px; object-fit: cover; background: var(--color-blush); box-shadow: 0 0 0 3px var(--card); } img + img { margin-left: -28px; } }
    .rib { margin-top: 16px; } .bm .sz { margin-top: 14px; small { font-size: 14px; opacity: .8; } }
    .w { margin: 22px 0 4px; font: 600 16px/1.3 var(--text); } .ls { margin: 0; padding: 0; list-style: none; li { display: flex; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--line); } li:last-child { border: 0; } img { flex: none; width: 58px; height: 58px; border-radius: 13px; object-fit: cover; background: var(--color-blush); } span { flex: 1; min-width: 0; font-size: 16px; line-height: 1.3; b { display: block; margin-top: 2px; color: var(--wine); font-weight: 600; } } .b { flex: none; min-height: 46px; padding: 0 16px; font-size: 15px; } }
    .ft { position: sticky; bottom: calc(-16px - env(safe-area-inset-bottom)); z-index: 2; display: flex; gap: 10px; margin: 12px -20px calc(-16px - env(safe-area-inset-bottom)); padding: 12px 20px calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: var(--card); .b { flex: 1 1 auto; min-height: 54px; padding: 0 16px; white-space: nowrap; font-size: 16px; .price { color: inherit; font-size: 16px; } } }
    @media (max-width: 374px) { .ft .b { padding: 0 11px; font-size: 15px; } }
    @media (min-width: 900px) { .bm { left: auto; right: 28px; bottom: 28px; width: 430px; border-radius: 26px; padding-bottom: 22px; } }
  `,
})
export class BagMoment {
  protected readonly q = inject(QuickAddService);
  protected readonly cart = inject(CartService);
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly people = inject(PeopleService);
  protected readonly picks = inject(PicksService);
  protected readonly nav = inject(NavService);
  private readonly loc = inject(TranslationService).currentLocale;
  protected readonly fill = fill;
  private readonly held = signal(false);
  protected readonly t = texts({
    mk: { in: 'Додадено во кошничката', inFor: 'Додадено за {name}', words: 'Натпис на лентата', size: 'Големина', with: 'Оди заедно со ова', add: 'Додај', on: 'Продолжи', bag: 'Кошничка', close: 'Затвори', roses: 'рози' },
    en: { in: 'Added to your bag', inFor: 'Added for {name}', words: 'Words on the ribbon', size: 'Size', with: 'Goes well with it', add: 'Add', on: 'Keep shopping', bag: 'Bag', close: 'Close', roses: 'roses' },
    sq: { in: 'U shtua në shportë', inFor: 'U shtua për {name+}', words: 'Mbishkrimi në fjongo', size: 'Madhësia', with: 'Shkon bashkë me këtë', add: 'Shto', on: 'Vazhdo', bag: 'Shporta', close: 'Mbyll', roses: 'trëndafila' },
  });
  private readonly lines = computed(() => this.cart.cartItems().filter((i) => this.q.moment()?.lines.includes(i.id)));
  protected readonly price = computed(() => this.lines().reduce((n, i) => n + i.unitPrice * i.quantity, 0));
  protected readonly tone = computed(() => ribbonTone(this.picks.ordered().find((p) => p.id === this.lines().find((l) => l.lettering)?.productId)?.colorFamily));
  protected readonly sizes = computed(() => {
    const d = this.q.moment()?.detail;
    if (!d?.sizesEnabled || d.customSizeEnabled) return [];
    const roses = d.sizes.every((s) => (s.roseCount ?? 0) > 0);
    return d.sizes.map((s) => ({ name: s.name, price: s.discountedPrice ?? s.price, label: roses ? `${s.roseCount} ${this.t().roses}` : (this.loc() === 'en' ? s.nameEn : this.loc() === 'sq' ? s.nameSq : null) ?? s.name }));
  });

  constructor() {
    let t: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const m = this.q.moment();
      clearTimeout(t);
      if (!m) this.held.set(false);
      // Leaves by itself after a while, unless somebody is using it.
      else if (!this.held()) t = setTimeout(() => this.q.close(), 14000);
    });
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart && this.q.moment()) this.q.close();
    });
  }
  protected pics(p: string[]): string[] {
    return p.slice(0, 3);
  }
  protected hold(): void {
    this.held.set(true);
  }
  protected take(p: ProductListItem, e: Event): void {
    this.q.add(p, (e.currentTarget as HTMLElement).closest('li')!.querySelector('img'), 'after_add');
  }
}
