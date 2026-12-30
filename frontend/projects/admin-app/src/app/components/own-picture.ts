import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, Injectable, NgZone, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

type Sostavi = ReturnType<typeof import('../../../../../shared/bouquet/own-bouquet').makeSostavi>;

/** The shop's builder, only to draw a bouquet from its code (the same drawing the customer saw). */
@Injectable({ providedIn: 'root' })
export class OwnPictures {
  private readonly http = inject(HttpClient);
  private ready: Promise<Sostavi | null> | null = null;

  get(): Promise<Sostavi | null> {
    return (this.ready ??= (async () => {
      const [{ makeSostavi }, drawing, info] = await Promise.all([
        import('../../../../../shared/bouquet/own-bouquet'),
        import('../../../../../shared/bouquet/bouquet-drawing'),
        firstValueFrom(this.http.get<{ settings: unknown }>(`${environment.apiUrl}/bouquet-builder`)),
      ]);
      await drawing.loadDrawing('/bouquets/');
      const nb = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      const s = makeSostavi({ fm: (n: number) => `${nb(n)} ден`, nb, rz: (n: number) => `${n} рози`, teddies: {}, src: () => '', person: () => ({}), fees: () => ({ ribbon: 0, card: 0 }), orderBy: () => null, DV: () => '', put: () => {}, show: () => {}, bag: () => null, waiting: () => {}, landed: () => {} });
      s.configure(info.settings);
      return s;
    })().catch(() => ((this.ready = null), null)));
  }
}

/** A bouquet made in „Составете свој букет“, drawn from above or from the front. */
@Component({
  selector: 'ad-own-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas #cv aria-hidden="true"></canvas>
    <div class="vw" role="group" aria-label="View">
      <button type="button" [class.on]="front() === 0" (click)="front.set(0)">From above</button>
      <button type="button" [class.on]="front() === 1" (click)="front.set(1)">From the front</button>
    </div>
  `,
  styles: `
    :host { display: grid; gap: 8px; justify-items: center; padding: 10px; border-radius: 16px; background: #f6ece9; }
    canvas { display: block; width: min(100%, 260px); aspect-ratio: 1; }
    .vw { display: flex; gap: 6px; }
    .vw button { min-height: 40px; padding: 0 14px; border: 1px solid #e3d3cf; border-radius: 999px; background: #fff; color: #3b2a2a; font: 500 13px/1 inherit; cursor: pointer; }
    .vw button.on { border-color: #8e1330; background: #8e1330; color: #fff; }
  `,
})
export class OwnPicture {
  readonly code = input.required<string>();
  protected readonly front = signal(1);
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly pics = inject(OwnPictures);
  private readonly zone = inject(NgZone);
  private readonly shown = signal(false);

  constructor() {
    afterNextRender(() => this.shown.set(true));
    effect(() => {
      if (!this.shown()) return;
      const code = this.code(), v = this.front(), cv = this.cv().nativeElement;
      void this.pics.get().then((s) => s && this.zone.runOutsideAngular(() => s.picture(cv, code, v)));
    });
  }
}
