// Dates in the shop's languages. Chrome and Android ship no Macedonian date names
// (toLocaleDateString('mk-MK') gives "Sat 26 Dec"), so Macedonian is written out here.
const MK_WD_SHORT = ['нед', 'пон', 'вто', 'сре', 'чет', 'пет', 'саб'];
const MK_WD_LONG = ['недела', 'понеделник', 'вторник', 'среда', 'четврток', 'петок', 'сабота'];
const MK_MON_SHORT = ['јан', 'фев', 'мар', 'апр', 'мај', 'јун', 'јул', 'авг', 'сеп', 'окт', 'ное', 'дек'];
const MK_MON_LONG = ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'];

export interface DateParts {
  weekday?: 'short' | 'long';
  month?: 'short' | 'long';
  year?: boolean;
}

const tag = (l: string) => (l === 'mk' ? 'mk-MK' : l === 'sq' ? 'sq-AL' : 'en-GB');

/** "саб, 26 дек" / "Sat 26 Dec" / "sht, 26 dhj", always with the day of the month. */
export function formatDay(d: Date | string, locale: string, o: DateParts = { weekday: 'short', month: 'short' }): string {
  const date = typeof d === 'string' ? new Date(d.length === 10 ? d + 'T12:00:00' : d) : d;
  if (locale !== 'mk') {
    return date.toLocaleDateString(tag(locale), {
      ...(o.weekday ? { weekday: o.weekday } : {}),
      day: 'numeric',
      month: o.month ?? 'short',
      ...(o.year ? { year: 'numeric' } : {}),
    });
  }
  const wd = o.weekday === 'long' ? MK_WD_LONG[date.getDay()] : o.weekday === 'short' ? MK_WD_SHORT[date.getDay()] : '';
  const mon = (o.month === 'long' ? MK_MON_LONG : MK_MON_SHORT)[date.getMonth()];
  return `${wd ? wd + ', ' : ''}${date.getDate()} ${mon}${o.year ? ' ' + date.getFullYear() : ''}`;
}

export function weekdayShort(d: Date, locale: string): string {
  return locale === 'mk' ? MK_WD_SHORT[d.getDay()] : d.toLocaleDateString(tag(locale), { weekday: 'short' });
}
export function monthShort(d: Date, locale: string): string {
  return locale === 'mk' ? MK_MON_SHORT[d.getMonth()] : d.toLocaleDateString(tag(locale), { month: 'short' });
}
