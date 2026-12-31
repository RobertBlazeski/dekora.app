import { withLocale } from './locale.guard';

describe('An address without a language', () => {
  it('keeps where it was going', () => {
    expect(withLocale('/bouquets', 'bouquets')).toBe('/mk/bouquets');
    expect(withLocale('/shop?type=Кутии', 'shop')).toBe('/mk/shop?type=Кутии');
    expect(withLocale('/product/srce', 'product')).toBe('/mk/product/srce');
    expect(withLocale('/p/srce?size=Мал', 'p')).toBe('/mk/product/srce?size=Мал');
    expect(withLocale('/fr/shop', 'fr')).toBe('/mk/shop');
    expect(withLocale('/al/bouquets', 'al')).toBe('/sq/bouquets');
  });
});
