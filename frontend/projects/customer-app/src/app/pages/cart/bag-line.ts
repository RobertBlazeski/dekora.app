import { Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductDetail, colourName, resolveProductName, sizeName } from '@dekora/shared';
import { ProductsApi } from '../../core/api/products.api';
import { CartItem } from '../../core/cart/cart.model';
import { CartService } from '../../core/cart/cart.service';
import { CatalogueStore } from '../../core/catalogue.store';
import { OwnBouquetService } from '../../core/own-bouquet.service';
import { buildPersonalNote, inferLetteringType } from '../../core/personalisation';
import { PicksService } from '../../core/picks.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { fill, texts } from '../../core/texts';
import { cardIdeas } from '../../core/words';
import { PeopleService } from '../../core/people.service';
import { TranslationService } from '../../i18n/translation.service';
import { NavService } from '../../shell/nav.service';
import { carry } from '../../ui/photo-tap';
import { Ribbon } from '../../ui/ribbon';
import { QtyStepper } from '@dekora/ui';

/** One gift in the bag. What is written on its ribbon and its card stands under it, and is changed right there. */
@Component({
  selector: 'fr-bag-line',
  imports: [RouterLink, Ribbon, QtyStepper],
  template: `
    @let i = item();
    <article class="l" [class.l--go]="leaving()" [class.l--out]="out()">
      @if (i.design) {
        <button type="button" class="ph" (click)="own.edit(i)" [attr.aria-label]="t().own + ': ' + name()"><img [src]="i.imageUrl" alt="" /></button>
      } @else {
        <a class="ph" [routerLink]="nav.link('product', i.productId)" (click)="carry($event)" [attr.aria-label]="name()"><img [src]="picks.img(i.imageUrl, 320)" alt="" /></a>
      }
      <div class="tx">
        @if (i.design) {<button type="button" class="n" (click)="own.edit(i)">{{ name() }}</button>} @else {<a class="n" [routerLink]="nav.link('product', i.productId)">{{ name() }}</a>}
        @if (out()) {<p class="so">{{ t().sold }}</p>}
        @if (i.design && i.designLines?.length) {
          <ul class="dl" [id]="'dl-' + i.id">
            @for (d of i.designLines; track $index) {
              @if ($index < 2 || allLines()) {<li>{{ d }}</li>}
            }
          </ul>
          @if (i.designLines!.length > 2) {
            <button type="button" class="dl-more" [attr.aria-expanded]="allLines()" [attr.aria-controls]="'dl-' + i.id" (click)="allLines.set(!allLines())">{{ allLines() ? t().fewer : t().all + ' (' + (i.designLines!.length - 2) + ')' }}</button>
          }
        } @else if (options()) {<p class="o">{{ options() }}</p>}
        <div class="row">
          <dk-qty-stepper [value]="i.quantity" [min]="0" [decLabel]="t().less" [incLabel]="t().more" [label]="t().qty + ': ' + name()" (valueChange)="qty.emit($event)" />
          <span class="price">{{ picks.den(i.unitPrice * i.quantity) }}</span>
        </div>
        <div class="acts">@if (i.design) {<button type="button" class="ch" (click)="own.edit(i)">{{ t().own }}</button>} @else {<a [routerLink]="nav.link('product', i.productId)">{{ t().edit }}</a>}<button type="button" (click)="qty.emit(0)">{{ t().remove }}</button></div>
      </div>
      @if (takesRibbon()) {
        @if (writing()) {
          <div class="wf">
            <span class="wl">{{ onBalloon() ? t().balloon : t().ribbon }}</span>
            <fr-ribbon [text]="i.lettering ?? ''" [placeholder]="t().ph" [editable]="true" [max]="max()" [label]="onBalloon() ? t().balloon : t().ribbon" (typed)="write($event)" (done)="writing.set(false)" />
            <div class="wd"><small>{{ left() }}@if (!shop.personalFree()) { +{{ picks.den(shop.personal().price) }}}</small><button type="button" class="b b--sm" (click)="writing.set(false)">{{ t().done }}</button></div>
          </div>
        } @else {
          <button type="button" class="w" (click)="openRibbon()"><span class="wl">{{ onBalloon() ? t().balloon : t().ribbon }}</span><span class="wv" [class.wv--no]="!i.lettering">{{ i.lettering || t().none }}</span><span class="wa">{{ i.lettering ? t().change : t().put }}</span></button>
        }
      }
      @if (takesCard()) {
        @if (cardOpen()) {
          <div class="wf">
            <label class="wl" [for]="'cd-' + i.id">{{ t().card }}@if (!shop.personalFree()) { +{{ picks.den(shop.cardPrice()) }}}</label>
            <textarea #card class="fld" [id]="'cd-' + i.id" rows="3" maxlength="300" [value]="i.cardMessage ?? ''" [placeholder]="t().cardPh" (input)="message($any($event.target).value)"></textarea>
            @if (!i.cardMessage) {<div class="ideas" role="group" [attr.aria-label]="t().ideas">@for (c of ideas(); track c) {<button type="button" (click)="message(c)">{{ c }}</button>}</div>}
            <div class="wd"><small>{{ t().cardHow }}</small><button type="button" class="b b--sm" (click)="cardOpen.set(false)">{{ t().done }}</button></div>
          </div>
        } @else {
          <button type="button" class="w" (click)="openCard()"><span class="wl">{{ t().card }}</span><span class="wv" [class.wv--no]="!i.cardMessage">{{ i.cardMessage || t().noneCard }}</span><span class="wa">{{ i.cardMessage ? t().change : t().put }}</span></button>
        }
      }
    </article>
  `,
  styleUrl: './bag-line.scss',
})
export class BagLine {
  readonly item = input.required<CartItem>();
  readonly leaving = input(false);
  readonly out = input(false);
  readonly qty = output<number>();
  protected readonly nav = inject(NavService);
  protected readonly picks = inject(PicksService);
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly carry = carry;
  protected readonly own = inject(OwnBouquetService);
  private readonly cart = inject(CartService);
  private readonly catalogue = inject(CatalogueStore);
  private readonly api = inject(ProductsApi);
  private readonly tr = inject(TranslationService);
  private readonly people = inject(PeopleService);
  private readonly ribbon = viewChild(Ribbon);
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('card');

