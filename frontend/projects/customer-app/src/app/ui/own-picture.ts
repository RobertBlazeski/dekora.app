import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, viewChild } from '@angular/core';
import { OwnBouquetService } from '../core/own-bouquet.service';

/** A bouquet made in „Составете свој букет“, drawn from its code (tracking, orders). Browser only. */
@Component({
  selector: 'fr-own-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #cv aria-hidden="true"></canvas>`,
  styles: `:host { display: block; } canvas { display: block; width: 100%; height: 100%; }`,
})
export class OwnPicture {
  readonly code = input.required<string>();
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly own = inject(OwnBouquetService);

  constructor() {
    afterNextRender(() => void this.own.picture(this.cv().nativeElement, this.code(), 1).catch(() => false));
  }
}
