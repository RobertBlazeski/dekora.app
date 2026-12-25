import { CATEGORY_ICONS, CategoryIcon, categoryIcon, guessCategoryIcon, isCategoryIcon, searchCategoryIcons } from '@dekora/ui';
import { TestBed } from '@angular/core/testing';

describe('guessCategoryIcon', () => {
  // The shop's own categories, as they are named today.
  it.each([
    ['Ден на вљубените', "Valentine's", 'Shën Valentini', 'heart'],
    ['Роденден', 'Birthday', 'Ditëlindje', 'cake'],
    ['Годишнина', 'Anniversary', 'Përvjetor', 'rings'],
    ['Благодарност', 'Thank you', 'Faleminderit', 'envelope'],
    ['Без повод', 'Just because', 'Pa arsye', 'gift'],
    ['Букети', 'Bouquets', 'Buqeta', 'bouquet'],
    ['Кутии', 'Boxes', 'Kuti', 'rose-box'],
    ['Слатки подароци', 'Sweet gifts', 'Dhurata të ëmbla', 'sweet'],
    ['Балони', 'Balloons', 'Balona', 'balloon'],
    ['Денот на жената', "Women's Day", 'Dita e Gruas', 'march-8'],
    ['Мечиња', 'Teddy bears', 'Arusha pelushi', 'teddy'],
    ['Деца', 'Children', 'Fëmijët', 'kid'],
  ])('%s / %s / %s → %s, in each language alone too', (mk, en, sq, icon) => {
    expect(guessCategoryIcon(mk, en, sq)).toBe(icon);
    for (const one of [mk, en, sq]) expect([one, guessCategoryIcon(one)]).toEqual([one, icon]);
  });

  it.each([
    ['8 Март', 'march-8'], ['Свадба', 'rings'], ['Веридба', 'rings'], ['Крштевка', 'dove'], ['Матура', 'graduation'], ['Нова година', 'tree'],
    ['Божиќ', 'tree'], ['Велигден', 'egg'], ['Бајрам', 'moon'], ['Bajram', 'moon'], ['Новороденче', 'pram'], ['Нов дом', 'house'],
    ['Фирми', 'briefcase'], ['Чоколади', 'chocolate'], ['Мирисни свеќи', 'candle'], ['Candles', 'candle'], ['За мајка', 'tulip'], ['За него', 'bow-tie'],
    ['За неа', 'dress'], ['Рози', 'rose'], ['Кутија со рози', 'rose-box'], ['Лак од балони', 'balloon'], ['Арка од балони', 'balloon-arch'],
    ['rodenden', 'cake'], ['svadba', 'rings'], ['Нешто сосема друго', 'gift'], ['', 'gift'],
  ])('%s → %s', (name, icon) => expect(guessCategoryIcon(name)).toBe(icon));

  it('keeps the owner’s choice, and falls back when the pack doesn’t have it', () => {
    expect(categoryIcon({ name: 'Букети', icon: 'star' })).toBe('star');
    expect(categoryIcon({ name: 'Букети', icon: null })).toBe('bouquet');
    expect(categoryIcon({ name: 'Букети', icon: 'gone' })).toBe('bouquet');
    expect(isCategoryIcon('toString')).toBe(false);
  });
});

describe('the pack', () => {
  it('has ids the API accepts, each once', () => {
    const ids = CATEGORY_ICONS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
  });
  it('is searched in three languages and by ear', () => {
    for (const q of ['роденден', 'rodenden', 'birth', 'ditelindje']) expect(searchCategoryIcons(q)[0]?.id).toBe('cake');
    expect(searchCategoryIcons('')).toBe(CATEGORY_ICONS);
    expect(searchCategoryIcons('qqxv')).toEqual([]);
  });
  it('draws', () => {
    const f = TestBed.createComponent(CategoryIcon);
    f.componentRef.setInput('icon', 'teddy');
    f.componentRef.setInput('size', 32);
    f.detectChanges();
    const svg = f.nativeElement.querySelector('svg') as SVGElement;
    expect(svg.getAttribute('width')).toBe('32');
    expect(svg.querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(50);
  });
});
