import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Category } from '@dekora/shared';
import { CATEGORY_ICONS, CategoryIcon, CategoryIconId, categoryIcon, isCategoryIcon } from '@dekora/ui';
import { CategoriesApi } from '../../core/api/categories.api';
import { IconPicker } from './icon-picker';

/** A category's icon in a list; a tap opens the picker and the choice is saved straight away. */
@Component({
  selector: 'app-category-icon-button',
  imports: [CategoryIcon, IconPicker],
  template: `
    <button type="button" class="cib" [class.cib--busy]="saving() !== undefined" [title]="hint()" [attr.aria-label]="'Icon of ' + category().name + ': ' + hint() + '. Change'" (click)="open.set(true)">
      <dk-cat-icon [icon]="shown()" [size]="26" />
    </button>
    @if (open()) {
      <app-icon-picker [name]="category().name" [nameEn]="category().nameEn" [nameSq]="category().nameSq" [value]="category().icon" (picked)="save($event)" (closed)="open.set(false)" />
    }
  `,
  styles: `
    :host { flex: none; }
    .cib { display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 1px solid #ecdfd5; border-radius: 14px; background: #fffdf9; color: #8e1330; cursor: pointer; transition: border-color .2s, background .2s; }
    .cib:hover { border-color: #8e1330; background: #f9e9e5; }
    .cib:focus-visible { outline: 3px solid rgba(142, 19, 48, .35); outline-offset: 2px; }
    .cib--busy { opacity: .55; }
  `,
})
export class CategoryIconButton {
  private readonly api = inject(CategoriesApi);
  readonly category = input.required<Category>();
  /** The new icon, once the shop has it (null = automatic). */
  readonly changed = output<CategoryIconId | null>();
  /** "Saved", for the page's own message line. */
  readonly message = output<string>();

  protected readonly open = signal(false);
  /** Shown while it's being saved; undefined = nothing on its way. */
  protected readonly saving = signal<CategoryIconId | null | undefined>(undefined);
  protected readonly shown = computed(() => {
    const s = this.saving();
    return categoryIcon({ ...this.category(), ...(s === undefined ? {} : { icon: s }) });
  });
  protected readonly hint = computed(() => CATEGORY_ICONS.find((i) => i.id === this.shown())!.label + (isCategoryIcon(this.category().icon) ? '' : ' (automatic)'));

  protected save(icon: CategoryIconId | null): void {
    const c = this.category();
    if (icon === (c.icon ?? null)) return;
    this.saving.set(icon);
    this.api.setIcon(c.id, icon).subscribe({
      next: () => {
        this.changed.emit(icon);
        this.saving.set(undefined);
        this.message.emit(icon ? `Icon for “${c.name}” saved` : `The icon for “${c.name}” is automatic again`);
      },
      // What went wrong is said by the admin's own "Not saved" banner; here the old icon comes back.
      error: () => this.saving.set(undefined),
    });
  }
}
