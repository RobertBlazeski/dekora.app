// Dates in the shop's languages. Chrome and Android ship no Macedonian or Albanian date names
// (toLocaleDateString('mk-MK') gives "Sat 26 Dec"), so both are written out here.
const NAMES: Record<string, { wd: string[]; wdLong: string[]; mon: string[]; monLong: string[] }> = {
  mk: {
    wd: ['нед', 'пон', 'вто', 'сре', 'чет', 'пет', 'саб'],
    wdLong: ['недела', 'понеделник', 'вторник', 'среда', 'четврток', 'петок', 'сабота'],
    mon: ['јан', 'фев', 'мар', 'апр', 'мај', 'јун', 'јул', 'авг', 'сеп', 'окт', 'ное', 'дек'],
    monLong: ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'],
  },
  sq: {
    wd: ['die', 'hën', 'mar', 'mër', 'enj', 'pre', 'sht'],
    wdLong: ['e diel', 'e hënë', 'e martë', 'e mërkurë', 'e enjte', 'e premte', 'e shtunë'],
    mon: ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'korr', 'gush', 'sht', 'tet', 'nën', 'dhj'],
    monLong: ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'],
  },
};

export interface DateParts {
  weekday?: 'short' | 'long';
  month?: 'short' | 'long';
  year?: boolean;
}

/** "саб, 26 дек" / "Sat 26 Dec" / "sht, 26 dhj", always with the day of the month. */
export function formatDay(d: Date | string, locale: string, o: DateParts = { weekday: 'short', month: 'short' }): string {
  const date = typeof d === 'string' ? new Date(d.length === 10 ? d + 'T12:00:00' : d) : d;
  const n = NAMES[locale];
  if (!n) {
    return date.toLocaleDateString('en-GB', {
      ...(o.weekday ? { weekday: o.weekday } : {}),
      day: 'numeric',
      month: o.month ?? 'short',
      ...(o.year ? { year: 'numeric' } : {}),
    });
  }
  const wd = o.weekday === 'long' ? n.wdLong[date.getDay()] : o.weekday === 'short' ? n.wd[date.getDay()] : '';
  const mon = (o.month === 'long' ? n.monLong : n.mon)[date.getMonth()];
  return `${wd ? wd + ', ' : ''}${date.getDate()} ${mon}${o.year ? ' ' + date.getFullYear() : ''}`;
}

export function weekdayShort(d: Date, locale: string): string {
  return NAMES[locale]?.wd[d.getDay()] ?? d.toLocaleDateString('en-GB', { weekday: 'short' });
}
export function monthShort(d: Date, locale: string): string {
  return NAMES[locale]?.mon[d.getMonth()] ?? d.toLocaleDateString('en-GB', { month: 'short' });
}
