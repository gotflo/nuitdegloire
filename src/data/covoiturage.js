// Covoiturage « Venir ensemble » : les choix des formulaires, les limites et les dates affichées.
// Le serveur vérifie les mêmes valeurs (public/api/_covoiturage/Validateur.php et Reglages.php) :
// une heure, une limite ou une date qui change se change aux deux endroits.
// Le serveur seul décide de ce qui est ouvert : ces dates ne servent qu'à l'affichage.

/** « 20:15 » devient « 20 h 15 », « 21:00 » devient « 21 h ». */
export function heureTexte(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm));
  if (!m) return String(hhmm);
  const h = Number(m[1]);
  return m[2] === '00' ? `${h} h` : `${h} h ${m[2]}`;
}

/** Les heures de départ, aux quarts d'heure, de « debut » à « fin » compris. */
function quarts(debut, fin) {
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const liste = [];
  for (let m = minutes(debut); m <= minutes(fin); m += 15) {
    liste.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return liste;
}

export const covoiturage = {
  api: '/api/covoiturage.php',

  // Heure de départ le 31 décembre : de 16 h à 22 h 30 (on arrive pour 21 h, certains viennent de loin).
  departs: quarts('16:00', '22:30'),

  // Retour après la soirée : l'heure de fin n'est pas encore annoncée, d'où « à la fin de la soirée ».
  retours: [
    { valeur: 'fin', texte: 'à la fin de la soirée' },
    { valeur: '00:30', texte: 'vers 0 h 30' },
    { valeur: '01:00', texte: 'vers 1 h' },
    { valeur: '01:30', texte: 'vers 1 h 30' },
    { valeur: '02:00', texte: 'vers 2 h' },
    { valeur: '03:00', texte: 'vers 3 h' },
  ],

  placesMax: 8,
  longueurs: { prenom: 40, courriel: 254, telephone: 30, secteur: 60, rendez_vous: 120, note: 200 },

  // Temps minimal passé sur un formulaire avant l'envoi (anti-robots), en millisecondes.
  dureeMin: { proposer: 3000, rejoindre: 2000 },

  // Suggestions pour le lieu de départ (on peut écrire autre chose).
  secteurs: [
    'Chicoutimi', 'Chicoutimi-Nord', 'Jonquière', 'Kénogami', 'Arvida', 'La Baie', 'Laterrière',
    'Shipshaw', 'Canton-Tremblay', 'Saint-Honoré', 'Saint-Fulgence', 'Larouche', 'Saint-Ambroise',
    'Alma', 'Roberval', 'Dolbeau-Mistassini', 'Québec',
  ],

  // Pour l'affichage seulement.
  fermetureTexte: 'le 31 décembre à 21 h',
  effacementTexte: 'le 15 janvier 2027',
};

export const retourTexte = (valeur) => covoiturage.retours.find((r) => r.valeur === valeur)?.texte ?? 'à la fin de la soirée';
