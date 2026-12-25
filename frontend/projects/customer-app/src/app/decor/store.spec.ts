import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Design } from './designs';
import * as E from './engine';
import { DecorStore, begin, copy, pack, reshape, setExtra, suits, unpack } from './store';

const ana = () => begin({ occ: 'bday', kid: 'girl', age: '6', name: 'Ана', lang: 'mk' });
const b64 = (v: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('a decoration in an address', () => {
  it('comes back as it was', () => {
    const w = ana();
    reshape(w, 'arch2');
    const r = unpack(pack(w))!;
    expect(r.ask).toEqual({ ...w.ask, out: false });
    expect(r.d.base).toBe('arch2');
    expect(r.d.cols).toEqual(w.d.cols);
    expect(r.d.vin.lines).toEqual(w.d.vin.lines);
    expect(r.d.wall).toBe(w.d.wall);
  });
  it('lets no markup through', () => {
    const w = ana(), d = { base: 'arch1', cols: ['#F2A5A0'], panel: { big: { fill: '#fff"><img src=x onerror=alert(1)>', img: 'data:image/svg+xml,x' } }, vin: { lines: [{ k: 'name', t: '<script>' }] } };
    const r = unpack(b64({ a: w.ask, d }))!;
    expect(JSON.stringify(r.d)).not.toMatch(/[<>]|data:|\\"/);
    expect(r.d.panel.big.img).toBeNull();
    expect(unpack(b64({ a: w.ask, d: { ...d, cols: ['red" onload="x'] } }))).toBeNull();
    expect(unpack('%%%')).toBeNull();
  });
});
describe('drawn by hand', () => {
  const line = (n: number) => Array.from({ length: n }, (_, i) => [40 + i * 3, 420 - i * 9]);
  const drawn = (d: Design) => (E.countBalloons(d) as { list: { n: number; x: number; y: number }[] }).list.filter((b) => b.n >= 10000);
  it('keeps the balloons where they are while the line grows', () => {
    const w = ana();
    w.d.strokes.arch1 = [line(18)];
    const a = drawn(w.d).filter((b) => b.y > 330), c = copy(w);
    c.d.strokes.arch1 = [line(30)];
    const b = new Map(drawn(c.d).map((x) => [x.n, x]));
    expect(a.length).toBeGreaterThan(5);
    const moved = a.filter((x) => !b.get(x.n) || Math.hypot(b.get(x.n)!.x - x.x, b.get(x.n)!.y - x.y) > 1);
    expect(moved.length).toBeLessThan(a.length * 0.15);
    expect(drawn(c.d).length).toBeGreaterThan(drawn(w.d).length);
  });
  it('rubs out what was there, not what is drawn later', () => {
    const w = ana(), all = (E.countBalloons(w.d) as { list: unknown[] }).list.length;
    w.d.rub = { arch1: [[110, 400, 60, 0, 1]] };
    const left = (E.countBalloons(w.d) as { list: unknown[] }).list.length;
    expect(left).toBeLessThan(all);
    w.d.strokes.arch1 = [[[90, 400], [110, 400], [130, 400]]];
    expect((E.countBalloons(w.d) as { list: unknown[] }).list.length).toBeGreaterThan(left);
  });
  it('travels in a link', () => {
    const w = ana();
    w.d.strokes.arch1 = [[[40, 420, 1.6], [50, 380], [60, 340]], [[300, 100], [310, 140], [320, 180]]];
    w.d.rub = { arch1: [[110, 400, 34, 1, 1]] };
    w.d.hand = true;
    w.d.fstrokes.arch1 = [[[120, 60], [150, 50], [190, 45]]];
    const r = unpack(pack(w))!;
    expect(r.d.strokes.arch1).toEqual(w.d.strokes.arch1);
    expect(r.d.rub).toEqual(w.d.rub);
    expect(r.d.fstrokes.arch1).toEqual(w.d.fstrokes.arch1);
  });
});
describe('three ideas', () => {
  it('are three different finished decorations with the name and the number', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    const s = TestBed.inject(DecorStore);
    s.facts({ name: 'Ана', age: '6', kid: 'girl' });
    const a = s.trio(0), b = s.trio(1);
    expect(new Set([...a, ...b].map((w) => w.look + w.pal)).size).toBe(6);
    for (const w of a) {
      expect(w.d.num).toBe('6');
      expect(JSON.stringify([w.d.vin, w.d.sign, w.d.mirror])).toContain('Ана');
    }
  });
  it('recolours the scene when it is said for whom', () => {
    const s = TestBed.inject(DecorStore);
    s.occasion('first');
    const was = s.design().cols.join();
    s.facts({ kid: 'girl' });
    const girl = s.design().cols.join();
    expect(girl).not.toBe(was);
    s.facts({ kid: 'boy' });
    expect(s.design().cols.join()).not.toBe(girl);
    s.occasion('biz');
    expect(s.ask().name).toBe('');
  });
});
describe('colours', () => {
  it('never puts pink next to red', () => {
    const red = { ...ana().d, cols: ['#C8102E', '#C9A36A', '#F6F2EC'] } as Design;
    expect(suits(red, '#FFC2D1')).toBe(false);
    expect(suits(red, '#EBC2C5')).toBe(false);
    expect(suits(red, '#FFE9AE')).toBe(true);
    expect((E.WALLS as string[]).some((h) => suits(red, h))).toBe(true);
  });
  it('changes a copy, not the original', () => {
    const w = ana(), c = copy(w);
    setExtra(c, 'bow', true);
    expect(c.d.panel.big.art).toBe('sbow');
    expect(w.d.panel.big.art).toBe('plain');
  });
});
