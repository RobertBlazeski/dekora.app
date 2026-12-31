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
    expect(said('плава').colours).toEqual([17]); // „плава“ is the darker blue, „сина“ the light one; both offer the three blues
    expect(said('сина').colours).toEqual([5]);
    expect(said('сини рози').colours).toEqual([5]);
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

  it('keeps the colour that was written when the wrapping is named', () => {
    const r = s.think('за тато сини со црна замотка') as { F: { c: number[]; p: number } };
    expect(r.F.c).toEqual([5]);
    expect(s.X.papers[r.F.p][0]).toBe('Црна');
    const q = s.think('плава хартија') as { F: { p: number } };
    expect(s.X.papers[q.F.p][0]).toBe('Морнарска');
  });

  it('puts the words for the card on the card, not on the ribbon', () => {
    const r = s.think('бели рози и картичка да пишува Среќен роденден, мамо') as { I: { note?: string; say?: string } };
    expect(r.I.note).toBe('Среќен роденден, мамо');
    expect(r.I.say).toBeUndefined();
  });

  it('shortens what does not fit on the ribbon and says so', () => {
    const r = s.think('лента со натпис Среќен роденден мила моја сестричке убава') as { I: { long?: boolean; say?: string } };
    expect(r.I.long).toBe(true);
    expect(r.I.say!.length).toBeLessThanOrEqual(28);
  });
});
