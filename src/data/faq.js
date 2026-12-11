// Questions fréquentes. « texte » sert aux données structurées (sans balises),
// « html » à la page. Rien d'inventé : ce qui n'est pas encore décidé est dit comme tel.
import { event } from './event.js';

export const faq = [
  {
    q: 'Faut-il réserver ou payer pour venir ?',
    html: "Non. L'entrée est libre, sans billet et sans inscription. Tu peux venir seul, en famille ou avec des amis.",
  },
  {
    q: 'À quelle heure arriver ?',
    html: "On t'accueille à partir de 21 h, le jeudi 31 décembre. Arriver un peu tôt laisse le temps de se garer, d'enlever son manteau et de trouver une place tranquillement.",
  },
  {
    q: 'À quelle heure la soirée se termine-t-elle ?',
    html: "La soirée traverse minuit : on entre ensemble dans 2027. L'heure de fin sera précisée avec le déroulement de la soirée, sur nos réseaux. Si tu dois partir plus tôt, tu es libre de le faire.",
  },
  {
    q: "Je ne suis jamais allé dans une église. Est-ce pour moi ?",
    html: "Oui, vraiment. Tu n'as pas besoin de connaître les chants ni la Bible pour venir. Il y aura des gens pour t'accueillir et te guider. Viens comme tu es.",
  },
  {
    q: 'Puis-je venir avec mes enfants ?',
    html: `Oui, viens en famille : une place spéciale a été préparée pour les enfants. Pour savoir ce qui y est prévu, appelle-nous au <a href="${event.phoneHref}">${event.phone}</a>.`,
    texte: `Oui, viens en famille : une place spéciale a été préparée pour les enfants. Pour savoir ce qui y est prévu, appelle-nous au ${event.phone}.`,
  },
  {
    q: 'Comment faut-il s\'habiller ?',
    html: 'Les couleurs de la saison sont le terracotta, associé au champagne ou à l\'or. Une robe, une cravate, un foulard ou un simple détail suffisent. C\'est une invitation, pas une obligation : l\'important, c\'est d\'être là.',
  },
  {
    q: 'Il fera froid. Comment se préparer ?',
    html: 'Le 31 décembre au Saguenay, il peut faire très froid. Habille-toi en couches, prévois de bonnes bottes et, si tu veux, une paire de chaussures à mettre une fois à l\'intérieur. Pense aussi à ton retour après minuit.',
  },
  {
    q: 'Où se garer ?',
    html: 'Attention : du 15 novembre au 1er avril, la Ville de Saguenay interdit de stationner entre minuit et 7 h dans les rues et les stationnements publics. Le plus simple est de venir en covoiturage ou de te faire déposer. Tout est expliqué sur la page <a href="/comment-se-rendre">Itinéraire</a>.',
    texte: "Attention : du 15 novembre au 1er avril, la Ville de Saguenay interdit de stationner entre minuit et 7 h dans les rues et les stationnements publics. Le plus simple est de venir en covoiturage ou de te faire déposer. La page Itinéraire du site explique tout.",
  },
  {
    q: 'Puis-je venir en autobus ?',
    html: "Pas ce soir-là : le 31 décembre, le dernier autobus de la STS part vers 18 h 45, et il n'y a pas de service le 1er janvier. Organise-toi avec quelqu'un qui vient en voiture : sur la page <a href=\"/covoiturage\">Venir ensemble</a>, tu peux réserver une place près de chez toi. Tu peux aussi réserver un taxi à l'avance.",
    texte: "Pas ce soir-là : le 31 décembre, le dernier autobus de la STS part vers 18 h 45, et il n'y a pas de service le 1er janvier. Organise-toi avec quelqu'un qui vient en voiture : sur la page Venir ensemble du site, tu peux réserver une place près de chez toi. Tu peux aussi réserver un taxi à l'avance.",
  },
  {
    q: 'Je ne peux pas venir. Puis-je suivre la soirée ?',
    html: `Suis-nous sur <a href="${event.links.youtube}" target="_blank" rel="noopener">YouTube</a> et <a href="${event.links.facebook}" target="_blank" rel="noopener">Facebook</a> : si la soirée est diffusée, c'est là que nous l'annoncerons. Tu peux aussi nous confier un sujet de prière par téléphone.`,
    texte: "Suis-nous sur YouTube et Facebook (Vases d'Honneur Chicoutimi) : si la soirée est diffusée, c'est là que nous l'annoncerons.",
  },
  {
    q: 'Est-ce que je pourrai récupérer des photos ?',
    html: 'Oui. Après la soirée, l\'album sera disponible sur la page <a href="/photos">Album photo</a>. Si tu préfères ne pas être photographié, dis-le simplement à l\'équipe d\'accueil en arrivant.',
    texte: "Oui. Après la soirée, l'album sera disponible sur la page Album photo du site.",
  },
].map((item) => ({ ...item, texte: item.texte ?? item.html.replace(/<[^>]+>/g, '') }));
