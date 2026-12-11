// Données structurées schema.org (résultats enrichis Google pour un événement).
import { event } from './event.js';

const SITE = 'https://nuitdegloire.vasesdhonneurchicoutimi.org';
const MAIN = 'https://vasesdhonneurchicoutimi.org';

export const churchRef = {
  '@type': 'Church',
  '@id': `${MAIN}/#eglise`,
  name: event.host,
  url: `${MAIN}/`,
  telephone: '+1-438-350-3229',
  email: event.email,
  address: {
    '@type': 'PostalAddress',
    streetAddress: event.place.streetSchema,
    addressLocality: event.place.locality,
    addressRegion: event.place.region,
    postalCode: event.place.postalCode,
    addressCountry: event.place.country,
  },
};

export function eventJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    '@id': `${SITE}/#evenement`,
    name: `${event.name} à Chicoutimi`,
    alternateName: ['Nuit de Gloire Chicoutimi', 'Veillée du 31 décembre, Vases d\'Honneur Chicoutimi'],
    description:
      "Veillée de louange et de prière pour passer de 2026 à 2027 avec Dieu, à l'Église Vases d'Honneur Chicoutimi. Accueil dès 21 h le 31 décembre. Entrée libre, sans billet ni inscription.",
    startDate: event.start,
    // même fin que le bloc d'agenda (calendar.js) ; à ajuster quand l'heure de fin sera annoncée
    endDate: '2027-01-01T01:00:00-05:00',
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    isAccessibleForFree: true,
    inLanguage: 'fr-CA',
    image: [`${SITE}/img/partage-nuit-de-gloire-v4.jpg`, `${SITE}/img/assemblee-danse-1800.webp`],
    url: `${SITE}/`,
    location: {
      '@type': 'Place',
      name: event.place.name,
      address: churchRef.address,
      geo: { '@type': 'GeoCoordinates', latitude: event.place.lat, longitude: event.place.lng },
    },
    organizer: churchRef,
    performer: churchRef,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'CAD',
      availability: 'https://schema.org/InStock',
      url: `${SITE}/infos-pratiques`,
      validFrom: '2026-12-01T00:00:00-05:00',
    },
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE}/#site`,
    name: 'Nuit de Gloire Chicoutimi',
    url: `${SITE}/`,
    inLanguage: 'fr-CA',
    publisher: { '@id': `${MAIN}/#eglise` },
  };
}

export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Accueil', path: '/' }, ...items].map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: `${SITE}${it.path}`,
    })),
  };
}

export function faqJsonLd(qa) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: qa.map(({ q, texte }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: texte },
    })),
  };
}
