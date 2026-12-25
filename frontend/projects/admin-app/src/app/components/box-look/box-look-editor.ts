import { ChangeDetectionStrategy, Component, computed, input, model, output, signal } from '@angular/core';
import { BoxCell, BoxLook, BoxPattern, BoxShape, BoxSweet, MAX_IN_BOX, boxCells, boxScale, recount, resettle } from '@dekora/shared';
import { BoxLookPic } from '@dekora/ui';

/** How the box looks, the same for every size. */
export type BoxStyle = Omit<BoxLook, 'sizes'>;
/** What lies in one size. */
export interface BoxFill { r: number; s: number; cells: BoxCell[] | null }

const PATTERNS: { k: BoxPattern; name: string; flipped: string }[] = [
  { k: 'half', name: 'Roses left', flipped: 'Roses right' },
  { k: 'diagonal', name: 'Diagonal', flipped: 'Diagonal, swapped' },
  { k: 'rows', name: 'Roses on top', flipped: 'Roses below' },
  { k: 'middle', name: 'Chocolates in the middle', flipped: 'Roses in the middle' },
  { k: 'band', name: 'Chocolate stripe', flipped: 'Stripe of roses' },
  { k: 'mixed', name: 'Mixed', flipped: 'Mixed' },
];
const BOXES: [string, string][] = [['#1d1b1b', 'Black'], ['#fbf7f2', 'White'], ['#8e1330', 'Red'], ['#f0b9c4', 'Pink'], ['#d9bd9a', 'Beige'], ['#27375c', 'Blue']];
const ROSES: [string | null, string, string][] = [[null, 'Like the product', 'conic-gradient(#c32540 0 33%, #f0aaba 0 66%, #f9f2e4 0)'], ['red', 'Red', '#c32540'], ['pink', 'Pink', '#f0aaba'], ['cream', 'White', '#f9f2e4'], ['blue', 'Blue', '#93bae6'], ['gold', 'Red and gold', 'linear-gradient(90deg, #c32540 50%, #dcba68 50%)']];

/** What the name and "7 рози, 12 рафаело" already say, so most of it is filled in at the first switch-on. */
export function guessStyle(name: string): BoxStyle {
  const n = name.toLowerCase();
  return { shape: /срце|srce|heart/.test(n) ? 'heart' : 'round', sweet: /raf|раф/.test(n) ? 'raffaello' : /fer|фер/.test(n) ? 'ferrero' : 'chocolate', pattern: 'half', flip: false, box: '#1d1b1b', tone: null };
}
export function guessFill(text: string, roses: number | null): BoxFill {
  const s = /(\d+)\s*(?:x\s*)?(?:raf|раф|fer|фер|чок|choc)/i.exec(text), r = /(\d+)\s*(?:роз|рож|ruz|roz|rose)/i.exec(text);
  return { r: roses ?? (r ? +r[1] : 0), s: s ? +s[1] : 0, cells: null };
}

/**
 * "Drawing of the box": the owner picks a shape and a layout and types the numbers; every size draws itself.
 * Any design that isn't in the list is made by tapping the places in the box.
 */
@Component({
  selector: 'app-box-look-editor',
  imports: [BoxLookPic],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './box-look-editor.html',
  styleUrl: './box-look-editor.scss',
})
export class BoxLookEditor {
  readonly name = input('');
  readonly tone = input<string | null>(null);
  readonly rows = input.required<{ name: string; description: string; roses: number | null; box: BoxFill | null }[]>();
  readonly look = model<BoxStyle | null>(null);
  readonly fill = output<{ i: number; box: BoxFill }>();

