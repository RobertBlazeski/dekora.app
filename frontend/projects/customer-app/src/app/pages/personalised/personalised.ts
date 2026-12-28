import { Component, computed, effect, inject, signal } from '@angular/core';
import { ProductListItem } from '@dekora/shared';
import { Card } from '../../components/card/card';
import { ProductsApi } from '../../core/api/products.api';
import { SeoService } from '../../core/seo.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { texts } from '../../core/texts';
import { TranslationService } from '../../i18n/translation.service';

const TEXTS = {
  mk: {
    seoTitle: 'Персонализирани подароци со име | Dekora Тетово',
    seoDesc: 'Букети и кутии од сатенски рози со име на лентата, балони со натпис и картичка со ваша порака. Рачно изработено во Тетово, достава низ цела Македонија.',
    eyebrow: 'Со име и порака',
    title: 'Персонализирани подароци',
    lead: 'Секој подарок може да носи нешто само за таа личност: име, кратка порака или датум.',
    ribbonT: 'Натпис на лентата',
    ribbonD: 'Винил букви на сатенската лента кај букетите и кутиите, до {n} знаци. Го пишуваме точно како што ќе го внесете.',
    balloonT: 'Натпис на балон',
    balloonD: 'Текст на балонот кај подароците со балон, до {n} знаци. Натписот оди или на лентата или на балонот, никогаш на двете.',
    cardT: 'Картичка',
    cardD: 'Рачно напишана картичка со ваша порака, кон секој подарок.',
    free: 'Натписот и картичката се бесплатни до {d}.',
    paid: 'Натпис {p} ден · картичка {c} ден.',
    how: 'Натписот и пораката ги внесувате на страницата на подарокот, пред да го додадете во кошничката.',
    list: 'Подароци што може да носат име',
  },
  en: {
    seoTitle: 'Personalised gifts with a name | Dekora Tetovo',
    seoDesc: 'Satin rose bouquets and boxes with a name on the ribbon, balloons with lettering and a card with your message. Handmade in Tetovo, delivered across North Macedonia.',
    eyebrow: 'With a name and a message',
    title: 'Personalised gifts',
    lead: 'Every gift can carry something just for that person: a name, a short message or a date.',
    ribbonT: 'Lettering on the ribbon',
    ribbonD: 'Vinyl letters on the satin ribbon of bouquets and boxes, up to {n} characters. We write it exactly as you type it.',
    balloonT: 'Lettering on a balloon',
    balloonD: 'Text on the balloon of gifts that come with one, up to {n} characters. The lettering goes on the ribbon or on the balloon, never both.',
    cardT: 'Card',
    cardD: 'A handwritten card with your message, with any gift.',
    free: 'Lettering and the card are free until {d}.',
    paid: 'Lettering {p} ден · card {c} ден.',
    how: "You type the lettering and the message on the gift's page, before you add it to the bag.",
    list: 'Gifts that can carry a name',
  },
  sq: {
    seoTitle: 'Dhurata të personalizuara me emër | Dekora Tetovë',
    seoDesc: 'Buqeta dhe kuti me trëndafila saten me emër në shirit, balona me mbishkrim dhe kartelë me mesazhin tuaj. Punuar me dorë në Tetovë, dërgesë në gjithë Maqedoninë.',
    eyebrow: 'Me emër dhe mesazh',
    title: 'Dhurata të personalizuara',
    lead: 'Çdo dhuratë mund të mbajë diçka vetëm për atë person: një emër, një mesazh të shkurtër ose një datë.',
    ribbonT: 'Mbishkrim në shirit',
    ribbonD: 'Shkronja vinili në shiritin saten të buqetave dhe kutive, deri në {n} shenja. E shkruajmë saktësisht siç e shkruani ju.',
    balloonT: 'Mbishkrim në balonë',
    balloonD: 'Tekst në balonë te dhuratat me balonë, deri në {n} shenja. Mbishkrimi shkon ose në shirit ose në balonë, kurrë në të dyja.',
    cardT: 'Kartelë',
    cardD: 'Kartelë e shkruar me dorë me mesazhin tuaj, me çdo dhuratë.',
    free: 'Mbishkrimi dhe kartela janë falas deri më {d}.',
    paid: 'Mbishkrim {p} ден · kartelë {c} ден.',
    how: 'Mbishkrimin dhe mesazhin i shkruani në faqen e dhuratës, para se ta shtoni në shportë.',
    list: 'Dhurata që mund të mbajnë emër',
  },
};

/** /personalizirani-podaroci: what can carry a name, and the gifts that can. */
@Component({
  selector: 'app-personalised',
  imports: [Card],
  templateUrl: './personalised.html',
  styleUrl: './personalised.scss',
})
export class Personalised {
  protected readonly t = texts(TEXTS);
  protected readonly shop = inject(ShopSettingsStore);
  private readonly all = signal<ProductListItem[]>([]);

  /** Only gifts that really take lettering (ribbon or balloon); those in stock first. */
  protected readonly gifts = computed(() =>
    this.all()
      .filter((p) => p.letteringType === 'ribbon' || p.letteringType === 'balloon')
      .sort((a, b) => Number(!!a.soldOut) - Number(!!b.soldOut)),
  );

  protected readonly priceLine = computed(() => {
    const t = this.t();
    if (this.shop.personalFree()) return t.free.replace('{d}', this.shop.freeUntilLong());
    return t.paid.replace('{p}', String(this.shop.personal().price)).replace('{c}', String(this.shop.cardPrice()));
  });

  protected fill(s: string, n: number): string {
    return s.replace('{n}', String(n));
  }

  constructor() {
    inject(ProductsApi).getAll().subscribe({ next: (p) => this.all.set(p), error: () => {} });
    const seo = inject(SeoService);
    const translation = inject(TranslationService);
    effect(() => {
      translation.currentLocale();
      const t = this.t();
      seo.set({ title: t.seoTitle, fullTitle: true, description: t.seoDesc, path: 'personalizirani-podaroci' });
    });
  }
}
