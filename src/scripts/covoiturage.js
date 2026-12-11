// Page /covoiturage : la liste des trajets (filtre par lieu), la fenêtre pour réserver une place
// et le formulaire pour offrir des places. Le serveur décide de tout (places, dates) ;
// la page affiche ses réponses. Aucun texte saisi n'est inséré comme HTML.

import { covoiturage, heureTexte, retourTexte } from '../data/covoiturage.js';
import {
  Formulaire, afficherEtat, annoncer, appeler, copier, etatDevine, lienContact, placesTexte,
  reessayable, regles, remplir, sansAccents, uuid, vue,
} from './covoit-outils.js';

const CHAMPS_PROPOSER = ['prenom', 'courriel', 'telephone', 'secteur', 'rendez_vous', 'depart', 'places', 'retour', 'retour_vers', 'note'];
const CHAMPS_REJOINDRE = ['prenom', 'courriel', 'telephone', 'places'];

const retourPhrase = (t) => (t.retour ? `Retour possible ${retourTexte(t.retour_vers)}.` : "L'aller seulement.");
const libresTexte = (n) => `${placesTexte(n)} libre${n > 1 ? 's' : ''}`;

export function mountCovoiturage() {
  const racine = document.querySelector('[data-covoiturage]');
  if (!racine || racine.dataset.monte) return;
  racine.dataset.monte = '1';

  // Avant la réponse du serveur, on affiche l'état deviné d'après l'heure (ou ?phase=).
  afficherEtat(etatDevine());

  const liste = creerListe(racine);
  const rejoindre = creerRejoindre(liste);
  liste.surReserver = (trajet, bouton) => rejoindre.ouvrir(trajet, bouton);
  creerProposer(liste);
  liste.charger();
}

/** L'état du serveur a changé (soirée commencée ou passée) : la page suit, et le dit. */
function basculer(data) {
  const etat = afficherEtat(data.etat, { forcerServeur: true });
  const titre = document.querySelector(etat === 'termine' ? '[data-titre-termine]' : '[data-titre-ferme]');
  if (etat !== 'ouvert' && titre) {
    titre.scrollIntoView({ block: 'start' });
    titre.focus({ preventScroll: true });
  }
  if (data.message) annoncer(data.message);
}

// ------------------------------------------------------------------ la liste