  protected readonly writing = signal(false);
  protected readonly cardOpen = signal(false);
  private readonly detail = signal<ProductDetail | null>(null);
  private readonly product = computed(() => this.catalogue.byId().get(this.item().productId) ?? null);
  /** In the visitor's language, whatever it was when it went into the bag. */
  protected readonly name = computed(() => {
    if (this.item().design) return this.item().productName;
    const p = this.product();
    return p ? resolveProductName(this.tr.currentLocale(), p) : this.item().productName;
  });
  private readonly bear = computed(() => {
    const c = this.detail()?.categories ?? [];
    return c.includes('Мечиња') && !c.includes('Букети') && !c.includes('Кутии');
  });
  private readonly type = computed(() => {
    const d = this.detail(), own = this.item().letteringType;
    return own && own !== 'none' ? own : d ? (d.letteringType ?? inferLetteringType(d, this.catalogue.categories())) : 'none';
  });
  protected readonly onBalloon = computed(() => this.type() === 'balloon');
  protected readonly takesRibbon = computed(() => !this.out() && !this.item().design && (!!this.item().lettering || (this.type() !== 'none' && !this.bear())));
  protected readonly takesCard = computed(() => !this.out() && !this.item().design && (!!this.item().cardMessage || (!!this.detail() && this.detail()!.cardEnabled !== false && !this.bear())));
  protected readonly ideas = computed(() => cardIdeas(this.tr.currentLocale(), this.people.current()?.rel ?? null));
  protected readonly max = computed(() => (this.onBalloon() ? this.shop.personal().balloonMaxLetters : this.shop.personal().ribbonMaxLetters));
  protected readonly left = computed(() => fill(this.t().left, { n: Math.max(0, this.max() - (this.item().lettering ?? '').length) }));

