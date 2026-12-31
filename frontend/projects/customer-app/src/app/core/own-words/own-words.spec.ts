import { makeSostavi } from '../../../../../../shared/bouquet/own-bouquet';
import { OWN_TEXTS } from '../../../../../../shared/bouquet/own-texts';
import settings from './settings.json';
import cases from './cases.json';

// The bouquet builder reads what people write („101 црвена роза срце со име Ана од гипсофила“).
// These sentences were checked by hand with the owner; a change that reads one of them differently
// shows here. When a change is meant, update cases.json on purpose.
type Said = { n: number; colours: number[]; shape: string; flowers?: string; ribbon?: string; blues?: boolean };

describe('The bouquet builder understands words', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  g['Path2D'] ??= class {
    addPath(): void {}
  };
  const s = makeSostavi({
    fm: (n: number) => `${n} ден`,
    nb: (n: number) => String(n),
    rz: (n: number) => `${n} рози`,
    lang: () => 'mk',
    texts: OWN_TEXTS,
    teddies: {},
    teddy: () => null,
    src: () => '',
    person: () => ({ r: '', n: '' }),
    fees: () => ({ ribbon: 0, card: 0 }),
    orderBy: () => new Date(),
    DV: () => [],
    put: () => {},
    show: () => {},
  });
  s.configure(settings);

  const said = (t: string): Said => {
    const r = s.think(t) as { I: { blue?: boolean }; F: { n: number; c: number[]; sh: string; lt?: { t: string }; tx?: { t: string } } };
    return {
      n: r.F.n,
      colours: r.F.c,
      shape: r.F.sh,
      ...(r.F.lt ? { flowers: r.F.lt.t } : {}),
      ...(r.F.tx ? { ribbon: r.F.tx.t } : {}),
      ...(r.I.blue ? { blues: true } : {}),
    };
  };

  for (const [t, want] of cases as [string, Said][]) it(t, () => expect(said(t)).toEqual(want));

  it('reads the ones the owner named', () => {
    expect(said('плава').colours).toEqual([17]); // royal blue, with the three blues to choose from
    expect(said('темна плава').colours).toEqual([18]);
    expect(said('светло плава').colours).toEqual([5]);
    expect(said('101 црвена роза срце со име Ана од гипсофила').flowers).toBe('Ана');
    expect(said('101 роза со буква М').flowers).toBe('М');
    expect(said('лента со текст Среќен роденден').ribbon).toBe('Среќен роденден');
    expect(said('напиши Те сакам на лента').ribbon).toBe('Те сакам');
    expect(said('за другар').ribbon).toBeUndefined();
    expect(said('за женско бебе').ribbon).toBe('Добредојде, бебе');
    expect(said('без лента црвени')).toMatchObject({ colours: [0] });
    expect(said('plavi ruze zlatna hartija 35').n).toBe(35);
  });
});
