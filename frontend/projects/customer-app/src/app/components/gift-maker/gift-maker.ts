import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, afterRenderEffect, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { kindOf } from '@dekora/shared';
import { EmText } from '@dekora/ui';
import { BuilderService, PARTS, Part } from '../../core/builder.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { PicksService } from '../../core/picks.service';
import { fill, texts } from '../../core/texts';
import { NavService } from '../../shell/nav.service';
import { Icon } from '../../ui/icon';
import { SizeRow } from '../../ui/size-row';

/**
 * The gift maker: this + this + this = the total, all on one screen of a phone. Above, the gift as it
 * stands (whole photos, nothing over them); below, a row of photos to scroll and tap for the part that's
 * marked. What's offered always goes together in colour. On the front page with its own button;
 * `page="build"`: the page around it has the button and the words.
 */
@Component({
  selector: 'fr-gift-maker',
  imports: [Icon, RouterLink, EmText, SizeRow],
  host: { '[class.big]': "page() === 'build'" },
  template: `
    @if (b.main()) {
      <section class="gm">
        @if (page() === 'home') {<h2><dk-em [text]="t().h" /></h2>}
        <div class="lf">
        @if (b.wish(); as w) {<p class="bg"><span>{{ budget() }}@if (above(); as a) {<small>{{ a }}</small>}</span><button type="button" (click)="b.wish.set(null)" [attr.aria-label]="t().free + ': ' + budget()">{{ t().free }}</button></p>}
        <div class="now" role="tablist" [attr.aria-label]="t().parts">
          @for (part of parts; track part; let i = $index) {
            @let p = b.get(part);
            @if (i) {<span class="pl" aria-hidden="true">+</span>}
            <button type="button" role="tab" [class]="'sl sl--' + part" [class.on]="tab() === part" [attr.aria-selected]="tab() === part" [attr.aria-label]="t()[part] + ': ' + (p ? picks.name(p) + (now(part) ? ', ' + now(part) : '') + ', ' + picks.den(b.price(p)) : t().no)" (click)="open(part)">
              <span class="ph" [class.ph--none]="!p">@if (p) {@for (one of [p]; track one.id) {<img [src]="picks.img(one.primaryImageUrl, 640)" alt="" />}} @else {<fr-i n="plus" [s]="24" />}</span>
              <span class="nm">{{ label(part) }}</span>
              @if (now(part); as z) {<small>{{ z }}</small>}
              <b>{{ p ? picks.den(b.price(p)) : '' }}</b>
            </button>
          }
        </div>

        @if (page() === 'home') {
          <div class="ft">
            <p><small>{{ t().total }}</small><strong>{{ picks.den(b.total()) }}</strong></p>
            <button type="button" class="b" [disabled]="!!quick.busy()" (click)="add($event)">{{ t().add }}</button>
          </div>
        }
        </div>
        <div class="rt">
        <div class="hd">
          <p>{{ b.get(tab()) ? picks.name(b.get(tab())!) : t().pick[tab()] }}</p>
          <button type="button" class="dice" (click)="shuffle()"><fr-i n="swap" [s]="18" />{{ t().dice }}</button>
          <span class="arr"><button type="button" [attr.aria-label]="t().prev" (click)="slide(-1)"><fr-i n="back" [s]="20" /></button><button type="button" [attr.aria-label]="t().next" (click)="slide(1)"><fr-i n="next" [s]="20" /></button></span>
        </div>
        @if (b.choices(tab()); as z) {@if (z.length) {<fr-size-row class="sz" [options]="z" (picked)="b.resize(tab(), $any($event))" />}}
        <div class="row" #row role="listbox" [attr.aria-label]="t().pick[tab()]">
          @if (tab() !== 'main') {<button type="button" role="option" class="o" [class.on]="!b.get(tab())" [attr.aria-selected]="!b.get(tab())" (click)="b.set(tab(), null)"><span class="ph ph--none">{{ t().no }}</span></button>}
          @for (p of list(); track p.id) {
            @let on = b.get(tab())?.id === p.id;
            <button type="button" role="option" class="o" [class.on]="on" [attr.aria-selected]="on" [attr.aria-label]="picks.name(p) + ', ' + picks.den(b.price(p))" (click)="b.set(tab(), p.id)">
              <span class="ph"><img [src]="picks.img(p.primaryImageUrl, 320)" alt="" loading="lazy" />@if (on) {<i><fr-i n="check" [s]="15" [w]="3" /></i>}</span>
              @if (page() === 'build') {<span class="nm">{{ picks.name(p) }}</span>}<b>{{ picks.den(b.price(p)) }}</b>
            </button>
          }
        </div>

        </div>
        @if (page() === 'home') {
          <a class="wd" [routerLink]="nav.link('build')">{{ t().words }}<fr-i n="next" [s]="17" /></a>
        }
      </section>
    }
  `,
  styleUrl: './gift-maker.scss',
})
export class GiftMaker {
  readonly page = input<'home' | 'build'>('home');
  protected readonly b = inject(BuilderService);
  protected readonly picks = inject(PicksService);
  protected readonly nav = inject(NavService);
  protected readonly quick = inject(QuickAddService);
  private readonly marketing = inject(MarketingTagsService);
  private readonly doc = inject(DOCUMENT);
  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  protected readonly parts: readonly Part[] = PARTS;
  protected readonly tab = signal<Part>('main');
  protected readonly list = computed(() => this.b.options(this.tab()));
  protected readonly t = texts({
    mk: {
      h: 'Составете *подарок*', flowers: 'Букет', box: 'Кутија', parts: 'Делови на подарокот', main: 'Цвеќе или кутија', pal: 'Мече', little: 'Додаток', no: 'Без',
      pick: { main: 'Изберете цвеќе или кутија', pal: 'Изберете мече', little: 'Додајте нешто мало' }, dice: 'Друг предлог', prev: 'Претходни', next: 'Следни',
      total: 'Вкупно', add: 'Додај во кошничка', words: 'Додајте натпис и картичка', title: 'Мојот подарок', to: 'Идеи до {m}', from: 'Идеи од {m}', above: 'Овој е {m} повеќе', free: 'Без лимит',
    },
    en: {
      h: 'Put a *gift* together', flowers: 'Bouquet', box: 'Box', parts: 'Parts of the gift', main: 'Flowers or a box', pal: 'Teddy', little: 'Extra', no: 'None',
      pick: { main: 'Choose flowers or a box', pal: 'Choose a teddy', little: 'Add something small' }, dice: 'Another idea', prev: 'Previous', next: 'Next',
      total: 'Total', add: 'Add to bag', words: 'Add lettering and a card', title: 'My gift', to: 'Ideas up to {m}', from: 'Ideas from {m}', above: 'This one is {m} over', free: 'No limit',
    },
    sq: {
      h: 'Krijoni një *dhuratë*', flowers: 'Buqetë', box: 'Kuti', parts: 'Pjesët e dhuratës', main: 'Lule ose kuti', pal: 'Arush', little: 'Shtesë', no: 'Asnjë',
      pick: { main: 'Zgjidhni lule ose kuti', pal: 'Zgjidhni një arush', little: 'Shtoni diçka të vogël' }, dice: 'Ide tjetër', prev: 'E mëparshmja', next: 'Tjetra',
      total: 'Gjithsej', add: 'Shto në shportë', words: 'Shtoni mbishkrim dhe kartelë', title: 'Dhurata ime', to: 'Ide deri në {m}', from: 'Ide nga {m}', above: 'Kjo është {m} më shumë', free: 'Pa kufi',
    },
  });

