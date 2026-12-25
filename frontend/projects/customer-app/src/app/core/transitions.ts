import { ViewTransitionsFeatureOptions } from '@angular/router';

/** Pages slide like in an app (fresh.scss). Off for people who asked for less motion, and while an address only changes its filters. */
export const transitions: ViewTransitionsFeatureOptions = {
  skipInitialTransition: true,
  onViewTransitionCreated: ({ transition, from, to }) => {
    const leaf = (r: typeof from) => { let x = r; while (x.firstChild) x = x.firstChild; return x; };
    const same = leaf(from).routeConfig === leaf(to).routeConfig && !leaf(to).paramMap.has('id');
    if (same || matchMedia('(prefers-reduced-motion: reduce)').matches) transition.skipTransition();
    // The tapped photo keeps its name only for this one move.
    void transition.finished.finally(() => document.querySelectorAll<HTMLElement>('[data-vt]').forEach((e) => { e.style.removeProperty('view-transition-name'); delete e.dataset['vt']; }));
  },
};
