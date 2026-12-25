/** The tapped photo flies into the next page: it carries the name "gift" for one move. */
export function carry(e: Event): void {
  const img = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('img');
  document.querySelectorAll<HTMLElement>('[data-vt]').forEach((x) => { x.style.removeProperty('view-transition-name'); delete x.dataset['vt']; });
  if (!img) return;
  img.style.setProperty('view-transition-name', 'gift');
  img.dataset['vt'] = '1';
}
