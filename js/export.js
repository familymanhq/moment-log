// Pure builders for the downloadable files.

import { serialize } from './format.js';

export function allAsMarkdown(moments) {
  return [...moments]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((m) => `<!-- ${m.id} -->\n${serialize(m)}`)
    .join('\n');
}

export const allAsJson = (moments) =>
  JSON.stringify(moments.map(({ pending, extra, ...m }) => m), null, 2);

// A daily calendar event with an alert, so the phone does the reminding.
export function reminderIcs({ time, url, start }) {
  const day = start.replace(/-/g, '');
  const at = time.replace(':', '') + '00';
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moment Log//EN',
    'BEGIN:VEVENT', 'UID:daily-reminder@moment-log', `DTSTAMP:${day}T000000Z`,
    `DTSTART:${day}T${at}`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
    'SUMMARY:What was today\'s moment?',
    `DESCRIPTION:${esc(url)}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:What was today\'s moment?', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
