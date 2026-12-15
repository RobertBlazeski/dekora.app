import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** "Customers / Reviews" segmented switch shared by both pages (prototype AdminPeople). */
@Component({
  selector: 'app-people-tabs',
  imports: [RouterLink],
  template: `
    <div class="ad-head head">
      <h1 class="ad-h1">Customers &amp; <i>reviews</i></h1>
    </div>
    <nav class="seg" aria-label="People">
      <a routerLink="/customers" [class.on]="active() === 'customers'">Customers</a>
      <a routerLink="/reviews" [class.on]="active() === 'reviews'">Reviews</a>
    </nav>
  `,
  styles: `
    :host { display: block; margin-bottom: 18px; }
    .head { margin-bottom: 14px; }
    .seg { display: inline-flex; gap: 4px; padding: 4px; border-radius: 14px; background: #F3E9E1; }
    .seg a {
      min-width: 130px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 11px;
      text-decoration: none; font-size: 14px; color: #6E5F61; transition: all .2s;
    }
    .seg a.on { background: #FFFDF9; color: #8E1330; box-shadow: 0 1px 3px rgba(0,0,0,.08); font-weight: 600; }
  `,
})
export class PeopleTabs {
  readonly active = input<'customers' | 'reviews'>('customers');
}
