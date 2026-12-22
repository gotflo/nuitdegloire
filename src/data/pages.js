// Les pages du site et leurs noms, au même endroit pour le menu, l'accueil et le pied de page.
// Les adresses restent stables (référencement), seuls les noms affichés sont à nous.
export const pages = [
  { id: 'infos', href: '/infos-pratiques', label: 'Bon à savoir', note: 'heure, tenue, questions', resume: "L'heure, la tenue, ce qu'il faut prévoir, et les réponses à tes questions." },
  { id: 'venir', href: '/comment-se-rendre', label: 'Itinéraire', note: 'carte, stationnement, autobus', resume: 'La carte du centre-ville, où se garer cette nuit-là, le covoiturage.' },
  { id: 'covoiturage', href: '/covoiturage', label: 'Venir ensemble', note: 'covoiturage', resume: "Offrir des places dans ta voiture, ou en trouver une près de chez toi." },
  { id: 'inviter', href: '/inviter', label: "Inviter quelqu'un", note: 'une lampe en allume une autre', resume: 'Une invitation à son nom, à envoyer en deux gestes.' },
  { id: 'jyserai', href: '/jy-serai', label: "J'y serai", note: 'ta photo dans le visuel', resume: "Ta photo dans le visuel de la soirée, à enregistrer ou à partager." },
  { id: 'temoignages', href: '/temoignages', label: 'Témoignages', note: 'ce que Dieu a fait', resume: 'Raconte ce que Dieu a fait pour toi cette année.' },
  { id: 'don', href: '/faire-un-don', label: 'Faire un don', note: 'semer pour la nuit', resume: "Soutenir la soirée et la mission de l'église : offrandes d'action de grâce et offrandes prophétiques." },
  { id: 'photos', href: '/photos', label: 'Album photo', note: 'après la soirée', resume: "Les photos de la soirée, à retrouver après le 31." },
  { id: 'verset', href: '/mon-verset', label: 'Un verset pour 2027', note: 'à découvrir après minuit', resume: "Une parole à garder pour l'année. Elle s'ouvre après minuit." },
];

export const page = (id) => pages.find((p) => p.id === id);
