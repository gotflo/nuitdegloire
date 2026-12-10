// Accès à l'église : règles de stationnement et transport le soir du 31 décembre.
// Sources vérifiées (décembre 2026) : voir docs/recherche-idees.md, partie 5.
// carte : position [x, y] sur le dessin de src/components/Carte.astro (facultatif).

// Stationnements précis à afficher (nom, détail). Vide tant que l'équipe n'a pas
// confirmé des places permises après minuit (voir « nuit » ci-dessous).
export const stationnements = [];

// Règle municipale d'hiver de la Ville de Saguenay.
export const nuit = {
  regle:
    "Du 15 novembre au 1er avril, la Ville de Saguenay interdit de stationner entre minuit et 7 h dans les rues et dans les stationnements publics. La soirée passe minuit : une voiture laissée là risque une contravention.",
  source: 'https://ville.saguenay.ca/a-surveiller/interdiction-de-stationner-dans-les-rues-la-nuit-2',
};

export const autobus = {
  reseau: 'Société de transport du Saguenay (STS)',
  site: 'https://sts.saguenay.ca/',
  horaire: 'https://sts.saguenay.ca/files/documents/Horaire-des-f%C3%AAtes-2026-TC.pdf',
  horaireAdapte: 'https://sts.saguenay.ca/files/documents/Horaire_f%C3%AAtes-TA_2026.pdf',
  note: "Le 31 décembre, le dernier autobus part vers 18 h 45, et il n'y a pas de service le 1er janvier. L'autobus ne permet donc ni d'arriver pour 21 h ni de rentrer après la soirée.",
  adapte: "Le transport adapté roule le 31 de 7 h à 22 h, puis reprend le 2 janvier.",
};