  constructor() {
    // The chosen one is in sight whenever another part is opened.
    afterRenderEffect(() => {
      this.tab();
      this.rolled();
      const r = this.row()?.nativeElement, on = r?.querySelector<HTMLElement>('.on');
      if (r) r.scrollLeft = on ? on.offsetLeft - r.offsetLeft - (r.clientWidth - on.offsetWidth) / 2 : 0;
    });
  }
  private readonly rolled = signal(0);
  /** The size it stands in, when there is a choice. */
  protected now(part: Part): string {
    return this.b.choices(part).find((c) => c.on)?.label ?? '';
  }
  protected readonly budget = computed(() => {
    const w = this.b.wish(), t = this.t();
    return !w ? '' : w.max && w.min ? fill(t.from, { m: this.picks.den(w.min) }) + ' ' + fill(t.to, { m: this.picks.den(w.max) }).toLowerCase() : w.max ? fill(t.to, { m: this.picks.den(w.max) }) : fill(t.from, { m: this.picks.den(w.min ?? 0) });
  });
  /** Said plainly whenever the gift costs more than was asked for. */
  protected readonly above = computed(() => {
    const m = this.b.wish()?.max;
    return m && this.b.total() > m ? fill(this.t().above, { m: this.picks.den(this.b.total() - m) }) : '';
  });
  protected label(part: Part): string {
    const p = this.b.get(part), t = this.t();
    return part === 'main' ? (p && kindOf(p) === 'box' ? t.box : t.flowers) : t[part];
  }
  protected open(part: Part): void {
    this.tab.set(part);
  }
  protected shuffle(): void {
    this.b.shuffle();
    this.rolled.update((n) => n + 1);
  }
  protected slide(by: number): void {
    const r = this.row()?.nativeElement;
    r?.scrollBy({ left: by * r.clientWidth * 0.8, behavior: this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  protected add(e: Event): void {
    this.marketing.track('build_added', { value: this.b.total(), items: this.b.items().length, page: 'home' });
    this.quick.addAll(this.b.items().map((p) => p.id), this.t().title, (e.currentTarget as HTMLElement).closest('.gm')?.querySelector('.sl--main .ph') as HTMLElement, 'build', undefined, this.b.itemSizes());
  }
}
