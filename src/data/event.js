// Toutes les informations de la soirée, en un seul endroit.
// Une date, une adresse ou un lien qui change : on le modifie ici, puis on relance le build.

export const event = {
  name: 'Nuit de Gloire 26-27',
  shortName: 'Nuit de Gloire',
  edition: '26-27',
  season: 'La Traversée',
  city: 'Chicoutimi',

  // Heure locale de Chicoutimi (heure normale de l'Est en décembre : UTC-5).
  start: '2026-12-31T21:00:00-05:00',
  // Fin de la page « à venir » : après cette heure, le site parle de la soirée au passé.
  after: '2027-01-01T04:00:00-05:00',

  dateLabel: 'Jeudi 31 décembre 2026',
  dateShort: '31 décembre',
  timeLabel: 'à partir de 21 h',
  doorsLabel: 'Accueil dès 21 h',
  entry: 'Entrée libre, sans billet ni inscription',

  host: "Église Vases d'Honneur Chicoutimi",
  hostAlt: "Assemblée Plénitude d'Amour",
  pastor: 'Pasteur Abraham Andebi',
  pastorRole: 'Pasteur résident',
  // devise de l'église, telle qu'elle figure sur vasesdhonneurchicoutimi.org
  tagline: "Partager l'amour du Christ pour changer le monde",
  // le reste de l'année : horaires donnés par l'équipe le 10 décembre 2026,
  // les mêmes que sur la page d'accueil de vasesdhonneurchicoutimi.org
  semaine: [
    { jour: 'Le dimanche', heure: '8 h 45', quoi: "Temps de prière et d'intercession" },
    { jour: 'Le dimanche', heure: '9 h 30', quoi: 'Culte de contemplation et de célébration' },
    { jour: 'Le mercredi', heure: '18 h 45', quoi: "Mercredi de l'intercession, jusqu'à 20 h 30" },
    { jour: 'Le samedi', heure: '18 h 30', quoi: "Samedi des miracles, jusqu'à 20 h 30" },
  ],

  place: {
    name: "Église Vases d'Honneur Chicoutimi",
    street: '70, rue Racine Est',
    streetSchema: '70 Rue Racine Est',
    locality: 'Chicoutimi',
    city: 'Saguenay',
    region: 'QC',
    postalCode: 'G7H 1P6',
    country: 'CA',
    lat: 48.42780,
    lng: -71.06618,
  },

  phone: '(438) 350-3229',
  phoneHref: 'tel:+14383503229',
  email: 'contact@evhca.com',

  links: {
    main: 'https://vasesdhonneurchicoutimi.org/',
    // la page du site de la Nuit de Gloire, qui renvoie à la politique de l'église pour le reste
    privacy: '/confidentialite',
    privacyEglise: 'https://vasesdhonneurchicoutimi.org/confidentialite',
    facebook: 'https://www.facebook.com/vasesdhonneurchicoutimi/',
    instagram: 'https://www.instagram.com/vasesdhonneurchicoutimi',
    youtube: 'https://www.youtube.com/@vasesdhonneurchicoutimi',
    maps: 'https://www.google.com/maps/search/?api=1&query=70+Rue+Racine+Est%2C+Chicoutimi%2C+QC+G7H+1P6',
    directions: 'https://www.google.com/maps/dir/?api=1&destination=70+Rue+Racine+Est%2C+Chicoutimi%2C+QC+G7H+1P6',
    apple: 'https://maps.apple.com/?daddr=70+Rue+Racine+Est,+Chicoutimi,+QC+G7H+1P6',
    waze: 'https://waze.com/ul?q=70%20Rue%20Racine%20Est%20Chicoutimi&navigate=yes',
    ics: '/nuit-de-gloire-chicoutimi.ics',
  },

  // Code vestimentaire de la saison « Couleurs de la Traversée 26-27 ».
  dressCode: [
    { name: 'Terracotta', hex: '#C05C33', note: 'la couleur de base' },
    { name: 'Champagne', hex: '#E6CFA3', note: 'pour adoucir' },
    { name: 'Or', hex: '#E9D576', note: 'pour faire briller' },
  ],
};

/** Adresse sur une ligne, pour les textes de partage. */
export const addressLine = `${event.place.street}, ${event.place.locality} (${event.place.city}), ${event.place.region} ${event.place.postalCode}`;
