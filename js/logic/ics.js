import { nextOccurrence, addDays } from './dates.js';

const escape = (s) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
const compact = (d) => d.replaceAll('-', '');

export function buildIcs(title, month, day, today) {
  const start = nextOccurrence(month, day, today);
  const event = (summary, triggers) => ['BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}`, `DTSTAMP:${compact(today)}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(start)}`, `DTEND;VALUE=DATE:${compact(addDays(start, 1))}`,
    'RRULE:FREQ=YEARLY', `SUMMARY:${escape(summary)}`,
    ...triggers.flatMap((t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(summary)}`, `TRIGGER:${t}`, 'END:VALARM']),
    'END:VEVENT'];
  // iPhone keeps only two alerts per event: 14 and 3 days before on one, the day itself on another (09:00).
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kiroku//JA',
    ...event(title, ['-P13DT15H', '-P2DT15H']), ...event(`${title}（当日）`, ['PT9H']), 'END:VCALENDAR', ''].join('\r\n');
}
