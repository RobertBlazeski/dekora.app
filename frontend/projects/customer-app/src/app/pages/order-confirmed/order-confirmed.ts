import { MarketingTagsService } from '../../core/marketing-tags.service';
import { InstallOffer } from '../../components/install-offer/install-offer';
import { Component, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Coin, EmText, burst, canMove } from '@dekora/ui';
import { TranslatePipe } from '../../i18n/translate.pipe';
import { formatMkPhone, resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { AuthService } from '../../core/auth/auth.service';
import { LastOrderService } from '../../core/cart/last-order.service';
import { TranslationService } from '../../i18n/translation.service';
import { formatDay } from '../../core/dates';
import { formatDen } from '../../core/money';
import { PeopleService } from '../../core/people.service';
import { fill, texts } from '../../core/texts';
import { Icon } from '../../ui/icon';
import { CallLine } from '../../components/call-line/call-line';
import { OwnPhotos } from '../../components/own-photos/own-photos';
import { names } from '../../core/product-name';
import { SaveDate } from './save-date';

/** Order confirmed: the gift wraps itself, what happens next, and the day worth remembering. */
@Component({
  selector: 'app-order-confirmed',
  imports: [RouterLink, TranslatePipe, EmText, Coin, Icon, SaveDate, CallLine, OwnPhotos, InstallOffer],
  templateUrl: './order-confirmed.html',
  styleUrl: './order-confirmed.scss',
})
export class OrderConfirmed {
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly people = inject(PeopleService);
  protected readonly fill = fill;
  protected readonly icons = ['phone', 'hand', 'van'];
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');
  protected readonly photos = computed(() =>
    (this.order()?.items ?? []).slice(0, 3).map((i) => resolveAssetUrl(environment.apiUrl, i.imageUrl, 320)).filter((u): u is string => !!u),
  );
  /** Call, make, send, pay: what the customer can expect and when. */
  protected readonly next = computed(() => {
    const o = this.order();
    if (!o) return [];
    const t = (k: string, p?: Record<string, string>) => this.translation.translate('ui.ok.' + k, p);
    const made = new Date(o.createdAt), call = { t: t('n1'), s: fill(this.t().callOn, { p: formatMkPhone(o.phone).replace(/ /g, '\u00a0') }) };
    const when = o.preferredDate
      ? t(o.deliveryMethod === 'ElsOfficePickup' ? 'nOffice' : 'nDate', { date: this.dateText() })
      : t('nAsap', this.shop.arrivalWords(Number.isNaN(+made) ? new Date() : made));
    return o.isTetovo
      ? [call, { t: t('n2'), s: t('n2s') }, { t: t('n3tet'), s: t('n3tets') }]
      : [call, { t: t('n2'), s: t('n2s') }, { t: t('n3'), s: when }];
  });
  protected readonly ids = computed(() => (this.order()?.items ?? []).map((i) => i.productId));
  /** Only when one of the ribbons really carries that name. */
  protected readonly forName = computed(() => ((this.order()?.items ?? []).some((i) => names(ribbonOf(i.customText), this.people.name())) ? this.people.name() : ''));
  protected readonly copied = signal(false);
  protected copy(n: string): void {
    navigator.clipboard?.writeText(n).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    }).catch(() => {});
  }
  constructor() {
    afterNextRender(() => {
      const el = this.box()?.nativeElement;
      if (!el || !canMove()) return;
      setTimeout(() => {
        const r = el.getBoundingClientRect();
        burst('petal', r.left + r.width / 2, r.top + r.height * 0.45, { n: 26, speed: 330, spread: 2.6, size: 7, life: 2.4, gravity: 190 });
      }, 1750);
    });
  }
  private readonly last = inject(LastOrderService);
  protected readonly auth = inject(AuthService);
  protected readonly translation = inject(TranslationService);
  protected readonly placed = this.last.placed;
  protected readonly order = computed(() => this.placed()?.order ?? null);
  // Purchase event for Google Analytics / Meta ads (only sent when the owner has them set up).
  private readonly purchaseSent = (() => {
    const o = this.placed()?.order;
    if (o) inject(MarketingTagsService).purchase(o.total, o.orderNumber, o.items.map((i) => ({ id: i.productId, name: i.productNameSnapshot, price: i.unitPrice, quantity: i.quantity })));
    return true;
  })();
  protected readonly t = texts({
    mk: {
      subN: 'Подарокот за {name} е нарачан. Ви благодариме!', sub: 'Нарачката е примена. Ви благодариме!', number: 'Број на нарачка:', numberWhy: 'Со него и со вашиот телефон ја следите нарачката.', copy: 'копирај', copied: 'Копирано:', callOn: 'Кратко, на {p}, за да ја потврдиме нарачката.', noOrder: 'Нарачката е примена. Можете да ја следите со бројот на нарачката и телефонот.', next: 'Што следува',
      pay: 'Плаќате на курирот, во готово', payPick: 'Плаќате при преземање, во готово', card: 'На картичката', track: 'Следете ја нарачката', coins: 'Заработени {n} монети', coinsS: 'Ваши се штом подарокот ќе стигне. За оцена потоа добивате уште {n}.', account: 'Собирајте монети со профил', accountS: 'Секоја следна нарачка ви враќа дел за нов подарок.', shop: 'Назад кон продавницата',
    },
    en: {
      subN: 'The gift for {name} is ordered. Thank you!', sub: 'We have your order. Thank you!', number: 'Order number:', numberWhy: 'You follow the order with it and your phone number.', copy: 'copy', copied: 'Copied:', callOn: 'A short call to {p}, to confirm the order.', noOrder: 'We have your order. You can follow it with the order number and your phone.', next: 'What happens next',
      pay: 'You pay the courier, in cash', payPick: 'You pay at pickup, in cash', card: 'On the card', track: 'Follow the order', coins: '{n} coins earned', coinsS: "They're yours once the gift arrives. A review afterwards brings {n} more.", account: 'Collect coins with an account', accountS: 'Every next order gives something back for a new gift.', shop: 'Back to the shop',
    },
    sq: {
      subN: 'Dhurata për {name+} u porosit. Faleminderit!', sub: 'Porosia u pranua. Faleminderit!', number: 'Numri i porosisë:', numberWhy: 'Me të dhe me telefonin tuaj e ndiqni porosinë.', copy: 'kopjo', copied: 'U kopjua:', callOn: 'Një telefonatë e shkurtër për konfirmim, në {p}.', noOrder: 'Porosia u pranua. Mund ta ndiqni me numrin e porosisë dhe telefonin.', next: 'Çfarë vijon',
      pay: 'I paguani korrierit me para në dorë', payPick: 'Paguani kur ta merrni, me para në dorë', card: 'Në kartelë', track: 'Ndiqni porosinë', coins: '{n} monedha për ju', coinsS: 'Janë tuajat sapo të arrijë dhurata. Për një vlerësim merrni edhe {n}.', account: 'Mblidhni monedha me llogari', accountS: 'Çdo porosi tjetër ju kthen diçka për një dhuratë të re.', shop: 'Kthehu në dyqan',
    },
  });
  protected readonly dateText = computed(() => {
    const d = this.order()?.preferredDate;
    if (!d) return '';
    const l = this.translation.currentLocale();
    return formatDay(d, l, { weekday: 'long', month: 'long' });
  });

  protected link(...p: string[]): string[] {
    return ['/', this.translation.currentLocale(), ...p];
  }
  protected den(n: number): string {
    return `${formatDen(n)} ${this.translation.translate('ui.cur')}`;
  }
  protected trackQuery(): Record<string, string> {
    const o = this.order();
    return o ? { number: o.orderNumber } : {};
  }
}

/** The ribbon's or balloon's own line of the order note (see buildPersonalNote). */
const ribbonOf = (note: string | null): string => (note ?? '').split('\n').find((l) => l.startsWith('Натпис')) ?? '';