function creerListe(racine) {
  const el = {
    chargement: racine.querySelector('[data-chargement]'),
    erreur: racine.querySelector('[data-erreur-liste]'),
    liste: racine.querySelector('[data-liste]'),
    vide: racine.querySelector('[data-vide]'),
    videFiltre: racine.querySelector('[data-vide-filtre]'),
    videFiltreTexte: racine.querySelector('[data-vide-filtre-texte]'),
    filtre: racine.querySelector('[data-filtre]'),
    champ: racine.querySelector('[data-filtre-champ]'),
    puces: racine.querySelector('[data-puces]'),
    compte: racine.querySelector('[data-compte]'),
    titre: document.getElementById('titre-trajets'),
    modele: document.querySelector('[data-modele-trajet]'),
  };
  const etat = { trajets: [], charge: false, enCours: null, minuterie: 0 };

  const api = {
    surReserver: null,
    trajet: (id) => etat.trajets.find((t) => t.id === id) ?? null,
    charger,
    /** Met à jour un trajet connu (places restantes) sans recharger toute la liste. */
    corriger(id, champs) {
      const t = api.trajet(id);
      if (t) Object.assign(t, champs);
      afficher();
    },
    /** Donne le focus au bouton « Réserver » d'un trajet, ou au titre de la liste. */
    focus(id) {
      const b = el.liste.querySelector(`[data-reserver][data-id="${id}"]`);
      const cible = b && !el.liste.hidden ? b : el.titre;
      if (cible && cible.getClientRects().length) cible.focus();
    },
  };

  el.champ.addEventListener('input', () => {
    afficher();
    clearTimeout(etat.minuterie);
    etat.minuterie = setTimeout(() => annoncer(el.compte.textContent), 700);
  });
  el.champ.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.preventDefault();
  });
  el.puces.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-secteur]');
    if (!b) return;
    el.champ.value = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.secteur;
    afficher();
    annoncer(el.compte.textContent);
  });
  racine.querySelector('[data-filtre-tout]')?.addEventListener('click', () => {
    el.champ.value = '';
    afficher();
    el.champ.focus();
  });
  racine.querySelector('[data-recharger]')?.addEventListener('click', () => charger({ annonce: true }));
  el.liste.addEventListener('click', (e) => {
    const b = e.target.closest('[data-reserver]');
    if (!b) return;
    const t = api.trajet(Number(b.dataset.id));
    if (t && api.surReserver) api.surReserver(t, b);
  });

  async function charger({ annonce = false } = {}) {
    if (etat.enCours) return etat.enCours;
    if (!etat.charge) {
      el.chargement.hidden = false;
      el.liste.hidden = true;
    }
    el.erreur.hidden = true;
    racine.setAttribute('aria-busy', 'true');
    etat.enCours = appeler(null).then((r) => {
      etat.enCours = null;
      racine.setAttribute('aria-busy', 'false');
      el.chargement.hidden = true;
      if (!r.ok || !Array.isArray(r.data.trajets)) {
        // Une liste déjà affichée reste visible : seul un premier chargement raté montre l'erreur.
        if (!etat.charge) {
          el.erreur.hidden = false;
          el.compte.textContent = '';
          if (annonce) annoncer("Les trajets n'ont toujours pas pu s'afficher.");
        }
        return false;
      }
      afficherEtat(r.data.etat);
      etat.trajets = r.data.trajets;
      etat.charge = true;
      afficher();
      if (annonce) annoncer(el.compte.textContent);
      return true;
    });
    return etat.enCours;
  }

  function filtrer() {
    const q = sansAccents(el.champ.value);
    if (!q) return etat.trajets;
    return etat.trajets.filter((t) => sansAccents(t.secteur).includes(q));
  }

  function afficher() {
    if (!etat.charge) return;
    const tous = etat.trajets;
    const vus = filtrer();
    const q = el.champ.value.trim();

    el.filtre.hidden = tous.length === 0;
    dessinerPuces(tous);
    el.vide.hidden = tous.length > 0;
    el.videFiltre.hidden = !(tous.length > 0 && vus.length === 0);
    el.videFiltreTexte.textContent = `Aucun trajet ne part de «\u00a0${q}\u00a0» pour l'instant.`;

    const libres = tous.filter((t) => !t.complet).reduce((n, t) => n + t.libres, 0);
    if (tous.length === 0) el.compte.textContent = '';
    else if (q) el.compte.textContent = `${vus.length} trajet${vus.length > 1 ? 's' : ''} sur ${tous.length} pour «\u00a0${q}\u00a0».`;
    else el.compte.textContent = `${tous.length} trajet${tous.length > 1 ? 's' : ''} offert${tous.length > 1 ? 's' : ''}, ${libres === 0 ? 'tous complets pour le moment' : `${libresTexte(libres)} en tout`}.`;

    const actif = document.activeElement?.closest?.('[data-reserver]')?.dataset.id;
    el.liste.replaceChildren(...vus.map(carte));
    el.liste.hidden = vus.length === 0;
    if (actif) el.liste.querySelector(`[data-reserver][data-id="${actif}"]`)?.focus();
  }

  function dessinerPuces(tous) {
    const compte = new Map();
    for (const t of tous) {
      const cle = sansAccents(t.secteur);
      const c = compte.get(cle) ?? { nom: t.secteur, n: 0 };
      c.n += 1;
      compte.set(cle, c);
    }
    const lieux = [...compte.values()].sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, 'fr'));
    const q = sansAccents(el.champ.value);
    el.puces.hidden = lieux.length < 2;
    el.filtre.querySelector('#filtre-aide').textContent = lieux.length < 2
      ? 'Écris une ville ou un quartier.'
      : 'Écris une ville ou un quartier, ou choisis un lieu ci-dessous.';
    const focusSecteur = document.activeElement?.closest?.('[data-puces] button')?.dataset.secteur;
    el.puces.replaceChildren(...lieux.slice(0, 12).map(({ nom, n }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'puce';
      b.dataset.secteur = nom;
      b.setAttribute('aria-pressed', String(q !== '' && sansAccents(nom) === q));
      b.textContent = nom;
      const nb = document.createElement('span');
      nb.className = 'puce-nombre';
      nb.textContent = String(n);
      const sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = n > 1 ? ` (${n} trajets)` : ' (1 trajet)';
      nb.setAttribute('aria-hidden', 'true');
      b.append(nb, sr);
      return b;
    }));
    if (focusSecteur) el.puces.querySelector(`button[data-secteur="${CSS.escape(focusSecteur)}"]`)?.focus();
  }

  function carte(t) {
    const li = el.modele.content.firstElementChild.cloneNode(true);
    const heure = heureTexte(t.depart);
    remplir(li, {
      heure,
      secteur: t.secteur,
      qui: `avec ${t.prenom}`,
      retour: retourPhrase(t),
      note: t.note,
      'bouton-detail': ` avec ${t.prenom}, départ de ${t.secteur} vers ${heure}`,
    });
    li.querySelector('[data-note]').hidden = !t.note;
    const places = li.querySelector('[data-places]');
    const bouton = li.querySelector('[data-reserver]');
    if (t.complet) {
      li.classList.add('est-complet');
      places.textContent = 'Complet';
      places.classList.add('badge-complet');
      bouton.remove();
    } else {
      places.textContent = libresTexte(t.libres);
      bouton.dataset.id = String(t.id);
    }
    return li;
  }

  return api;
}

