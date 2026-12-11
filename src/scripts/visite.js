// Mesure des visites, sans cookie ni identifiant (voir documentation/visites.md).
//
// À chaque page vue, un petit envoi part vers /api/visite.php : la page (son chemin seulement,
// jamais les paramètres : les liens d'invitation portent des prénoms), et, à la première page
// de la journée, le site d'où l'on arrive et le type d'appareil.
//
// Pour qu'un même appareil ne soit compté qu'une fois comme nouveau visiteur, et une fois par
// jour, le navigateur garde seulement la date de son dernier passage compté (« ndg-visite »).
// Cette date ne quitte jamais l'appareil.
//
// Rien n'est envoyé hors du vrai site, ni quand la personne a demandé à ne pas être suivie
// (Do Not Track, Global Privacy Control), ni par un navigateur piloté par un programme, ni par
// un appareil de l'équipe : celui qui a ouvert la page des chiffres (« ndg-visite-equipe »).
const SITE = 'nuitdegloire.vasesdhonneurchicoutimi.org';
const CLE = 'ndg-visite';
const EQUIPE = 'ndg-visite-equipe';
const ADRESSE = '/api/visite.php';

export function compterVisite() {
  // 127.0.0.1 : l'essai local du site construit (scripts/test-visites.mjs), jamais npm run dev
  const essai = import.meta.env.PROD && location.hostname === '127.0.0.1';
  if (location.hostname !== SITE && !essai) return;
  if (navigator.webdriver || navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;

  const envoyer = () => {
    try {
      if (localStorage.getItem(EQUIPE)) return;
    } catch { /* stockage refusé : on compte */ }
    const aujourdhui = jourChicoutimi();
    const donnees = new URLSearchParams({ p: document.documentElement.dataset.page || location.pathname });
    try {
      const dernier = localStorage.getItem(CLE);
      localStorage.setItem(CLE, aujourdhui);
      if (dernier === null) donnees.set('n', '1');
      if (dernier !== aujourdhui) {
        donnees.set('j', '1');
        donnees.set('s', source());
        donnees.set('a', appareil());
      }
    } catch {
      // stockage refusé : seule la page vue est comptée, jamais un visiteur de plus
    }
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ADRESSE, donnees)) return;
    } catch { /* on passe à fetch */ }
    fetch(ADRESSE, { method: 'POST', body: donnees, keepalive: true, credentials: 'omit' }).catch(() => {});
  };

  // Une page préchargée par le navigateur n'est comptée que si elle est vraiment ouverte.
  if (document.prerendering) document.addEventListener('prerenderingchange', envoyer, { once: true });
  else envoyer();
}

/** La date du jour à Chicoutimi (AAAA-MM-JJ), le même jour que le serveur. */
function jourChicoutimi() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Le site d'où l'on arrive (son nom seulement), ou rien si l'on vient du site lui-même ou d'aucun lien. */
function source() {
  try {
    const r = new URL(document.referrer);
    return r.host === location.host ? '' : r.hostname;
  } catch {
    return '';
  }
}

function appareil() {
  const petit = Math.min(screen.width, screen.height);
  const tactile = matchMedia('(pointer: coarse)').matches;
  if (tactile && petit < 600) return 'mobile';
  if (tactile && petit < 1100) return 'tablette';
  return 'ordinateur';
}
