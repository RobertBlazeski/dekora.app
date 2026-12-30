import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { resolveProductName } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { ReviewsApi } from '../../core/api/reviews.api';
import { AuthService } from '../../core/auth/auth.service';
import { PicksService } from '../../core/picks.service';
import { ShopSettingsStore } from '../../core/shop-settings.store';
import { fill, texts } from '../../core/texts';
import { TranslationService } from '../../i18n/translation.service';
import { PickedPhoto, ReviewPhotoPicker } from '../../components/review-photos/review-photos';
import { OwnPicture } from '../../ui/own-picture';
import { EmText } from '@dekora/ui';

interface Item { productId: string; slug: string | null; name: string; nameEn: string | null; nameSq: string | null; imageUrl: string | null; design: string | null; detail: string | null }
interface ForReview { orderNumber: string; firstName: string; delivered: boolean; items: Item[] }
interface Line { it: Item; rating: number; text: string; photos: PickedPhoto[]; state: 'open' | 'sending' | 'sent' | 'error' }

/**
 * The link sent after delivery: every gift of the order on one page, each with stars, a few words
 * and photos under it, so nobody has to look for the products to review them.
 */
@Component({
  selector: 'fr-review',
  imports: [RouterLink, ReviewPhotoPicker, OwnPicture, EmText],
  templateUrl: './review.html',
  styleUrl: './review.scss',
})
export class Review {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ReviewsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly tr = inject(TranslationService);
  protected readonly auth = inject(AuthService);
  protected readonly picks = inject(PicksService);
  protected readonly shop = inject(ShopSettingsStore);
  protected readonly locale = this.tr.currentLocale;
  protected readonly order = signal<ForReview | null>(null);
  protected readonly lines = signal<Line[]>([]);
  protected readonly failed = signal(false);
  protected readonly who = signal('');
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly allSent = computed(() => this.lines().length > 0 && this.lines().every((l) => l.state === 'sent'));
  protected readonly t = texts({
    mk: {
      title: 'Како ви се *допадна?*', many: 'Како ви се *допаднаа?*', lead: 'Нарачка {n}. Неколку зборови под секој подарок им помагаат на другите да изберат.', name: 'Вашето име под мислењето',
      rate: 'Оценка за {p}', star: '{n} од 5', ph: 'Што ви се допадна? Како реагираше?', send: 'Испратете', sending: 'Се праќа…', sent: 'Благодариме! Мислењето е испратено.', error: 'Не успеа. Пробајте повторно.',
      pick: 'Изберете ѕвезди', coins: '+{n} Dekora монети за мислење', done: 'Благодариме за сите мислења!', shop: 'Кон продавницата', gone: 'Линкот не е точен или нарачката повеќе не постои.', open: 'Отворете го производот',
    },
    en: {
      title: 'How did you *like it?*', many: 'How did you *like them?*', lead: 'Order {n}. A few words under each gift help others choose.', name: 'Your name under the review',
      rate: 'Rating for {p}', star: '{n} of 5', ph: 'What did you like? How did they react?', send: 'Send', sending: 'Sending…', sent: 'Thank you! Your review is sent.', error: "That didn't work. Try again.",
      pick: 'Pick the stars', coins: '+{n} Dekora coins for a review', done: 'Thank you for every review!', shop: 'To the shop', gone: "This link isn't right or the order no longer exists.", open: 'Open the product',
    },
    sq: {
      title: 'Si ju *pëlqeu?*', many: 'Si ju *pëlqyen?*', lead: 'Porosia {n}. Disa fjalë nën çdo dhuratë u ndihmojnë të tjerëve të zgjedhin.', name: 'Emri juaj nën mendim',
      rate: 'Vlerësimi për {p}', star: '{n} nga 5', ph: 'Çfarë ju pëlqeu? Si reagoi?', send: 'Dërgoni', sending: 'Po dërgohet…', sent: 'Faleminderit! Mendimi u dërgua.', error: 'Nuk u arrit. Provoni përsëri.',
      pick: 'Zgjidhni yjet', coins: '+{n} monedha Dekora për mendim', done: 'Faleminderit për të gjitha mendimet!', shop: 'Te dyqani', gone: 'Lidhja nuk është e saktë ose porosia nuk ekziston më.', open: 'Hapeni produktin',
    },
  });
  protected readonly fill = fill;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const number = this.route.snapshot.paramMap.get('number') ?? '', k = this.route.snapshot.queryParamMap.get('k') ?? '';
    const star = Number(this.route.snapshot.queryParamMap.get('stars')) || 0;
    this.http.get<ForReview>(`${environment.apiUrl}/orders/review/${encodeURIComponent(number)}`, { params: { k } }).subscribe({
      next: (o) => {
        this.order.set(o);
        this.who.set(o.firstName);
        this.lines.set(o.items.map((it) => ({ it, rating: star >= 1 && star <= 5 ? star : 0, text: '', photos: [], state: 'open' })));
      },
      error: () => this.failed.set(true),
    });
  }

  protected name(it: Item): string {
    return it.design ? it.name : resolveProductName(this.locale(), it as never);
  }
  protected patch(i: number, p: Partial<Line>): void {
    this.lines.update((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  }
  protected send(i: number): void {
    const l = this.lines()[i];
    if (!l || !l.rating || l.state === 'sending') return;
    this.patch(i, { state: 'sending' });
    const req = { productId: l.it.productId, rating: l.rating, text: l.text.trim(), reviewerName: this.who().trim() || null };
    const call = l.photos.length ? this.api.createWithPhotos(req as never, l.photos.map((p) => p.blob)) : this.api.create(req as never);
    call.subscribe({ next: () => this.patch(i, { state: 'sent' }), error: () => this.patch(i, { state: 'error' }) });
  }
}