// ------------------------------------------------------------------ réserver une place

function creerRejoindre(liste) {
  const dialog = document.querySelector('[data-rejoindre]');
  const corps = dialog.querySelector('[data-rejoindre-corps]');
  const form = dialog.querySelector('[data-rejoindre-form]');
  const f = new Formulaire(form);
  const choix = form.querySelector('[data-places-choix]');
  const s = { trajet: null, bouton: null, envoi: '', debut: 0, recharger: false };

  // Fermer pendant un envoi ferait manquer la réponse : on attend.
  dialog.addEventListener('cancel', (e) => { if (f.occupe) e.preventDefault(); });
  dialog.addEventListener('click', (e) => {
    if (e.target.closest('[data-fermer]') && !f.occupe) dialog.close();
  });
  dialog.addEventListener('close', async () => {
    document.documentElement.classList.remove('fenetre-ouverte');
    const id = s.trajet?.id;
    if (s.recharger) {
      s.recharger = false;
      await liste.charger();
    }
    liste.focus(id);
  });

  dialog.querySelectorAll('[data-lien-copier]').forEach((b) => b.addEventListener('click', () => {
    const bloc = b.closest('[data-lien-prive]');
    copier(bloc.querySelector('[data-lien-champ]'), bloc.querySelector('[data-lien-etat]'));
  }));
  dialog.querySelectorAll('[data-lien-champ]').forEach((c) => c.addEventListener('focus', () => c.select()));

  form.addEventListener('focusout', (e) => {
    const nom = e.target?.name;
    if (!nom || !['prenom', 'courriel', 'telephone'].includes(nom)) return;
    const v = f.valeur(nom);
    if (v) f.erreur(nom, regles[nom](v));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    envoyer();
  });

  /** Les choix 1 à « libres ». choisi : le nombre coché d'avance (0 : aucun). */
  function dessinerPlaces(libres, choisi) {
    const max = Math.max(1, Math.min(libres, covoiturage.placesMax));
    const garde = Math.min(choisi, max);
    choix.replaceChildren(...Array.from({ length: max }, (_, i) => {
      const n = i + 1;
      const label = document.createElement('label');
      label.className = 'choix-puce';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'places';
      input.value = String(n);
      input.checked = n === garde;
      const span = document.createElement('span');
      span.textContent = String(n);
      label.append(input, span);
      return label;
    }));
    remplir(dialog, { 'places-aide': libres > 1 ? `Il reste ${libresTexte(libres)} dans ce trajet.` : 'Il reste 1 place libre dans ce trajet.' });
  }

  function ouvrir(t, bouton) {
    s.trajet = t;
    s.bouton = bouton;
    s.envoi = uuid();
    s.debut = Date.now();
    const heure = heureTexte(t.depart);
    remplir(dialog, {
      titre: `Réserver avec ${t.prenom}`,
      resume: `Départ de ${t.secteur} vers ${heure}, le 31 décembre. ${retourPhrase(t)}`,
      note: t.note ? `«\u00a0${t.note}\u00a0»` : '',
      partage: `En réservant, ton prénom, ton courriel et ton téléphone sont transmis à ${t.prenom}, et tu reçois ses coordonnées par courriel.`,
    });
    dialog.querySelector('[data-x="note"]').hidden = !t.note;
    choix.replaceChildren();
    dessinerPlaces(t.libres, 1);
    f.erreurs({}, { focus: false });
    f.message('');
    f.attente(false);
    vue(corps, 'formulaire');
    document.documentElement.classList.add('fenetre-ouverte');
    dialog.showModal();
    corps.scrollTop = 0;
    form.elements.namedItem('prenom').focus();
  }

  function valider() {
    const erreurs = {};
    for (const nom of CHAMPS_REJOINDRE) {
      const v = f.valeur(nom);
      const m = nom === 'places'
        ? (Number(v) >= 1 && Number(v) <= s.trajet.libres ? '' : 'Choisis le nombre de places.')
        : regles[nom](v);
      if (m) erreurs[nom] = m;
    }
    return erreurs;
  }

  async function envoyer() {
    if (f.occupe || !s.trajet) return;
    const erreurs = valider();
    if (Object.keys(erreurs).length) {
      f.erreurs(erreurs);
      f.message(Object.keys(erreurs).length > 1 ? `${Object.keys(erreurs).length} informations sont à corriger.` : 'Une information est à corriger.');
      return;
    }
    f.erreurs({}, { focus: false });
    f.message('');
    const donnees = new FormData(form);
    donnees.set('action', 'rejoindre');
    donnees.set('trajet', String(s.trajet.id));
    donnees.set('envoi_id', s.envoi);
    donnees.set('ouvert', String(Date.now() - s.debut));

    f.attente(true, 'Réservation en cours');
    const r = await appeler(donnees);
    f.attente(false);

    if (r.ok) return reussi(r.data);
    if (reessayable(r)) {
      // Même identifiant d'envoi : si la première demande était passée, rien n'est réservé deux fois.
      f.message(r.data.message, { action: { texte: 'Réessayer', faire: () => envoyer() } });
      return;
    }
    s.envoi = uuid();
    const d = r.data;
    switch (d.code) {
      case 'ferme':
      case 'termine':
        s.recharger = true;
        dialog.close();
        basculer(d);
        return;
      case 'introuvable':
      case 'clos':
        indisponible(d.code === 'clos' ? 'Ce trajet ne prend plus de réservations.' : "Ce trajet n'existe plus.", d.message);
        return;
      case 'complet':
        if (!d.libres) {
          indisponible("Ce trajet vient d'être complété.", "Quelqu'un a réservé les dernières places juste avant toi. Choisis un autre trajet dans la liste.");
          return;
        }
        s.trajet.libres = d.libres;
        liste.corriger(s.trajet.id, { libres: d.libres });
        s.recharger = true;
        dessinerPlaces(d.libres, 0);
        f.erreurs(d.errors ?? {});
        f.message(d.message);
        return;
      case 'deja_passager':
        f.erreurs({ courriel: d.message });
        f.message('Une information est à corriger.');
        return;
      case 'expire':
        f.message(d.message, { action: { texte: 'Recharger la page', faire: () => location.reload() } });
        return;
      case 'invalide': {
        const autres = f.erreurs(d.errors ?? {});
        f.message([d.message, ...autres].join(' '));
        return;
      }
      default:
        f.message(d.message);
    }
  }

  function indisponible(titre, texte) {
    s.recharger = true;
    liste.corriger(s.trajet.id, { complet: true, libres: 0 });
    remplir(dialog, { 'indispo-titre': titre, 'indispo-texte': texte });
    vue(corps, 'indisponible');
    corps.scrollTop = 0;
    dialog.querySelector('[data-x="indispo-titre"]').focus();
    annoncer(`${titre} ${texte}`);
  }

  function reussi(d) {
    s.recharger = true;
    const c = d.conducteur;
    const t = d.trajet;
    const n = d.place.places;
    const heure = heureTexte(t.depart);
    remplir(dialog, {
      'succes-titre': d.deja ? `Ta place avec ${c.prenom} était déjà réservée.` : `Ta place avec ${c.prenom} est réservée.`,
      'succes-resume': `${placesTexte(n)} pour toi, départ de ${t.secteur} vers ${heure} le 31 décembre. ${retourPhrase(t)}`,
      'contact-titre': `Pour joindre ${c.prenom}`,
      'etape-1': d.deja || d.conducteur_prevenu !== false
        ? `${c.prenom} a reçu ton prénom et tes coordonnées par courriel.`
        : `Le courriel pour ${c.prenom} n'a pas pu partir : écris-lui toi-même pour lui dire que tu as réservé.`,
      'etape-2': `Prends contact avec ${c.prenom} pour vous entendre sur le lieu exact et l'heure.${t.rendez_vous ? ` Point de rendez-vous proposé : ${t.rendez_vous}.` : ''}`,
      'etape-3': d.deja
        ? `Ton lien privé t'a été envoyé à ${d.courriel_masque} lors de ta réservation.`
        : d.courriel_envoye
          ? `Un courriel est parti à ${d.courriel_masque} avec ces coordonnées et ton lien privé. Pas reçu ? Regarde dans tes courriels indésirables.`
          : 'Garde ton lien privé ci-dessous : le courriel de confirmation n\'a pas pu partir.',
    });

    const contact = dialog.querySelector('[data-contact]');
    const lignes = [['Courriel', lienContact('courriel', c.courriel)]];
    if (c.telephone) lignes.push(['Téléphone', lienContact('telephone', c.telephone)]);
    contact.replaceChildren(...lignes.map(([nom, a]) => {
      const li = document.createElement('li');
      const sp = document.createElement('span');
      sp.className = 'contact-nom';
      sp.textContent = nom;
      li.append(sp, a);
      return li;
    }));

    const bloc = dialog.querySelector('[data-vue="succes"] [data-lien-prive]');
    bloc.hidden = !d.lien;
    if (d.lien) {
      bloc.querySelector('[data-lien-champ]').value = d.lien;
      bloc.querySelector('[data-lien-ouvrir]').href = d.lien;
      bloc.querySelector('[data-lien-etat]').textContent = '';
    }
    dialog.querySelector('[data-vue="succes"] [data-courriel-echec]').hidden = d.deja || d.courriel_envoye !== false;

    vue(corps, 'succes');
    corps.scrollTop = 0;
    dialog.querySelector('[data-x="succes-titre"]').focus();
    annoncer(`Ta place avec ${c.prenom} est réservée.`);
  }

  return { ouvrir };
}

