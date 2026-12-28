import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { resolveAssetUrl } from '@dekora/shared';
import { environment } from '../../../environments/environment';
import { texts } from '../../core/texts';

export const MAX_REVIEW_PHOTOS = 3;

/** A photo picked for a review: made smaller on the phone first (also turns iPhone HEIC into JPEG). */
export interface PickedPhoto {
  blob: Blob;
  url: string;
}

const TEXTS = {
  mk: { add: 'Фотографија', hint: 'До 3 фотографии. Се појавуваат откако ќе ги прегледаме.', coins: '+{n} монети со фотографија', remove: 'Отстрани ја фотографијата', error: 'Фотографијата не може да се отвори. Пробајте друга.', open: 'Отвори ја фотографијата', close: 'Затвори' },
  en: { add: 'Photo', hint: 'Up to 3 photos. They appear once we have looked at them.', coins: '+{n} coins with a photo', remove: 'Remove the photo', error: "That photo couldn't be opened. Try another one.", open: 'Open the photo', close: 'Close' },
  sq: { add: 'Foto', hint: 'Deri në 3 foto. Shfaqen pasi t’i shohim.', coins: '+{n} monedha me foto', remove: 'Hiqe foton', error: 'Fotoja nuk u hap. Provoni një tjetër.', open: 'Hape foton', close: 'Mbyll' },
};

/** Longest side 1600 px, JPEG. The server does it again and drops every bit of metadata (location). */
async function shrink(file: File, max = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), 'image/jpeg', 0.85));
}

/** In the review form: add up to 3 photos, see them, take one out. */
@Component({
  selector: 'dk-review-photo-picker',
  template: `
    <div class="rp">
      @for (p of photos(); track p.url; let i = $index) {
        <span class="rp-it">
          <img [src]="p.url" alt="" />
          <button type="button" class="rp-x" (click)="remove(i)" [attr.aria-label]="t().remove">×</button>
        </span>
      }
      @if (photos().length < max) {
        <label class="rp-add" [class.rp-add--busy]="busy()">
          <input type="file" accept="image/*" multiple (change)="pick($event)" [disabled]="busy()" />
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A2.500 2.500 0 0 1 6.500 6h1.700l1.300-2h5l1.300 2h1.700A2.500 2.500 0 0 1 20 8.500v8A2.500 2.500 0 0 1 17.500 19h-11A2.500 2.500 0 0 1 4 16.500z" /><circle cx="12" cy="12.500" r="3.500" /></svg>
          <span>{{ t().add }}</span>
        </label>
      }
    </div>
    @if (error()) {
      <p class="dk-field-error rp-err" role="alert">{{ t().error }}</p>
    }
    <p class="rp-hint">
      @if (photoCoins()) {<b>{{ t().coins.replace('{n}', '' + photoCoins()) }}</b> · }{{ t().hint }}
    </p>
  `,
  styles: `
    :host { display: block; margin-top: 12px; }
    .rp { display: flex; flex-wrap: wrap; gap: 8px; }
    .rp-it, .rp-add { position: relative; width: 84px; height: 84px; border-radius: 14px; }
    .rp-it img { width: 100%; height: 100%; object-fit: cover; border-radius: 14px; display: block; }
    .rp-x { position: absolute; top: -8px; right: -8px; width: 40px; height: 40px; border: 0; background: none; padding: 0; cursor: pointer; display: grid; place-items: center; font-size: 0; }
    .rp-x::before { content: '×'; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #2b1e21; color: #fff; font-size: 16px; line-height: 1; box-shadow: 0 1px 4px rgba(0,0,0,.25); }
    .rp-add { display: grid; place-content: center; justify-items: center; gap: 2px; border: 1.5px dashed #cdbdb2; background: #fffdf9; color: #8e1330; font-size: 12px; white-space: nowrap; cursor: pointer; }
    .rp-add:focus-within { border-color: #8e1330; box-shadow: 0 0 0 3px rgba(142,19,48,.12); }
    .rp-add--busy { opacity: .55; }
    .rp-add input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
    .rp-hint { margin: 8px 0 0; font-size: 13px; line-height: 1.45; color: #6e5f61; }
    .rp-hint b { color: #8e1330; font-weight: 600; }
    .rp-err { margin: 8px 0 0; }
  `,
})
export class ReviewPhotoPicker {
  readonly photos = input<PickedPhoto[]>([]);
  /** Shown as "+100 coins with a photo" for a signed-in customer; 0 hides it. */
  readonly photoCoins = input(0);
  readonly photosChange = output<PickedPhoto[]>();

