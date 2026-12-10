import { event, addressLine } from './event.js';

// Bloc d'agenda : 21 h a 1 h (heure de Chicoutimi), en UTC pour tous les agendas.
const toUtc = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
export const calStart = toUtc(event.start);
export const calEnd = toUtc('2027-01-01T01:00:00-05:00');

const title = `${event.name} à Chicoutimi`;
const details = `Veillée de louange et de prière pour entrer en 2027 avec Dieu. ${event.doorsLabel}. ${event.entry}. Infos : https://nuitdegloire.vasesdhonneurchicoutimi.org`;

export const calendarTitle = title;
export const calendarDetails = details;

export const googleCalendarUrl =
  'https://calendar.google.com/calendar/render?action=TEMPLATE'
  + `&text=${encodeURIComponent(title)}`
  + `&dates=${calStart}/${calEnd}`
  + `&details=${encodeURIComponent(details)}`
  + `&location=${encodeURIComponent(addressLine)}`;

export const outlookCalendarUrl =
  'https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent'
  + `&subject=${encodeURIComponent(title)}`
  + `&startdt=${encodeURIComponent(new Date(event.start).toISOString())}`
  + `&enddt=${encodeURIComponent(new Date('2027-01-01T01:00:00-05:00').toISOString())}`
  + `&body=${encodeURIComponent(details)}`
  + `&location=${encodeURIComponent(addressLine)}`;
