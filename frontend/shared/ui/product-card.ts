import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SaveHeart } from './save-heart';

/**
 * Product card (Home top picks, Shop grid, product "also ordering", Saved gifts).
 * Photo frame is always 4:5 (docs/12-product-photos.md), radius 20, blush placeholder, cover crop.
 * `grid` = Shop (name 17px, uppercase tag), `rail` = marquee card (168px wide, name 16px).
 */
@Component({
  selector: 'dk-product-card',
  imports: [RouterLink, SaveHeart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="card" [class.rail]="variant() === 'rail'" [routerLink]="link()" [queryParams]="queryParams()" [attr.aria-label]="name()">
      <div class="photo" [class.faded]="soldOut()">
        @if (imageUrl()) {
          <img class="sh-img" [src]="imageUrl()" [attr.srcset]="srcset() || null" [attr.sizes]="sizes()" [alt]="name()" [attr.loading]="eager() ? null : 'lazy'" [attr.fetchpriority]="eager() ? 'high' : null" decoding="async" [style.object-position]="focus() === null ? null : '50% ' + focus() + '%'" />
        }
        @if (tag()) {
          <span class="tag" [class.tag--sale]="tagTone() === 'sale'">{{ tag() }}</span>
        }
        @if (soldOutLabel() && soldOut()) {
          <span class="sold">{{ soldOutLabel() }}</span>
        }
        @if (showHeart()) {
          <span class="heart">
            <dk-save-heart [saved]="saved()" [size]="variant() === 'rail' ? 38 : 40" [iconSize]="variant() === 'rail' ? 15 : 17"
              [labelSave]="saveLabel()" [labelSaved]="savedLabel()" (toggled)="savedChange.emit($event)" />
          </span>
        }
        @if (addLabel() && !soldOut()) {
          <button type="button" class="qa" [class.qa--busy]="adding()" [attr.aria-label]="addLabel() + ': ' + name()" (click)="onAdd($event)">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8.500h14l-1 11.500H6z" /><path d="M9 8.500V6.300a3 3 0 0 1 6 0v2.200M12 11.800v4.800M9.600 14.200h4.800" /></svg>
          </button>
        }
        <ng-content select="[photo]" />
      </div>
      <p class="name">{{ name() }}</p>
      @if (sub()) {
        <p class="sub">{{ sub() }}</p>
      }
      @if (swatches().length > 1) {
        <p class="sw" [attr.aria-label]="note()">
          @for (c of swatches().slice(0, 6); track $index) {
            <span class="dot" [style.background]="c"></span>
          }
          @if (note()) {
            <span class="sw-n">{{ note() }}</span>
          }
        </p>
      }
      <p class="price">
        @if (oldPrice()) {
          <span class="now">{{ price() }}</span> <s class="was">{{ oldPrice() }}</s>
        } @else {
          {{ price() }}
        }
      </p>
    </a>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .card { position: relative; display: block; text-decoration: none; color: #2B1E21; -webkit-tap-highlight-color: transparent; transition: transform .25s cubic-bezier(.2,.8,.2,1); }
    .card:active { transform: scale(.975); }
    .card.rail { width: 168px; }
    .photo { position: relative; aspect-ratio: 4 / 5; overflow: hidden; border-radius: 20px; background: #F3E3DE; }
    .photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .photo.faded img { opacity: .55; filter: saturate(.7); }
    .sh-img { transition: transform .6s cubic-bezier(.2,.8,.2,1); }
    .card:hover .sh-img { transform: scale(1.03); }
    .tag {
      position: absolute; left: 10px; top: 10px; border-radius: 999px; background: #FFFDF9; color: #8E1330;
      font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; padding: 5px 9px;
    }
    .rail .tag { letter-spacing: .06em; text-transform: none; padding: 5px 8px; }
    .tag--sale { background: #8E1330; color: #F7F1EA; }
    .sold {
      position: absolute; left: 8px; bottom: 8px; font-size: 12px; padding: 4px 8px; border-radius: 999px;
      background: #FFFDF9; color: #6E5F61;
    }
    .heart { position: absolute; right: 8px; top: 8px; }
    .qa {
      position: absolute; right: 8px; bottom: 8px; width: 46px; height: 46px; border: 0; border-radius: 50%; cursor: pointer; display: grid; place-items: center;
      background: rgba(255,253,249,.95); color: #8E1330; box-shadow: 0 4px 14px rgba(43,30,33,.2); -webkit-tap-highlight-color: transparent;
      transition: transform .3s cubic-bezier(.3,1.5,.5,1), background .2s, color .2s;
    }
    .qa:hover, .qa:focus-visible { background: #8E1330; color: #FFFDF9; }
    .qa:active { transform: scale(.86); }
    .qa--busy { animation: qaWait .8s ease-in-out infinite alternate; }
    @keyframes qaWait { to { transform: scale(.88) rotate(8deg); } }
    @media (prefers-reduced-motion: reduce) { .qa--busy { animation: none; } }
    .name { margin: 10px 0 2px; font-family: var(--font-display); font-size: 17px; line-height: 1.2; }
    .rail .name { margin: 10px 2px 2px; font-size: 16px; }
    .price { margin: 0; font-size: 14px; color: #6E5F61; }
    .sub { margin: 1px 0 2px; font-size: 14px; line-height: 1.3; color: #6E5F61; }
    .rail .price { margin: 0 2px; }
    .now { color: #8E1330; font-weight: 600; }
    @media (min-width: 900px) {
      .card.rail { width: var(--rail-card, 232px); }
      .rail .name, .name { font-size: 19px; }
      .price { font-size: 15px; }
      .photo { border-radius: 24px; }
    }
    .was { color: #776a6c; margin-left: 4px; }
    .sw { display: flex; align-items: center; gap: 4px; margin: 4px 0 2px; }
    .dot { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(43,30,33,.18); }
    .sw-n { margin-left: 4px; font-size: 12px; color: #6E5F61; }
  `,
})
export class ProductCard {
  readonly name = input.required<string>();
  readonly link = input.required<string | unknown[]>();
  /** Opens the product already chosen (`?size=`). */
  readonly queryParams = input<Record<string, string> | null>(null);
  readonly price = input.required<string>();
  readonly oldPrice = input<string | null>(null);
  readonly imageUrl = input<string | null>(null);
  readonly srcset = input<string | null>(null);
  readonly sizes = input('(max-width: 760px) 50vw, 25vw');
  readonly tag = input<string | null>(null);
  readonly tagTone = input<'plain' | 'sale'>('plain');
  readonly variant = input<'grid' | 'rail'>('grid');
  readonly soldOut = input(false);
  readonly soldOutLabel = input<string | null>(null);
  readonly showHeart = input(true);
  readonly saved = input(false);
  readonly saveLabel = input('Save');
  readonly savedLabel = input('Saved');
  readonly savedChange = output<boolean>();
  /** With a label the card gets a bag button: one tap adds it as shown. */
  readonly addLabel = input<string | null>(null);
  readonly adding = input(false);
  /** The photo it was tapped on (the wrapping starts there). */
  readonly add = output<HTMLElement>();
  protected onAdd(e: Event): void {
    e.preventDefault();
    e.stopPropagation();
    this.add.emit((e.currentTarget as HTMLElement).closest('.photo') as HTMLElement);
  }
  /** A family of colours (the 40 cm teddies): small dots under the name, and "6 бои". */
  readonly swatches = input<string[]>([]);
  /** A line under the name ("15, 25 или 35 рози"). */
  readonly sub = input<string | null>(null);
  /** Which part of the photo stays visible, in % from the top; null = the middle. */
  readonly focus = input<number | null>(null);
  /** The first photos on a page: loaded at once. */
  readonly eager = input(false);
  readonly note = input<string | null>(null);
}