  protected readonly max = MAX_REVIEW_PHOTOS;
  protected readonly t = texts(TEXTS);
  protected readonly busy = signal(false);
  protected readonly error = signal(false);

  protected async pick(e: Event): Promise<void> {
    const el = e.target as HTMLInputElement;
    const files = [...(el.files ?? [])].slice(0, this.max - this.photos().length);
    el.value = '';
    if (!files.length) return;
    this.busy.set(true);
    this.error.set(false);
    const added: PickedPhoto[] = [];
    for (const f of files) {
      try {
        const blob = await shrink(f);
        added.push({ blob, url: URL.createObjectURL(blob) });
      } catch {
        this.error.set(true);
      }
    }
    this.busy.set(false);
    if (added.length) this.photosChange.emit([...this.photos(), ...added]);
  }

  protected remove(i: number): void {
    const list = [...this.photos()];
    const [gone] = list.splice(i, 1);
    if (gone) URL.revokeObjectURL(gone.url);
    this.photosChange.emit(list);
  }
}

/** Under a review: its approved photos; a tap shows one big. */
@Component({
  selector: 'dk-review-photo-strip',
  template: `
    @if (urls().length) {
      <div class="rs">
        @for (u of urls(); track u) {
          <button type="button" class="rs-it" (click)="openAt(u)" [attr.aria-label]="t().open">
            <img [src]="small(u)" alt="" loading="lazy" decoding="async" />
          </button>
        }
      </div>
    }
    <!-- A real <dialog>: opens above everything, even inside an animated card; Esc closes it. -->
    <dialog #view class="rs-view" (click)="view.close()" (close)="big.set(null)">
      @if (big(); as b) {
        <img [src]="b" alt="" />
      }
      <button type="button" class="rs-close" (click)="view.close()" [attr.aria-label]="t().close">×</button>
    </dialog>
  `,
  styles: `
    :host { display: block; }
    .rs { display: flex; gap: 8px; margin-top: 10px; }
    .rs-it { width: 72px; height: 72px; padding: 0; border: 0; border-radius: 12px; overflow: hidden; background: #efe5db; cursor: zoom-in; }
    .rs-it img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .rs-view { width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; border: 0; padding: 20px; background: transparent; }
    .rs-view[open] { display: grid; place-items: center; animation: rsIn .2s ease-out; }
    .rs-view::backdrop { background: rgba(28,16,19,.88); }
    .rs-view img { max-width: 100%; max-height: 100%; border-radius: 14px; object-fit: contain; }
    .rs-close { position: absolute; top: 12px; right: 12px; width: 44px; height: 44px; border-radius: 50%; border: 0; background: rgba(255,253,249,.94); color: #2b1e21; font-size: 24px; line-height: 1; cursor: pointer; }
    @keyframes rsIn { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .rs-view { animation-duration: .12s; } }
  `,
})
export class ReviewPhotoStrip {
  /** Server addresses (/uploads/rv-….jpg) or local blob: previews. */
  readonly urls = input<string[]>([]);
  protected readonly t = texts(TEXTS);
  protected readonly big = signal<string | null>(null);
  private readonly view = viewChild.required<ElementRef<HTMLDialogElement>>('view');

  protected small(u: string): string {
    return u.startsWith('blob:') ? u : resolveAssetUrl(environment.apiUrl, u, 320) ?? u;
  }
  protected openAt(u: string): void {
    this.big.set(u.startsWith('blob:') ? u : resolveAssetUrl(environment.apiUrl, u, 1080) ?? u);
    this.view().nativeElement.showModal();
  }
}
