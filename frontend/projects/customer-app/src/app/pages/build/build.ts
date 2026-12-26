import { Component, ElementRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { EmText, RibbonPreview } from '@dekora/ui';
import { GiftMaker } from '../../components/gift-maker/gift-maker';
import { BuilderService } from '../../core/builder.service';
import { QuickAddService } from '../../core/cart/quick-add.service';
import { MarketingTagsService } from '../../core/marketing-tags.service';
import { PeopleService } from '../../core/people.service';
import { PicksService } from '../../core/picks.service';
import { SeoService } from '../../core/seo.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { fill, texts } from '../../core/texts';
import { cardIdeas, ribbonIdeas } from '../../core/words';
import { TranslationService } from '../../i18n/translation.service';

/** "Составете подарок": tap a part, tap a photo. What's offered next always matches in colour. */
@Component({
  selector: 'app-build',
  imports: [GiftMaker, EmText, RibbonPreview],
  templateUrl: './build.html',
  styleUrl: './build.scss',
})
export class Build {
  protected readonly b = inject(BuilderService);
  protected readonly picks = inject(PicksService);
  protected readonly people = inject(PeopleService);
  protected readonly quick = inject(QuickAddService);
  protected readonly shop = inject(ShopSettingsStore);
  private readonly marketing = inject(MarketingTagsService);
  private readonly loc = inject(TranslationService).currentLocale;
  protected readonly fill = fill;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly words = linkedSignal(() => this.people.name());
  protected readonly card = signal('');
  /** Longer words get smaller letters on the ribbon, the same as on the product page. */
  protected readonly ribbonSize = computed(() => {
    const n = this.words().trim().length;
    return n > 26 ? 12 : n > 21 ? 14 : n > 16 ? 16 : null;
  });
  protected readonly ribbon = computed(() => !!this.b.main() && this.picks.hasRibbon(this.b.main()!));
  protected readonly ideas = computed(() => ribbonIdeas(this.loc(), this.people.name(), this.people.rel(), this.shop.personal().ribbonMaxLetters).slice(0, 5));
  protected readonly lines = computed(() => cardIdeas(this.loc(), this.people.rel()).slice(0, 3));
  protected readonly total = computed(() => {
    const free = this.shop.personalFree();
    return this.b.total() + (free ? 0 : (this.ribbon() && this.words().trim() ? this.shop.personal().price : 0) + (this.card().trim() ? this.shop.cardPrice() : 0));
  });
  protected readonly t = texts({
    mk: {
      h: 'Составете *подарок*', hn: 'Подарок за *{name}*', s: 'Допрете дел од подарокот и изберете подолу.',
      pers: 'Ваши *зборови*', rib: 'Натпис на лентата', write: 'На пр. Ана', norib: 'Овој подарок е без лента со натпис. Можете да напишете картичка.', card: 'Картичката ја пишуваме рачно', ph: 'Напишете неколку зборови', free: 'Натписот и картичката се бесплатни до {date}.',
      total: 'Вкупно', add: 'Додај во кошничка', title: 'Мојот подарок', wait: 'Ги вчитуваме подароците…', seo: 'Составете подарок',
    },
    en: {
      h: 'Put a *gift* together', hn: 'A gift for *{name}*', s: 'Tap a part of the gift and choose below.',
      pers: 'Your *words*', rib: 'Words on the ribbon', write: 'E.g. Ana', norib: 'This gift has no lettered ribbon. You can write a card.', card: 'We write the card by hand', ph: 'Write a few words', free: 'The lettering and the card are free until {date}.',
      total: 'Total', add: 'Add to bag', title: 'My gift', wait: 'Loading the gifts…', seo: 'Put a gift together',
    },
    sq: {
      h: 'Krijoni një *dhuratë*', hn: 'Dhuratë për *{name+}*', s: 'Prekni një pjesë të dhuratës dhe zgjidhni më poshtë.',
      pers: 'Fjalët *tuaja*', rib: 'Mbishkrimi në fjongo', write: 'P.sh. Ana', norib: 'Kjo dhuratë është pa fjongo me mbishkrim. Mund të shkruani një kartelë.', card: 'Kartelën e shkruajmë me dorë', ph: 'Shkruani disa fjalë', free: 'Mbishkrimi dhe kartela janë falas deri më {date}.',
      total: 'Gjithsej', add: 'Shto në shportë', title: 'Dhurata ime', wait: 'Po ngarkojmë dhuratat…', seo: 'Krijoni një dhuratë',
    },
  });

  constructor() {
    inject(SeoService).set({ title: this.t().seo, description: this.t().s, path: 'build', share: 'build' });
  }
  protected signed(): void {
    const w = this.words().trim();
    if (!this.people.name() && /^\p{L}{2,14}$/u.test(w)) this.people.nameIt(w);
  }
  protected add(): void {
    this.signed();
    this.marketing.track('build_added', { value: this.total(), items: this.b.items().length, page: 'build' });
    this.quick.addAll(this.b.items().map((p) => p.id), this.t().title, this.host.nativeElement.querySelector<HTMLElement>('.sl--main .ph'), 'build', { lettering: this.ribbon() ? this.words().trim() : '', card: this.card().trim() }, this.b.itemSizes());
  }
}