// ------------------------------------------------------------------ offrir des places

function creerProposer(liste) {
  const form = document.querySelector('[data-proposer]');
  if (!form) return;
  const f = new Formulaire(form);
  const succes = document.querySelector('[data-succes-proposer]');
  const vers = form.querySelector('[data-retour-vers]');
  const compteur = form.querySelector('[data-compteur]');
  const s = { envoi: uuid(), debut: Date.now() };

  const majRetour = () => {
    const oui = f.valeur('retour') === 'oui';
    vers.hidden = !oui;
    if (!oui) f.effacer('retour_vers');
  };
  const majCompteur = () => { compteur.textContent = String(form.elements.namedItem('note').value.length); };
  form.addEventListener('change', (e) => { if (e.target.name === 'retour') majRetour(); });
  form.elements.namedItem('note').addEventListener('input', majCompteur);
  majRetour();
  majCompteur();

  form.addEventListener('focusout', (e) => {
    const nom = e.target?.name;
    if (!nom || !['prenom', 'courriel', 'telephone', 'secteur', 'rendez_vous', 'note'].includes(nom)) return;
    const v = f.valeur(nom);
    if (v) f.erreur(nom, regles[nom](v));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    envoyer();
  });

  succes.querySelector('[data-lien-copier]').addEventListener('click', () => {
    copier(succes.querySelector('[data-lien-champ]'), succes.querySelector('[data-lien-etat]'));
  });
  succes.querySelector('[data-lien-champ]').addEventListener('focus', (e) => e.target.select());
  succes.querySelector('[data-autre-trajet]').addEventListener('click', () => {
    // On garde le prénom, le courriel et le téléphone : c'est souvent la même personne.
    for (const nom of ['secteur', 'rendez_vous', 'note']) form.elements.namedItem(nom).value = '';
    form.elements.namedItem('depart').value = '';
    form.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = false; });
    form.elements.namedItem('retour_vers').selectedIndex = 0;
    majRetour();
    majCompteur();
    f.erreurs({}, { focus: false });
    f.message('');
    s.envoi = uuid();
    s.debut = Date.now();
    succes.hidden = true;
    form.hidden = false;
    form.elements.namedItem('secteur').focus();
  });

  function valider() {
    const erreurs = {};
    for (const nom of CHAMPS_PROPOSER) {
      if (nom === 'retour_vers' && f.valeur('retour') !== 'oui') continue;
      const v = f.valeur(nom);
      const m = nom === 'places'
        ? (Number(v) >= 1 && Number(v) <= covoiturage.placesMax ? '' : 'Choisis le nombre de places que tu offres.')
        : regles[nom](v);
      if (m) erreurs[nom] = m;
    }
    return erreurs;
  }

  async function envoyer() {
    if (f.occupe) return;
    const erreurs = valider();
    const n = Object.keys(erreurs).length;
    if (n) {
      f.erreurs(erreurs);
      f.message(n > 1 ? `${n} informations sont à corriger.` : 'Une information est à corriger.');
      return;
    }
    f.erreurs({}, { focus: false });
    f.message('');
    const donnees = new FormData(form);
    donnees.set('action', 'proposer');
    donnees.set('envoi_id', s.envoi);
    donnees.set('ouvert', String(Date.now() - s.debut));
    if (f.valeur('retour') !== 'oui') donnees.delete('retour_vers');

    f.attente(true, 'Envoi en cours');
    const r = await appeler(donnees);
    f.attente(false);

    if (r.ok) return reussi(r.data);
    if (reessayable(r)) {
      f.message(r.data.message, { action: { texte: 'Réessayer', faire: () => envoyer() } });
      return;
    }
    s.envoi = uuid();
    const d = r.data;
    if (d.code === 'ferme' || d.code === 'termine') {
      basculer(d);
      liste.charger();
      return;
    }
    if (d.code === 'invalide') {
      const autres = f.erreurs(d.errors ?? {});
      f.message([d.message, ...autres].join(' '));
      return;
    }
    if (d.code === 'expire') {
      f.message(d.message, { action: { texte: 'Recharger la page', faire: () => location.reload() } });
      return;
    }
    f.message(d.message);
  }

  function reussi(d) {
    const t = d.trajet;
    remplir(succes, {
      titre: d.deja ? 'Ton trajet était déjà enregistré.' : `Merci ${t.prenom}, ton trajet est offert.`,
      resume: `Départ de ${t.secteur} vers ${heureTexte(t.depart)} le 31 décembre, ${placesTexte(t.places)} offerte${t.places > 1 ? 's' : ''}. ${retourPhrase(t)}`,
      'etape-courriel': d.deja
        ? `Ton lien privé t'a été envoyé à ${d.courriel_masque} lors du premier envoi.`
        : d.courriel_envoye
          ? `Un courriel est parti à ${d.courriel_masque} avec ce résumé et ton lien privé. Pas reçu d'ici quelques minutes ? Regarde dans tes courriels indésirables.`
          : "Le courriel de confirmation n'a pas pu partir : garde bien le lien ci-dessous.",
    });
    const bloc = succes.querySelector('[data-lien-prive]');
    bloc.hidden = !d.lien;
    if (d.lien) {
      bloc.querySelector('[data-lien-champ]').value = d.lien;
      bloc.querySelector('[data-lien-ouvrir]').href = d.lien;
      bloc.querySelector('[data-lien-etat]').textContent = '';
    }
    succes.querySelector('[data-courriel-echec]').hidden = Boolean(d.deja) || d.courriel_envoye !== false;
    form.hidden = true;
    succes.hidden = false;
    succes.scrollIntoView({ block: 'start' });
    succes.querySelector('[data-x="titre"]').focus({ preventScroll: true });
    annoncer(d.deja ? 'Ton trajet était déjà enregistré.' : 'Ton trajet est offert. Il est maintenant dans la liste.');
    liste.charger();
  }
}
