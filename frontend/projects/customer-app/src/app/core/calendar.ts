/** A yearly day in the phone's own calendar, with a nudge ten days before. Made on the device: no name leaves it. */
export interface CalendarDay { title: string; note: string; day: number; month: number; url: string }

export function icsOf(d: CalendarDay, now = new Date()): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  const text = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/([\\;,])/g, '\\$1');
  const y = new Date(now.getFullYear(), d.month - 1, d.day) < new Date(now.getFullYear(), now.getMonth(), now.getDate()) ? now.getFullYear() + 1 : now.getFullYear();
  const next = new Date(y, d.month - 1, d.day + 1);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dekora//dekora.mk//MK', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${y}${p(d.month)}${p(d.day)}-${Math.random().toString(36).slice(2, 10)}@dekora.mk`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${y}${p(d.month)}${p(d.day)}`, `DTEND;VALUE=DATE:${next.getFullYear()}${p(next.getMonth() + 1)}${p(next.getDate())}`,
    'RRULE:FREQ=YEARLY', `SUMMARY:${text(d.title)}`, `DESCRIPTION:${text(d.note + ' ' + d.url)}`, `URL:${d.url}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P10D', `DESCRIPTION:${text(d.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
/** Opens the "add to calendar" of the phone. */
export function toCalendar(d: CalendarDay): void {
  const u = URL.createObjectURL(new Blob([icsOf(d)], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
  a.href = u;
  a.download = 'dekora.ics';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
