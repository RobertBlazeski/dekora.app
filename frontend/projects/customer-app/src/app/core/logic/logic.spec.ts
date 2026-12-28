import { fitsIn, fitsPrice, pricesOf, boxCells, boxRadii, recount, resettle, sizeNote, startSize, isHoliday, orthodoxEaster, combos, sizeName, isFlowers, namesSweets, formatMkPhone, matchCity, Category, ProductListItem, arrival, bagPlan, belongs, bestNext, dayKind, distance, fold, isoDay, kindOf, makesIt, namesTeddy, orderBy, recommend, searchCatalogue, setFit, toneFit, toneReason, upgrades, whyTogether,
} from '@dekora/shared';
import fixture from './catalogue.fixture.json';

const all = fixture.products as unknown as ProductListItem[];
const cats = fixture.categories as unknown as Category[];
const by = (slug: string) => all.find((p) => p.slug === slug)!;
const find = (q: string) => searchCatalogue(q, all, cats);
const slugs = (q: string) => find(q).items.map((p) => p.slug);

describe('fold', () => {
  it('meets Cyrillic, Latin and by-ear spelling', () => {
    expect(fold('Мече')).toBe(fold('meche'));
    expect(fold('фереро')).toBe(fold('Ferrero'));
    expect(fold('рафаело')).toBe(fold('Raffaello'));
    expect(fold('Стич')).toBe(fold('stitch'));
    expect(fold('buqetë')).toBe('bukete');
    expect(distance('bukte', 'buket')).toBe(1);
    expect(distance('abc', 'xyz', 1)).toBe(2);
  });
});

describe('search', () => {
  it('finds brands however they are typed', () => {
    for (const q of ['фереро', 'ferrero', 'Фереро Роше']) expect(slugs(q)).toEqual(['srce-so-ferrero-rocher']);
    expect(find('рафаело').items.length).toBe(find('raffaello').items.length);
    expect(find('стич').items.length).toBeGreaterThan(0);
  });
  it('gives the same teddies for мече, mece and meche', () => {
    const a = slugs('мече').sort();
    expect(a.length).toBeGreaterThan(10);
    expect(slugs('mece').sort()).toEqual(a);
    expect(slugs('meche').sort()).toEqual(a);
  });
  it('understands colour, kind and price', () => {
    const r = find('црвено мече до 2000');
    expect(r.understood).toEqual({ tone: 'red', kind: 'bear', max: 2000 });
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.items.every((p) => p.lowestPrice <= 2000 && p.colorFamily !== 'pink')).toBe(true);
    expect(namesTeddy(r.items[0])).toBe(true);
    expect(find('crveno mece').items[0].colorFamily).toBe('red');
    expect(find('od 1000 do 2000').items.length).toBeGreaterThanOrEqual(0);
    expect(find('1000-1500').items.every((p) => p.lowestPrice >= 1000 && p.lowestPrice <= 1500)).toBe(true);
  });
  it('reads a slip as the closest word', () => {
    const r = find('букте');
    expect(r.corrected).toBe('букет');
    expect(r.items.some((p) => kindOf(p) === 'bouquet')).toBe(true);
    expect(find('ferreor').items[0]?.slug).toBe('srce-so-ferrero-rocher');
  });
  it("finds Women's Day for мајка and mama", () => {
    const n = all.filter((p) => p.categories.includes('Денот на жената')).length;
    expect(find('мајка').items.length).toBe(n);
    expect(find('mama').items.length).toBe(n);
  });
  it('says when nothing has every word, and never invents', () => {
    const r = find('букет зелен');
    expect(r.close || r.items.length === 0).toBe(true);
    expect(find('qwxzv').items).toEqual([]);
  });
  it('is the same every time', () => expect(slugs('рози')).toEqual(slugs('рози')));
});

describe('harmony', () => {
  it('never puts pink with red', () => {
    expect(toneFit('pink', 'red')).toBe(0);
    expect(toneFit('red', 'pink')).toBe(0);
    expect(setFit(['red', 'cream', 'pink'])).toBe(0);
    expect(toneFit('red', 'red')).toBe(3);
    expect(toneReason('red', 'cream')).toBe('calm');
    expect(toneReason('pink', 'red')).toBeNull();
  });
});

