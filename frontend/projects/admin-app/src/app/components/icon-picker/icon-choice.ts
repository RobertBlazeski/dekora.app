import { Component, computed, input, model, signal } from '@angular/core';
import { CATEGORY_ICONS, CategoryIcon, guessCategoryIcon, isCategoryIcon } from '@dekora/ui';
import { IconPicker } from './icon-picker';

/** While a new category is being named: the icon it gets by itself, and "Change". */
@Component({
  selector: 'app-icon-choice',
  imports: [CategoryIcon, IconPicker],
  template: `
    @if (name().trim()) {
      <div class="ich">
        <span class="ich-ic"><dk-cat-icon [icon]="shown()" [size]="26" /></span>
        <span class="ich-t">{{ label() }}<small>{{ isOwn() ? 'the icon you picked' : 'icon picked for you' }}</small></span>
        <button type="button" class="ad-b ad-b--sm" [attr.aria-label]="'Change the icon, now ' + label()" (click)="open.set(true)">Change</button>
      </div>
    }
    @if (open()) {
      <app-icon-picker [name]="name()" [value]="icon()" (picked)="icon.set($event)" (closed)="open.set(false)" />
    }
  `,
  styles: `
    :host { display: block; flex: 1 1 100%; }
    :host:empty { display: none; }
    .ich { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 4px 8px 4px 4px; border: 1px solid #ecdfd5; border-radius: 14px; background: #fffdf9; color: #2b1e21; }
    .ich-ic { display: flex; align-items: center; justify-content: center; width: 46px; height: 46px; flex: none; border-radius: 12px; background: #f9e9e5; color: #8e1330; }
    .ich-t { flex: 1; min-width: 0; font-size: 14px; line-height: 1.3; }
    .ich-t small { display: block; font-size: 12px; color: #6e5f61; }
  `,
})
export class IconChoice {
  readonly name = input('');
  /** null = automatic, which is also what gets saved then. */
  readonly icon = model<string | null>(null);
  protected readonly open = signal(false);
  protected readonly isOwn = computed(() => isCategoryIcon(this.icon()));
  protected readonly shown = computed(() => (this.isOwn() ? this.icon()! : guessCategoryIcon(this.name())));
  protected readonly label = computed(() => CATEGORY_ICONS.find((i) => i.id === this.shown())!.label);
}
