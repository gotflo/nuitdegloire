// Fichier d'agenda (.ics) : « Ajouter a mon agenda » sur iPhone, Android, Outlook.
import { event, addressLine } from '../data/event.js';
import { calStart, calEnd, calendarTitle, calendarDetails } from '../data/calendar.js';

// Echappement et repli des lignes selon la norme iCalendar (RFC 5545).
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function fold(line) {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = '';
  for (const ch of line) {
    if (Buffer.byteLength(current + ch, 'utf8') > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = ch;
    } else current += ch;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function GET() {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vases d Honneur Chicoutimi//Nuit de Gloire//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:nuit-de-gloire-2026@vasesdhonneurchicoutimi.org',
    'DTSTAMP:20261210T120000Z',
    `DTSTART:${calStart}`,
    `DTEND:${calEnd}`,
    `SUMMARY:${esc(calendarTitle)}`,
    `DESCRIPTION:${esc(calendarDetails)}`,
    `LOCATION:${esc(`${event.place.name}, ${addressLine}`)}`,
    `GEO:${event.place.lat};${event.place.lng}`,
    'URL:https://nuitdegloire.vasesdhonneurchicoutimi.org/',
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(`Ce soir : ${event.name}, ${event.timeLabel}`)}`,
    'TRIGGER:-PT3H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
}