describe('matching', () => {
  const ctx = { freeOver: 3000, season: 'Ден на вљубените', occasions: cats.filter((c) => !c.isProductType).map((c) => c.name) };
  it('offers a teddy that suits a red bouquet, with a true reason', () => {
    const b = by('buket-srce');
    const m = bestNext([b], all, { ...ctx, subtotal: b.lowestPrice });
    expect(m.length).toBe(3);
    expect(m.every((x) => toneFit(b.colorFamily, x.item.colorFamily) > 0 && belongs(b, x.item) && x.why.length > 0)).toBe(true);
    expect(kindOf(m[0].item)).toBe('bear');
  });
  it('never teddy to teddy, flowers to flowers or pink to red, whatever is in the bag', () => {
    for (const p of all.filter((x) => !x.soldOut)) {
      for (const m of bestNext([p], all, { ...ctx, subtotal: p.lowestPrice }, 6)) {
        expect(belongs(p, m.item)).toBe(true);
        expect([p.colorFamily, m.item.colorFamily].sort().join()).not.toBe('pink,red');
        expect(m.closesDelivery).toBe(p.lowestPrice < 3000 && p.lowestPrice + m.item.lowestPrice >= 3000);
      }
    }
  });
  it('says free delivery only when it really is', () => {
    const bag = [by('srce-kutija-so-fioka-raffaello')];
    const m = bestNext(bag, all, { ...ctx, subtotal: 2600 }, 5);
    for (const x of m) expect(x.why.includes('delivery')).toBe(2600 + x.item.lowestPrice >= 3000);
  });
  it("every ready-made set the owner put together passes the colour rule", () => {
    for (const [a, b] of [['buket-srce', 'meche-crveno-40cm'], ['buket-srce-od-satenski-rozi', 'meche-40cm'], ['ogromno-crveno-meche-1-6m', 'mini-buket-vo-kutija'], ['golemo-roze-meche-1m', 'buket-srce-od-satenski-rozi'], ['kralski-buket-so-kruna', 'kafeno-meche-40cm'], ['buket-so-shminka', 'golemo-roze-meche-1m'], ['buket-so-hello-kitty', 'roze-meche-40cm'], ['golemo-meche-1m-2', 'plavo-meche-40cm']])
      expect(toneFit(by(a).colorFamily, by(b).colorFamily)).toBeGreaterThan(0);
  });
  it('with flowers and a teddy already in, offers the bigger teddy of the same colour', () => {
    const bag = [by('buket-srce-od-satenski-rozi'), by('roze-meche-40cm')];
    expect(bestNext(bag, all, { ...ctx, subtotal: 2000 })).toEqual([]);
    const u = upgrades(bag, all, { subtotal: 2000, freeOver: 3000 });
    expect(u[0].to.slug).toBe('golemo-roze-meche-1m');
    expect(u[0].extra).toBe(1250);
    expect(u[0].closesDelivery).toBe(true);
  });
  it('explains a pair', () => {
    expect(whyTogether(by('buket-srce'), by('meche-crveno-40cm'))).toEqual(['same', 'bear']);
    expect(whyTogether(by('buket-srce'), by('meche-krem-40cm'))).toEqual(['calm', 'bear']);
  });
});

describe('ranking', () => {
  const occasions = cats.filter((c) => !c.isProductType).map((c) => c.name);
  it('keeps everything, pins first, sold out last', () => {
    const pins = [by('buket-happy-birthday').id, by('kralski-buket-so-kruna').id];
    const list = all.map((p, i) => (i === 3 ? { ...p, soldOut: true } : p));
    const r = recommend(list, { pins, occasions });
    expect(r.length).toBe(all.length);
    expect(new Set(r.map((p) => p.id)).size).toBe(all.length);
    expect(r[0].id).toBe(pins[0]);
    expect(r.at(-1)!.soldOut).toBe(true);
  });
  it('shows variety and value early', () => {
    const r = recommend(all, { pins: [], occasions, season: 'Ден на вљубените' });
    const first = r.slice(0, 8);
    expect(new Set(first.map(kindOf)).size).toBeGreaterThanOrEqual(3);
    for (let i = 2; i < 12; i++) expect(new Set([r[i], r[i - 1], r[i - 2]].map(kindOf)).size).toBeGreaterThan(1);
    expect(first.filter((p) => p.lowestPrice < 600).length).toBeLessThanOrEqual(1);
  });
  it('opens an occasion with the gift made for it', () => {
    const list = all.filter((p) => p.categories.includes('Роденден'));
    expect(recommend(list, { pins: [], occasion: 'Роденден', occasionAlso: ['Birthday', 'Ditëlindje'], occasions })[0].slug).toBe('buket-happy-birthday');
  });
});

