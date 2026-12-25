import { TestBed } from '@angular/core/testing';
import { icsOf } from './calendar';
import { accusative, fill } from './texts';
import { PeopleService, daysTo, nextDate, whoIn } from './people.service';
import { cardIdeas, ribbonIdeas } from './words';

describe('Who the gift is for', () => {
  beforeEach(() => localStorage.clear());

  it('remembers a name, picks it again instead of adding it twice, and forgets it when asked', () => {
    const s = TestBed.inject(PeopleService);
    s.nameIt('  Ана ', 'gf');
    expect(s.name()).toBe('Ана');
    s.choose(null);
    s.nameIt('ана');
    expect(s.all().length).toBe(1);
    expect(s.current()?.rel).toBe('gf');
    s.remove(s.current()!.id);
    expect(s.name()).toBe('');
    expect(s.all()).toEqual([]);
  });

  it('counts to the next date, this year or the next', () => {
    const from = new Date(2026, 11, 25);
    expect(nextDate(9, 1, from).getFullYear()).toBe(2027);
    expect(daysTo(nextDate(9, 1, from), from)).toBe(15);
    expect(daysTo(nextDate(25, 12, from), from)).toBe(0);
  });
});

describe('Words', () => {
  it('fit on the ribbon in every language, the name first', () => {
    for (const l of ['mk', 'en', 'sq'])
      for (const r of ['gf', 'wife', 'mom', 'friend', 'sis', 'kid', 'him', 'other', null] as const) {
        const w = ribbonIdeas(l, 'Александра', r, 28);
        expect(w[0]).toBe('Александра');
        expect(w.every((x) => x.length <= 28)).toBe(true);
        expect(cardIdeas(l, r).length).toBeGreaterThan(2);
      }
  });
});


describe('Reading and writing names', () => {
  it('knows who a search is about', () => {
    expect(whoIn('подарок за сопруга')).toEqual({ rel: 'wife', rest: '' });
    expect(whoIn('црвени рози за мама')).toEqual({ rel: 'mom', rest: 'црвени рози' });
    expect(whoIn('gift for my girlfriend')).toEqual({ rel: 'gf', rest: '' });
    expect(whoIn('dhuratë për motrën')).toEqual({ rel: 'sis', rest: '' });
    expect(whoIn('црвено мече')).toEqual({ rel: null, rest: 'црвено мече' });
  });
  it('writes Albanian names after "për" as people say them, and leaves the rest alone', () => {
    expect(['Blerta', 'Erion', 'Besnik', 'Drite', 'Maria', 'Ана', 'Ana Marija'].map(accusative)).toEqual(['Blertën', 'Erionin', 'Besnikun', 'Driten', 'Maria', 'Ана', 'Ana Marija']);
    expect(fill('Dhurata për {name+} ({name})', { name: 'Arta' })).toBe('Dhurata për Artën (Arta)');
  });
});

describe('A day in the phone calendar', () => {
  it('comes every year, with a nudge ten days before, and keeps odd names harmless', () => {
    const s = icsOf({ title: 'Роденденот на Ана; x', note: 'n', day: 9, month: 1, url: 'https://dekora.mk' }, new Date(2026, 11, 25));
    expect(s).toContain('DTSTART;VALUE=DATE:20270109');
    expect(s).toContain('DTEND;VALUE=DATE:20270110');
    expect(s).toContain('RRULE:FREQ=YEARLY');
    expect(s).toContain('TRIGGER:-P10D');
    expect(s).toContain('SUMMARY:Роденденот на Ана\\; x');
  });
});
