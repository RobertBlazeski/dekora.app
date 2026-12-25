import { AfterViewInit, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CATEGORY_ICONS, CategoryIcon, CategoryIconId, guessCategoryIcon, isCategoryIcon, searchCategoryIcons } from '@dekora/ui';

/**
 * The icon pack as a sheet: "Automatic" first, then every icon, with a search in English, Macedonian
 * and Albanian. A tap picks and closes. A native dialog, so it covers the page from wherever it's
 * opened, keeps the focus inside, and Escape closes it.
 */
@Component({
  selector: 'app-icon-picker',
  imports: [FormsModule, CategoryIcon],
  templateUrl: './icon-picker.html',
  styleUrl: './icon-picker.scss',
})
export class IconPicker implements AfterViewInit {
  /** The category's name (and translations), for the automatic icon. */
  readonly name = input('');
  readonly nameEn = input<string | null>();
  readonly nameSq = input<string | null>();
  /** What's chosen now; null = automatic. */
  readonly value = input<string | null | undefined>(null);
  readonly picked = output<CategoryIconId | null>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly q = signal('');
  protected readonly icons = computed(() => searchCategoryIcons(this.q()));
  protected readonly auto = computed(() => guessCategoryIcon(this.name(), this.nameEn(), this.nameSq()));
  protected readonly autoLabel = computed(() => CATEGORY_ICONS.find((i) => i.id === this.auto())!.label);
  protected readonly isAuto = computed(() => !isCategoryIcon(this.value()));

  ngAfterViewInit(): void {
    const d = this.dialog().nativeElement;
    d.showModal?.();
    // Not the search field: on a phone the keyboard would cover the icons.
    d.focus({ preventScroll: true });
    d.querySelector('.ip--on')?.scrollIntoView?.({ block: 'center' });
  }

  protected pick(icon: CategoryIconId | null): void {
    this.picked.emit(icon);
    this.close();
  }
  /** Closed as a dialog first: that puts the focus back on the button it was opened from. */
  protected close(): void {
    this.dialog().nativeElement.close?.();
    this.closed.emit();
  }
  /** Escape, or a tap on the dimmed page around the sheet (the dialog itself, outside its content). */
  protected onClick(e: MouseEvent): void {
    if (e.target === this.dialog().nativeElement) this.close();
  }
}