describe('dates', () => {
  const r = { weekdays: ['home', 'home', 'home', 'home', 'home', 'office'] as const, closed: [] as string[] };
  it('never lands on a Sunday or an office Saturday', () => {
    for (let i = 0; i < 400; i++) {
      const a = arrival(new Date(2026, 11, 1 + i), r);
      expect(dayKind(a.from, r)).toBe('home');
      expect(dayKind(a.to, r)).toBe('home');
      expect(+a.to).toBeGreaterThanOrEqual(+a.from);
    }
  });
  it('skips closed dates only when the owner entered them', () => {
    expect(isoDay(arrival(new Date(2026, 11, 24), r).from)).toBe('2026-12-28');
    expect(isoDay(arrival(new Date(2026, 11, 24), { ...r, closed: ['2026-12-28'] }).from)).toBe('2026-12-29');
  });
  it('knows the last sure day to order', () => {
    const v = new Date(2027, 1, 14), today = new Date(2026, 11, 24);
    const last = orderBy(v, today, r)!;
    expect(+arrival(last, r).to).toBeLessThanOrEqual(+new Date(2027, 1, 14, 12));
    expect(+arrival(new Date(+last + 864e5), r).to).toBeGreaterThan(+new Date(2027, 1, 14, 12) - 1);
    expect(orderBy(v, new Date(2027, 1, 12), r)).toBeNull();
    expect(makesIt(v, new Date(2027, 1, 12), r)).toBe('ask');
    expect(makesIt(v, today, r)).toBe('sure');
  });
});

describe('places and phones', () => {
  const cities = ['Скопје', 'Битола', 'Гостивар', 'Тетово', 'Куманово', 'Штип', 'Струмица', 'Струга', 'Крива Паланка', 'Македонски Брод'].map((name) => ({ name }));
  it('finds the city in any script, and with a slip', () => {
    for (const q of ['Скопје', 'skopje', 'Skopj', 'скопје ', 'SKOPJE']) expect(matchCity(q, cities)[0]?.name).toBe('Скопје');
    expect(matchCity('stip', cities)[0].name).toBe('Штип');
    expect(matchCity('bitolla', cities)[0].name).toBe('Битола');
    expect(matchCity('kumanvo', cities)[0].name).toBe('Куманово');
    expect(matchCity('brod', cities)[0].name).toBe('Македонски Брод');
    expect(matchCity('xyzq', cities)).toEqual([]);
  });
  it('writes phones the way people read them', () => {
    expect(formatMkPhone('070123456')).toBe('070 123 456');
    expect(formatMkPhone('+38970123456')).toBe('+389 70 123 456');
    expect(formatMkPhone('070')).toBe('070');
    expect(formatMkPhone('')).toBe('');
  });
});

describe('bag', () => {
  const rules = { freeOver: 3000, fee: 170, coinsPer100: 10, coinValue: 0.5, coinsMin: 300 };
  it('counts like the API', () => {
    expect(bagPlan(1450, rules)).toMatchObject({ fee: 170, total: 1620, earn: 145, earnWorth: 72, coinsForDelivery: 340, left: 1550 });
    expect(bagPlan(3000, rules)).toMatchObject({ fee: 0, total: 3000, left: null });
    expect(bagPlan(1450, rules, { pickup: true })).toMatchObject({ fee: 0, total: 1450, left: null });
    expect(bagPlan(1450, rules, { coins: 300 })).toMatchObject({ coinsOff: 150, total: 1500 });
    expect(bagPlan(1450, rules, { coins: 200 })).toMatchObject({ coinsOff: 0, total: 1620 });
  });
});

describe('sizeName', () => {
  it('speaks the visitor\'s language and leaves the rest alone', () => {
    expect(sizeName('en', 'Среден')).toBe('Medium');
    expect(sizeName('sq', '51 рози')).toBe('51 trëndafila');
    expect(sizeName('mk', 'Среден')).toBe('Среден');
    expect(sizeName('en', 'XL')).toBe('XL');
  });
});