  /** A bouquet from the builder: each detail on its own line, the first two open. */
  protected readonly allLines = signal(false);
  /** "Голема · Лента: бордо · чоколада" */
  protected readonly options = computed(() => {
    if (this.item().design) return (this.item().designLines ?? []).join(' · ');
    const i = this.item(), l = this.tr.currentLocale(), own = new Set(i.extraCustomTexts.map((x) => x.split(':')[0].trim()));
    return [
      i.selectedSize ? sizeName(l, i.selectedSize) : null,
      ...i.selectedColors.map((c) => `${colourName(l, { name: c.groupName })}: ${colourName(l, { name: c.colorName })}`),
      ...i.selectedExtras.filter((x) => !own.has(x)),
      ...i.extraCustomTexts,
    ].filter(Boolean).join(' · ');
  });
  protected readonly t = texts({
    mk: {
      all: 'Повеќе', fewer: 'Помалку', own: 'Сменете', edit: 'Отвори', remove: 'Отстрани', less: 'Помалку', more: 'Повеќе', qty: 'Количина', sold: 'Распродадено. Моментално не може да се нарача.', done: 'Готово', change: 'Измени', put: 'Додај', none: 'без натпис', noneCard: 'без порака', ph: 'Напишете име',
      ribbon: 'На лентата', balloon: 'На балонот', left: 'Уште {n} букви.', card: 'На картичката', cardPh: 'Напишете нешто што само вие би го кажале…', cardHow: 'Ја пишуваме рачно.', ideas: 'Предлози за порака',
    },
    en: {
      all: 'More', fewer: 'Less', own: 'Change it', edit: 'Open the gift', remove: 'Remove', less: 'Fewer', more: 'More', qty: 'Quantity', sold: "Sold out. It can't be ordered right now.", done: 'Done', change: 'Change', put: 'Add', none: 'nothing written', noneCard: 'no message', ph: 'Write a name',
      ribbon: 'On the ribbon', balloon: 'On the balloon', left: '{n} letters left.', card: 'On the card', cardPh: 'Write something only you would say…', cardHow: 'We write it by hand.', ideas: 'Ideas for a message',
    },
    sq: {
      all: 'Më shumë', fewer: 'Më pak', own: 'Ndryshojeni', edit: 'Hape dhuratën', remove: 'Hiqe', less: 'Më pak', more: 'Më shumë', qty: 'Sasia', sold: 'E shitur. Tani nuk mund të porositet.', done: 'Gati', change: 'Ndrysho', put: 'Shto', none: 'pa mbishkrim', noneCard: 'pa mesazh', ph: 'Shkruani emrin',
      ribbon: 'Në fjongo', balloon: 'Në balonë', left: 'Edhe {n} shkronja.', card: 'Në kartelë', cardPh: 'Shkruani diçka që vetëm ju do ta thoshit…', cardHow: 'E shkruajmë me dorë.', ideas: 'Ide për mesazh',
    },
  });

  constructor() {
    this.catalogue.load();
    let had = '';
    effect(() => {
      const id = this.item().productId;
      if (id === had) return;
      had = id;
      untracked(() => {
        this.detail.set(null);
        if (this.item().design) return; // made in the builder: nothing to look up
        this.api.getById(id).subscribe({ next: (d) => this.detail.set(d), error: () => {} });
      });
    });
  }
  protected write(v: string): void {
    this.words(v.slice(0, this.max()), this.item().cardMessage ?? '');
  }
  protected message(v: string): void {
    this.words(this.item().lettering ?? '', v);
  }
  /** The words, the note the shop reads and (after the free period) the price move together. */
  private words(lettering: string, card: string): void {
    const i = this.item(), type = this.type() === 'none' ? 'ribbon' : this.type();
    const cost = (l: string, c: string) => (this.shop.personalFree() ? 0 : (l.trim() ? this.shop.personal().price : 0) + (c.trim() ? this.shop.cardPrice() : 0));
    this.cart.updateItem(i.id, {
      lettering: lettering || null, letteringType: lettering ? type : (i.letteringType ?? null), cardMessage: card || null,
      customText: buildPersonalNote(type, lettering.trim(), card.trim(), i.personalNote ?? ''),
      unitPrice: i.unitPrice - cost(i.lettering ?? '', i.cardMessage ?? '') + cost(lettering, card),
    });
  }
  protected openRibbon(): void {
    this.writing.set(true);
    setTimeout(() => this.ribbon()?.focus());
  }
  protected openCard(): void {
    this.cardOpen.set(true);
    setTimeout(() => this.area()?.nativeElement.focus());
  }
}
