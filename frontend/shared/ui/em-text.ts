import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Renders text with the brand's "one word in italic" accent: `Gifts they'll *keep* talking about.`
 * Anything between single asterisks becomes <i>. No HTML is ever interpreted (safe for owner text).
 */
@Component({
  selector: 'dk-em',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (p of parts(); track $index) {@if (p.em) {<i>{{ p.t }}</i>} @else {{{ p.t }}}}`,
  styles: `:host { display: inline; }`,
})
export class EmText {
  readonly text = input<string | null | undefined>('');
  protected readonly parts = computed(() =>
    (this.text() ?? '').split(/(\*[^*]+\*)/g).filter(Boolean).map((t) =>
      t.length > 2 && t.startsWith('*') && t.endsWith('*') ? { t: t.slice(1, -1), em: true } : { t, em: false },
    ),
  );
}
