import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** "Requests / Showcase" switch shared by the two Decorations pages. */
@Component({
  selector: 'app-decor-tabs',
  imports: [RouterLink],
  template: `
    <nav class="seg" aria-label="Decorations">
      <a routerLink="/decorations" [class.on]="active() === 'requests'">Requests</a>
      <a routerLink="/decorations/showcase" [class.on]="active() === 'showcase'">Showcase</a>
    </nav>
  `,
  styles: `
    :host { display: block; margin: 0 0 18px; }
    .seg { display: inline-flex; gap: 4px; padding: 4px; border-radius: 14px; background: #F3E9E1; }
    .seg a {
      min-width: 130px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 11px;
      text-decoration: none; font-size: 14px; color: #6E5F61; transition: all .2s; padding: 0 14px;
    }
    .seg a.on { background: #FFFDF9; color: #8E1330; box-shadow: 0 1px 3px rgba(0,0,0,.08); font-weight: 600; }
  `,
})
export class DecorTabs {
  readonly active = input<'requests' | 'showcase'>('requests');
}