  protected readonly boxes = BOXES;
  protected readonly roses = ROSES;
  protected readonly max = MAX_IN_BOX;
  protected readonly shapes: [BoxShape, string][] = [['heart', 'Heart'], ['round', 'Round']];
  protected readonly sweets: [BoxSweet, string][] = [['ferrero', 'Ferrero'], ['raffaello', 'Raffaello'], ['chocolate', 'Other chocolates']];
  protected readonly fills = computed(() => this.rows().map((r) => r.box ?? guessFill(r.description, r.roses)));
  protected readonly patterns = computed(() => PATTERNS.map((p) => ({ ...p, label: this.look()?.flip ? p.flipped : p.name })));
  /** The numbers the layouts are shown with: the first size that has both. */
  protected readonly sample = computed(() => this.fills().find((f) => f.r && f.s) ?? { r: 7, s: 12 });
  protected readonly anyFilled = computed(() => this.fills().some((f) => f.r + f.s > 0));
  protected readonly byHand = computed(() => this.fills().some((f) => f.cells?.length));
  /** The size being arranged by hand. */
  protected readonly open = signal<number | null>(null);
  private past: BoxCell[][] = [];
  protected readonly canUndo = signal(false);

  protected toggle(): void {
    this.open.set(null);
    if (this.look()) return this.look.set(null);
    this.look.set(guessStyle(this.name() + ' ' + this.rows().map((r) => r.description).join(' ')));
    this.rows().forEach((r, i) => !r.box && this.fill.emit({ i, box: this.fills()[i] }));
  }
  protected set(p: Partial<BoxStyle>): void {
    const next = { ...this.look()!, ...p }, fills = this.fills();
    this.look.set(next);
    // A new layout starts from the numbers; another shape or chocolate keeps what was arranged by hand.
    const layout = p.pattern !== undefined || p.flip !== undefined, room = p.shape !== undefined || p.sweet !== undefined;
    fills.forEach((f, i) => { if (f.cells?.length && (layout || room)) this.fill.emit({ i, box: { ...f, cells: layout ? null : resettle(next, f.cells) } }); });
    if (layout) this.open.set(null);
  }
  protected count(i: number, what: 'r' | 's', v: string | number): void {
    const f = this.fills()[i], n = Math.max(0, Math.min(MAX_IN_BOX, Math.round(+v || 0))), next = { ...f, [what]: n };
    if (next.r === f.r && next.s === f.s) return;
    this.fill.emit({ i, box: { ...next, cells: f.cells?.length ? recount(this.look()!, f.cells, next.r, next.s) : null } });
  }
  protected scale(i: number): number {
    return boxScale(this.look()!, this.fills()[i].r, this.fills()[i].s, this.fills());
  }
  protected arrange(i: number): void {
    this.past = [];
    this.canUndo.set(false);
    this.open.set(this.open() === i ? null : i);
  }
  protected ready(i: number): void {
    this.past = [];
    this.canUndo.set(false);
    this.fill.emit({ i, box: { ...this.fills()[i], cells: null } });
  }
  /** A tap turns the nearest rose into a chocolate, or back. */
  protected tap(e: MouseEvent, i: number): void {
    const svg = (e.currentTarget as HTMLElement).querySelector('svg')!.getBoundingClientRect(), f = this.fills()[i], l = this.look()!;
    const x = ((e.clientX - svg.left) / svg.width) * 104 - 52, y = ((e.clientY - svg.top) / svg.height) * 104 - 50;
    const cells = f.cells?.length ? f.cells : boxCells(l, f.r, f.s);
    let b = -1, d = 14;
    cells.forEach((c, k) => { const q = Math.hypot(c[0] - x, c[1] - y); if (q < d) { d = q; b = k; } });
    if (b < 0) return;
    this.past.push(cells);
    this.canUndo.set(true);
    this.put(i, resettle(l, cells.map((c, k): BoxCell => (k === b ? [c[0], c[1], c[2] ? 0 : 1] : c)), 14));
  }
  protected undo(i: number): void {
    const c = this.past.pop();
    this.canUndo.set(this.past.length > 0);
    if (c) this.put(i, c);
  }
  private put(i: number, cells: BoxCell[]): void {
    this.fill.emit({ i, box: { r: cells.filter((c) => !c[2]).length, s: cells.filter((c) => c[2]).length, cells } });
  }
}