describe('combos', () => {
  const wish = (q: string) => { const u = find(q).understood; return combos(all, { max: u.max, min: u.min, occasion: u.occasion }); };
  it('stay in the budget and come close to it', () => {
    const l = wish('роденден до 2000 ден');
    expect(l.length).toBeGreaterThan(3);
    for (const c of l) {
      expect(c.total).toBeLessThanOrEqual(2000);
      expect(c.total).toBeGreaterThan(1000);
      expect(c.total).toBe(c.items.reduce((n, p) => n + p.lowestPrice, 0));
      expect(c.items.every((p) => p.categories.includes('Роденден') && !p.soldOut)).toBe(true);
    }
  });
  it('never put pink with red or a teddy with a teddy, and start from different gifts', () => {
    const l = combos(all, {}, 12);
    for (const c of l) {
      expect(setFit(c.items.map((p) => p.colorFamily))).toBeGreaterThan(0);
      expect(c.items.filter((p) => kindOf(p) === 'bear').length).toBeLessThan(2);
    }
    expect(new Set(l.map((c) => c.items[0].id)).size).toBe(l.length);
  });
  it('are about what was asked for', () => {
    const red = find('црвени рози').items, l = combos(all, { max: 2500, about: red });
    expect(l.length).toBeGreaterThan(0);
    expect(l.every((c) => red.includes(c.items[0]))).toBe(true);
    expect(combos(all, { max: 300 })).toEqual([]);
  });
  it('what is a little over the budget is kept apart', () => {
    const r = find('букет до 1000');
    expect(r.items.every((p) => p.lowestPrice <= 1000)).toBe(true);
    expect(r.over.length).toBeGreaterThan(0);
    expect(r.over.every((x) => x.price > 1000 && x.price <= 1200)).toBe(true);
    expect(find('букет').over).toEqual([]);
  });
  it('use every size of a gift, not only the smallest', () => {
    const sized = all.map((p) => (p.slug === 'kralski-buket-so-kruna' ? { ...p, sizes: [{ name: 'Мал', price: p.lowestPrice }, { name: 'Среден', price: 1700, roseCount: 25, note: '25' }, { name: 'Голем', price: 2250 }] } : p));
    const crown = sized.find((p) => p.slug === 'kralski-buket-so-kruna')!, at = (max: number) => combos(sized, { max, about: [crown] })[0];
    expect(at(2400).sizes[0]).toBe('Среден');
    expect(at(3000).sizes[0]).toBe('Голем');
    for (const max of [1700, 2400, 3000]) {
      const c = at(max);
      expect(c.total).toBeLessThanOrEqual(max);
      expect(c.total).toBe(c.items.reduce((n, p, i) => n + (p.sizes?.find((s) => s.name === c.sizes[i])?.price ?? p.lowestPrice), 0));
    }
    expect(startSize(crown)?.name).toBe('Среден');
    expect(sizeNote(crown.sizes![1], 'en')).toBe('25 roses');
  });
  it('"комплет" is read, not searched for', () => {
    expect(find('комплет до 2000').understood).toEqual({ max: 2000, combo: true });
    expect(find('комплет').items.length).toBe(all.length);
  });
});

describe('holidays', () => {
  it('knows the state and the church ones, Easter included', () => {
    expect(isoDay(orthodoxEaster(2026))).toBe('2026-04-12');
    expect(isoDay(orthodoxEaster(2027))).toBe('2027-05-02');
    expect(isoDay(orthodoxEaster(2028))).toBe('2028-04-16');
    for (const d of ['2027-01-01', '2027-01-06', '2027-01-07', '2027-01-19', '2027-04-30', '2027-05-03', '2027-05-24', '2027-06-18', '2027-12-08', '2026-10-12']) expect(isHoliday(new Date(d + 'T12:00')), d).toBe(true);
    for (const d of ['2026-12-28', '2027-02-12', '2027-05-04']) expect(isHoliday(new Date(d + 'T12:00')), d).toBe(false);
    expect(dayKind(new Date(2027, 0, 7), {})).toBe('none');
  });
});

describe('the drawing of a box', () => {
  const L = { shape: 'heart', sweet: 'ferrero', pattern: 'half', flip: false } as const;
  const count = (c: readonly (readonly [number, number, 0 | 1])[]) => [c.filter((x) => !x[2]).length, c.filter((x) => x[2]).length];
  it('draws exactly the numbers, in every shape and layout', () => {
    for (const shape of ['heart', 'round'] as const)
      for (const pattern of ['half', 'diagonal', 'rows', 'middle', 'band', 'mixed'] as const)
        for (const [r, s] of [[5, 9], [7, 13], [21, 0], [0, 12], [1, 1], [50, 100]]) expect(count(boxCells({ ...L, shape, pattern }, r, s)), `${shape} ${pattern} ${r}+${s}`).toEqual([r, s]);
  });
  it('is the same every time, and nothing lies on top of another', () => {
    const c = boxCells(L, 7, 13), [a, b] = boxRadii(L, c);
    expect(boxCells({ ...L }, 7, 13)).toEqual(c);
    c.forEach((p, i) => c.forEach((q, j) => { if (j > i) expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(((p[2] ? b : a) + (q[2] ? b : a)) * 0.6); }));
  });
  it('puts chocolates in the middle or around', () => {
    const far = (c: ReturnType<typeof boxCells>, t: 0 | 1) => { const l = c.filter((x) => x[2] === t); return l.reduce((n, x) => n + Math.hypot(x[0], x[1]), 0) / l.length; };
    const mid = boxCells({ ...L, shape: 'round', pattern: 'middle' }, 9, 12), out = boxCells({ ...L, shape: 'round', pattern: 'middle', flip: true }, 9, 12);
    expect(far(mid, 1)).toBeLessThan(far(mid, 0));
    expect(far(out, 0)).toBeLessThan(far(out, 1));
  });
  it('follows a design made by hand', () => {
    const c = boxCells(L, 7, 12), t = resettle(L, c.map((x, i) => (i ? x : [x[0], x[1], 1])));
    expect(count(t)).toEqual([6, 13]);
    expect(count(recount(L, t, 9, 10))).toEqual([9, 10]);
  });
});

describe('price fits by any size', () => {
  // The bouquets as they were on 27 Dec 2026: [slug, prices of its sizes].
  const D: [string, number[]][] = [['srce', [1450]], ['kruna', [1250, 1700, 2250]], ['saten', [1450]], ['peperutka', [1170, 1700, 2250]], ['shminka', [2350]], ['stitch', [1500]], ['sto', [3600, 5850]], ['valentajn', [1170, 1580, 2250]], ['balea', [1350]], ['meche', [1170, 1700]], ['foto', [1350]], ['kinder', [720]], ['kitty', [900]], ['edna', [500]], ['mini', [230]], ['mbm', [500]], ['mbk', [500]], ['pink', [500]], ['mal', [650, 850]]];
  const L = D.map(([slug, v]) => ({ slug, lowestPrice: Math.min(...v), sizes: v.length > 1 ? v.map((price, i) => ({ name: 'S' + i, price })) : null }));
  const band = (min: number, max: number) => L.filter((p) => fitsPrice(p, min, max)).map((p) => p.slug);
  it('над 2.500, 1.000 – 2.500 and до 1.000 give the bouquets they should', () => {
    expect(band(2500.01, Infinity)).toEqual(['sto']);
    expect(band(1000, 2500)).toEqual(['srce', 'kruna', 'saten', 'peperutka', 'shminka', 'stitch', 'valentajn', 'balea', 'meche', 'foto']);
    expect(band(0, 999.99)).toEqual(['kinder', 'kitty', 'edna', 'mini', 'mbm', 'mbk', 'pink', 'mal']);
  });
  it('a bouquet with 1.170, 1.700 and 2.250 is found with 2.000 to spend, in the size that fits', () => {
    const p = L.find((x) => x.slug === 'peperutka')!;
    expect(fitsPrice(p, 1800, 2000)).toBe(false);
    expect(fitsIn(p, 1500, 2000).map((x) => x.price)).toEqual([1700]);
    expect(fitsIn(p, 1000, 2500).map((x) => x.price)).toEqual([1170, 1700, 2250]);
    expect(pricesOf(L.find((x) => x.slug === 'srce')!)).toEqual([1450]);
  });
});
