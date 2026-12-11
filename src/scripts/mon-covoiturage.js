// Page /mon-covoiturage : ce que voit le conducteur (#trajet=...) ou un passager (#place=...)
// avec son lien privé. Le jeton est lu dans la partie « # » de l'adresse et envoyé seulement
// par POST : il n'apparaît jamais dans une adresse demandée au serveur.

import { covoiturage, heureTexte, retourTexte } from '../data/covoiturage.js';
import {
  Formulaire, annoncer, appeler, lienContact, placesTexte, reessayable, regles, remplir, vue,
} from './covoit-outils.js';

const JETON = /^[A-Za-z0-9_-]{43}/;
const CHAMPS_MODIFIER = ['depart', 'rendez_vous', 'places', 'retour', 'retour_vers', 'note'];

const personnes = (n) => `${n} personne${n > 1 ? 's' : ''}`;
const ontRecu = (n) => (n > 1 ? `${personnes(n)} ont reçu un courriel` : '1 personne a reçu un courriel');

export function mountMonCovoiturage() {
  const racine = document.querySelector('[data-gestion]');
  if (!racine || racine.dataset.monte) return;
  racine.dataset.monte = '1';

  const s = { role: null, jeton: null, donnees: null };
  const conducteur = creerConducteur(racine, s, recharger, echec);
  const passager = creerPassager(racine, s, recharger, echec);

  racine.querySelector('[data-reessayer]').addEventListener('click', () => ouvrir({ focus: true }));
  window.addEventListener('hashchange', () => ouvrir({ focus: true }));
  ouvrir();

  function lireLien() {
    const h = new URLSearchParams(location.hash.slice(1));
    for (const [cle, role] of [['trajet', 'conducteur'], ['place', 'passager']]) {
      const v = h.get(cle);
      if (v !== null) return { role, jeton: (v.trim().match(JETON) ?? [null])[0] };
    }
    return null;
  }

  function montrer(nom, { focus = false } = {}) {
    const bloc = vue(racine, nom);
    racine.setAttribute('aria-busy', nom === 'chargement' ? 'true' : 'false');
    if (focus) bloc?.querySelector('h2')?.focus();
    return bloc;
  }

  async function ouvrir({ focus = false } = {}) {
    const lien = lireLien();
    if (!lien) { montrer('sans-lien', { focus }); return; }
    if (!lien.jeton) {
      erreurVue('Ce lien semble incomplet.', "Il manque une partie du lien. Ouvre de nouveau le courriel et touche le bouton, ou copie le lien en entier dans ton navigateur.", false, focus);
      return;
    }
    s.role = lien.role;
    s.jeton = lien.jeton;
    montrer('chargement');
    const r = await appeler({ action: s.role === 'conducteur' ? 'trajet' : 'place', jeton: s.jeton });
    if (!r.ok) { echec(r, focus); return; }
    afficher(r.data, { focus });
  }

  /** Recharge la vue après une action refusée parce que la situation a changé. */
  async function recharger(message) {
    const r = await appeler({ action: s.role === 'conducteur' ? 'trajet' : 'place', jeton: s.jeton });
    if (!r.ok) { echec(r, true); return; }
    afficher(r.data, { focus: true, message });
  }

  function afficher(d, options = {}) {
    s.donnees = d;
    if (d.role === 'conducteur') conducteur.afficher(d, options);
    else passager.afficher(d, options);
    montrer(d.role, { focus: options.focus });
  }

  function erreurVue(titre, texte, reessai, focus) {
    remplir(racine, { 'erreur-titre': titre, 'erreur-texte': texte });
    racine.querySelector('[data-reessayer]').hidden = !reessai;
    montrer('erreur', { focus });
  }

  /** Une demande refusée qui empêche d'afficher la page. */
  function echec(r, focus = true) {
    const d = r.data;
    if (reessayable(r)) erreurVue("Ton covoiturage n'a pas pu s'ouvrir.", d.message, true, focus);
    else if (d.code === 'termine') erreurVue("Merci d'avoir fait la route ensemble.", d.message, false, focus);
    else if (d.code === 'limite') erreurVue('Trop de demandes en peu de temps.', d.message, false, focus);
    else if (d.code === 'lien_invalide') erreurVue("On ne trouve pas ce covoiturage.", d.message, false, focus);
    else erreurVue("Ton covoiturage n'a pas pu s'ouvrir.", d.message, true, focus);
    if (focus) annoncer(d.message);
  }
}

// ------------------------------------------------------------------ outils de la page

function ligne(dl, nom, valeur) {
  const div = document.createElement('div');
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = nom;
  if (valeur instanceof Node) dd.append(valeur);
  else dd.textContent = valeur;
  div.append(dt, dd);
  dl.append(div);
}

/** Bouton d'action (hors formulaire) occupé pendant la demande. */
function occuper(bouton, oui, texte) {
  const t = bouton.querySelector('[data-texte]') ?? bouton;
  if (oui) bouton.dataset.libelle = t.textContent;
  bouton.setAttribute('aria-disabled', oui ? 'true' : 'false');
  bouton.classList.toggle('occupe', oui);
  t.textContent = oui ? texte : bouton.dataset.libelle;
  return oui;
}
const estOccupe = (bouton) => bouton.getAttribute('aria-disabled') === 'true';

function avis(el, texte, ton = 'ok') {
  el.textContent = '';
  if (!texte) { el.hidden = true; return; }
  el.dataset.ton = ton;
  for (const morceau of [].concat(texte)) {
    const p = document.createElement('p');
    p.textContent = morceau;
    el.append(p);
  }
  el.hidden = false;
}

function contacts(personne) {
  const ul = document.createElement('ul');
  ul.className = 'contact-liste';
  const lignes = [['Courriel', lienContact('courriel', personne.courriel)]];
  if (personne.telephone) lignes.push(['Téléphone', lienContact('telephone', personne.telephone)]);
  for (const [nom, a] of lignes) {
    const li = document.createElement('li');
    const sp = document.createElement('span');
    sp.className = 'contact-nom';
    sp.textContent = nom;
    li.append(sp, a);
    ul.append(li);
  }
  return ul;
}

const retourLigne = (t) => (t.retour ? `Oui, ${retourTexte(t.retour_vers)}` : "Non, l'aller seulement");
const basDePage = `Toutes les données du covoiturage seront effacées ${covoiturage.effacementTexte}.`;

// ------------------------------------------------------------------ le conducteur

function creerConducteur(racine, s, recharger, echec) {
  const bloc = racine.querySelector('[data-vue="conducteur"]');
  const el = {
    statut: bloc.querySelector('[data-c-statut]'),
    avis: bloc.querySelector('[data-c-avis]'),
    fiche: bloc.querySelector('[data-c-fiche]'),
    passagers: bloc.querySelector('[data-c-passagers]'),
    modifier: bloc.querySelector('[data-c-modifier]'),
    resa: bloc.querySelector('[data-c-reservations]'),
    basculer: bloc.querySelector('[data-c-basculer]'),
    annuler: bloc.querySelector('[data-c-annuler]'),
    annulerDebut: bloc.querySelector('[data-c-annuler-debut]'),
    annulerConfirmer: bloc.querySelector('[data-c-annuler-confirmer]'),
    annulerOui: bloc.querySelector('[data-c-annuler-oui]'),
  };
  const form = bloc.querySelector('[data-modifier]');
  const f = new Formulaire(form);
  const vers = form.querySelector('[data-retour-vers]');
  const compteur = form.querySelector('[data-compteur]');

  const majRetour = () => {
    vers.hidden = f.valeur('retour') !== 'oui';
    if (vers.hidden) f.effacer('retour_vers');
  };
  const majCompteur = () => { compteur.textContent = String(form.elements.namedItem('note').value.length); };
  form.addEventListener('change', (e) => { if (e.target.name === 'retour') majRetour(); });
  form.elements.namedItem('note').addEventListener('input', majCompteur);
  form.addEventListener('focusout', (e) => {
    const nom = e.target?.name;
    if (nom !== 'rendez_vous' && nom !== 'note') return;
    const v = f.valeur(nom);
    if (v) f.erreur(nom, regles[nom](v));
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); enregistrer(); });

  el.basculer.addEventListener('click', basculer);
  bloc.querySelector('[data-c-annuler-demander]').addEventListener('click', () => {
    avis(el.annulerConfirmer.querySelector('[data-confirmer-erreur]'), null);
    el.annulerDebut.hidden = true;
    el.annulerConfirmer.hidden = false;
    el.annulerConfirmer.querySelector('p').focus();
  });
  bloc.querySelector('[data-c-annuler-non]').addEventListener('click', () => {
    if (estOccupe(el.annulerOui)) return;
    el.annulerConfirmer.hidden = true;
    el.annulerDebut.hidden = false;
    el.annulerDebut.querySelector('button').focus();
  });
  el.annulerOui.addEventListener('click', annuler);

  function afficher(d, { message = null } = {}) {
    const t = d.trajet;
    const annule = t.statut === 'annule';
    const heure = heureTexte(t.depart);
    remplir(bloc, { 'c-titre': `Départ de ${t.secteur} vers ${heure}` });

    let statut = t.statut === 'clos' ? 'Réservations fermées' : 'Réservations ouvertes';
    if (annule) statut = 'Trajet annulé';
    else if (d.etat !== 'ouvert') statut = 'La soirée a commencé';
    el.statut.textContent = statut;
    el.statut.dataset.statut = annule ? 'annule' : d.etat !== 'ouvert' ? 'clos' : t.statut;

    el.fiche.replaceChildren();
    ligne(el.fiche, 'Départ de', t.secteur);
    ligne(el.fiche, 'Heure de départ', `${heure}, le 31 décembre`);
    ligne(el.fiche, 'Point de rendez-vous', t.rendez_vous || 'Non indiqué');
    ligne(el.fiche, 'Places', `${placesTexte(t.places)} offerte${t.places > 1 ? 's' : ''}, ${t.prises} réservée${t.prises > 1 ? 's' : ''}, ${t.libres} libre${t.libres > 1 ? 's' : ''}`);
    ligne(el.fiche, 'Retour', retourLigne(t));
    ligne(el.fiche, 'Ton mot', t.note || 'Aucun');
    ligne(el.fiche, 'Ton courriel', t.courriel);
    ligne(el.fiche, 'Ton téléphone', t.telephone || 'Non indiqué');

    const n = d.passagers.length;
    remplir(bloc, {
      'c-passagers-titre': annule ? "Les personnes prévenues de l'annulation" : 'Tes passagers',
      'c-passagers-aide': n === 0
        ? (annule
          ? "Personne n'avait réservé de place."
          : d.etat === 'ouvert'
            ? "Personne n'a encore réservé. Tu recevras un courriel à chaque réservation."
            : "Personne n'a réservé de place dans ce trajet.")
        : annule
          ? `${n > 1 ? 'Elles avaient' : 'Elle avait'} réservé une place dans ce trajet.`
          : `${personnes(n)}, ${placesTexte(t.prises)} en tout. Prends contact avec ${n > 1 ? 'chacune' : 'elle'} pour vous entendre sur le lieu exact et l'heure.`,
    });
    el.passagers.replaceChildren(...d.passagers.map((p) => {
      const li = document.createElement('li');
      li.className = 'passager';
      const nom = document.createElement('p');
      nom.className = 'passager-nom';
      nom.textContent = `${p.prenom}, ${placesTexte(p.places)}`;
      li.append(nom, contacts(p));
      return li;
    }));
    el.passagers.hidden = n === 0;

    // Changer le trajet
    el.modifier.hidden = !d.modifiable;
    if (d.modifiable) {
      form.elements.namedItem('depart').value = t.depart;
      form.elements.namedItem('rendez_vous').value = t.rendez_vous;
      form.elements.namedItem('note').value = t.note;
      form.querySelectorAll('input[name="places"]').forEach((r) => {
        r.checked = Number(r.value) === t.places;
        r.disabled = Number(r.value) < Math.max(1, t.prises);
      });
      form.querySelectorAll('input[name="retour"]').forEach((r) => { r.checked = r.value === (t.retour ? 'oui' : 'non'); });
      form.elements.namedItem('retour_vers').value = t.retour_vers ?? 'fin';
      remplir(bloc, {
        'm-places-aide': t.prises > 0
          ? `${placesTexte(t.prises)} ${t.prises > 1 ? 'sont' : 'est'} déjà réservée${t.prises > 1 ? 's' : ''} : tu ne peux pas descendre en dessous.`
          : 'Sans compter ta place de conducteur.',
      });
      majRetour();
      majCompteur();
      f.erreurs({}, { focus: false });
      f.message('');
    }

    // Fermer ou rouvrir les réservations
    el.resa.hidden = !d.modifiable;
    const clos = t.statut === 'clos';
    remplir(bloc, {
      'c-resa-titre': clos ? 'Rouvrir les réservations' : 'Fermer les réservations',
      'c-resa-texte': clos
        ? "Ton trajet s'affiche «\u00a0Complet\u00a0» dans la liste. Il te reste de la place ? Rouvre les réservations."
        : "Ta voiture est pleine, ou tu ne prends plus personne ? Ton trajet s'affichera «\u00a0Complet\u00a0» dans la liste. Les personnes qui ont déjà réservé gardent leur place.",
    });
    if (!estOccupe(el.basculer)) el.basculer.querySelector('[data-texte]').textContent = clos ? 'Rouvrir les réservations' : 'Fermer les réservations';

    // Annuler
    el.annuler.hidden = !d.annulable;
    el.annulerDebut.hidden = false;
    el.annulerConfirmer.hidden = true;
    remplir(bloc, {
      'c-annuler-texte': n > 0
        ? `Ton trajet disparaît de la liste, et ${n > 1 ? `les ${personnes(n)} qui ont réservé reçoivent` : `${d.passagers[0].prenom} reçoit`} un courriel.`
        : 'Ton trajet disparaît de la liste.',
      'c-annuler-question': `Annuler ton trajet pour de bon ? ${n > 0 ? `${n > 1 ? `Les ${personnes(n)} qui ont réservé recevront` : `${d.passagers[0].prenom} recevra`} un courriel. ` : ''}Tu ne pourras pas le rétablir.`,
    });

    let bas = basDePage;
    if (annule) bas = `Ce trajet est annulé. Tu peux en offrir un autre sur la page Venir ensemble. ${basDePage}`;
    else if (d.etat !== 'ouvert') bas = `La soirée a commencé : ton trajet ne peut plus être modifié, mais tu peux encore l'annuler. ${basDePage}`;
    remplir(bloc, { 'c-bas': bas });

    avis(el.avis, message?.texte ?? null, message?.ton);
  }

  /** Réponse d'une action refusée : soit on l'affiche dans le formulaire, soit on recharge la page. */
  function refus(r, montrer) {
    const d = r.data;
    if (reessayable(r)) { montrer(d.message, true); return; }
    if (['ferme', 'annule'].includes(d.code)) { recharger({ texte: d.message, ton: 'erreur' }); return; }
    if (['termine', 'lien_invalide', 'limite'].includes(d.code)) { echec(r); return; }
    montrer(d.message, false);
  }

  function valider() {
    const erreurs = {};
    const prises = s.donnees?.trajet?.prises ?? 0;
    for (const nom of CHAMPS_MODIFIER) {
      if (nom === 'retour_vers' && f.valeur('retour') !== 'oui') continue;
      const v = f.valeur(nom);
      let m;
      if (nom === 'places') {
        const n = Number(v);
        m = n >= Math.max(1, prises) && n <= covoiturage.placesMax ? '' : 'Choisis le nombre de places que tu offres.';
      } else {
        m = regles[nom](v);
      }
      if (m) erreurs[nom] = m;
    }
    return erreurs;
  }

  async function enregistrer() {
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
    donnees.set('action', 'modifier');
    donnees.set('jeton', s.jeton);
    if (f.valeur('retour') !== 'oui') donnees.delete('retour_vers');

    f.attente(true, 'Enregistrement en cours');
    const r = await appeler(donnees);
    f.attente(false);

    if (r.ok) {
      const d = r.data;
      s.donnees = d;
      afficher(d);
      const morceaux = ["C'est enregistré."];
      if (d.changements?.length) {
        if (d.prevenus > 0) morceaux.push(`${ontRecu(d.prevenus)} pour ${d.changements.join(', ')}.`);
        if (d.echecs > 0) morceaux.push(`${d.echecs > 1 ? `${d.echecs} courriels n'ont` : "1 courriel n'a"} pas pu partir : préviens tes passagers toi-même.`);
      }
      f.message(morceaux.join(' '), { ton: d.echecs > 0 ? 'erreur' : 'ok' });
      annoncer(morceaux.join(' '));
      return;
    }
    if (r.data.code === 'invalide') {
      const autres = f.erreurs(r.data.errors ?? {});
      f.message([r.data.message, ...autres].join(' '));
      return;
    }
    refus(r, (texte, reessai) => f.message(texte, reessai ? { action: { texte: 'Réessayer', faire: enregistrer } } : {}));
  }

  async function basculer() {
    if (estOccupe(el.basculer) || !s.donnees) return;
    const ouvrir = s.donnees.trajet.statut === 'clos';
    occuper(el.basculer, true, ouvrir ? 'Ouverture en cours' : 'Fermeture en cours');
    const r = await appeler({ action: ouvrir ? 'rouvrir' : 'fermer', jeton: s.jeton });
    occuper(el.basculer, false);
    if (r.ok) {
      afficher(r.data);
      el.basculer.focus();
      const texte = r.data.trajet.statut === 'clos'
        ? "Les réservations sont fermées : ton trajet s'affiche «\u00a0Complet\u00a0» dans la liste."
        : 'Les réservations sont rouvertes : ton trajet est de nouveau dans la liste.';
      avis(el.avis, texte, 'ok');
      annoncer(texte);
      return;
    }
    refus(r, (texte) => { avis(el.avis, texte, 'erreur'); annoncer(texte); });
  }

  async function annuler() {
    if (estOccupe(el.annulerOui)) return;
    occuper(el.annulerOui, true, 'Annulation en cours');
    const r = await appeler({ action: 'annuler', jeton: s.jeton });
    occuper(el.annulerOui, false);
    if (r.ok) {
      const d = r.data;
      const morceaux = [d.deja ? 'Ce trajet était déjà annulé.' : "C'est fait : ton trajet est annulé et n'est plus dans la liste."];
      if (!d.deja && d.prevenus > 0) morceaux.push(`${ontRecu(d.prevenus)}.`);
      if (!d.deja && d.echecs > 0) morceaux.push(`${d.echecs > 1 ? `${d.echecs} courriels n'ont` : "1 courriel n'a"} pas pu partir : préviens ces personnes toi-même.`);
      afficher(d, { message: { texte: morceaux, ton: d.echecs > 0 ? 'erreur' : 'ok' } });
      bloc.querySelector('h2').focus();
      annoncer(morceaux.join(' '));
      return;
    }
    refus(r, (texte) => avis(el.annulerConfirmer.querySelector('[data-confirmer-erreur]'), texte, 'erreur'));
  }

  return { afficher };
}

// ------------------------------------------------------------------ le passager

function creerPassager(racine, s, recharger, echec) {
  const bloc = racine.querySelector('[data-vue="passager"]');
  const el = {
    statut: bloc.querySelector('[data-p-statut]'),
    avis: bloc.querySelector('[data-p-avis]'),
    fiche: bloc.querySelector('[data-p-fiche]'),
    liberer: bloc.querySelector('[data-p-liberer]'),
    debut: bloc.querySelector('[data-p-liberer-debut]'),
    confirmer: bloc.querySelector('[data-p-liberer-confirmer]'),
    oui: bloc.querySelector('[data-p-liberer-oui]'),
    autres: bloc.querySelector('[data-p-autres]'),
  };

  bloc.querySelector('[data-p-liberer-demander]').addEventListener('click', () => {
    avis(el.confirmer.querySelector('[data-confirmer-erreur]'), null);
    el.debut.hidden = true;
    el.confirmer.hidden = false;
    el.confirmer.querySelector('p').focus();
  });
  bloc.querySelector('[data-p-liberer-non]').addEventListener('click', () => {
    if (estOccupe(el.oui)) return;
    el.confirmer.hidden = true;
    el.debut.hidden = false;
    el.debut.querySelector('button').focus();
  });
  el.oui.addEventListener('click', liberer);

  function afficher(d, { message = null } = {}) {
    const t = d.trajet;
    const c = d.conducteur;
    const p = d.place;
    const annule = t.statut === 'annule';
    const liberee = p.statut === 'liberee';
    const heure = heureTexte(t.depart);

    remplir(bloc, {
      'p-titre': annule ? `${c.prenom} a annulé ce trajet.` : liberee ? 'Tu as libéré ta place.' : `Ta place avec ${c.prenom}`,
    });
    el.statut.textContent = annule ? 'Trajet annulé' : liberee ? 'Place libérée' : 'Place réservée';
    el.statut.dataset.statut = annule ? 'annule' : liberee ? 'clos' : 'ouvert';

    el.fiche.replaceChildren();
    ligne(el.fiche, 'Conducteur', c.prenom);
    if (!annule && !liberee) {
      ligne(el.fiche, 'Son courriel', lienContact('courriel', c.courriel));
      ligne(el.fiche, 'Son téléphone', c.telephone ? lienContact('telephone', c.telephone) : 'Non indiqué');
    }
    ligne(el.fiche, 'Départ de', t.secteur);
    ligne(el.fiche, 'Heure de départ', `${heure}, le 31 décembre`);
    if (!annule && !liberee) ligne(el.fiche, 'Point de rendez-vous', t.rendez_vous || `À voir avec ${c.prenom}`);
    ligne(el.fiche, 'Retour', retourLigne(t));
    ligne(el.fiche, liberee ? 'Places libérées' : 'Places réservées pour toi', String(p.places));
    if (t.note) ligne(el.fiche, `Le mot de ${c.prenom}`, t.note);

    el.liberer.hidden = !d.liberable;
    el.debut.hidden = false;
    el.confirmer.hidden = true;
    remplir(bloc, {
      'p-liberer-texte': `Libère ta place : ${c.prenom} recevra un courriel, et quelqu'un d'autre pourra la prendre.`,
      'p-liberer-question': `Libérer ta place pour de bon ? ${c.prenom} recevra un courriel. Pour revenir ensuite, il faudra réserver de nouveau, s'il reste de la place.`,
    });
    el.autres.hidden = !(annule || liberee) || d.etat !== 'ouvert';

    let bas = basDePage;
    if (!annule && !liberee) bas = `Prends contact avec ${c.prenom} pour vous entendre sur le lieu exact et l'heure. ${basDePage}`;
    remplir(bloc, { 'p-bas': bas });

    avis(el.avis, message?.texte ?? null, message?.ton);
  }

  async function liberer() {
    if (estOccupe(el.oui)) return;
    occuper(el.oui, true, 'Un instant');
    const r = await appeler({ action: 'liberer', jeton: s.jeton });
    occuper(el.oui, false);
    if (r.ok) {
      const d = r.data;
      const prenom = d.conducteur.prenom;
      let texte;
      if (d.deja) texte = 'Cette place était déjà libérée.';
      else if (d.conducteur_prevenu === false) texte = `C'est fait : ta place est libérée. Le courriel pour ${prenom} n'a pas pu partir : préviens ${prenom} toi-même.`;
      else texte = `C'est fait : ta place est libérée. ${prenom} a reçu un courriel.`;
      afficher(d, { message: { texte, ton: d.conducteur_prevenu === false ? 'erreur' : 'ok' } });
      bloc.querySelector('h2').focus();
      annoncer(texte);
      return;
    }
    const d = r.data;
    if (['termine', 'lien_invalide', 'limite'].includes(d.code)) { echec(r); return; }
    if (d.code === 'annule') { recharger({ texte: d.message, ton: 'erreur' }); return; }
    avis(el.confirmer.querySelector('[data-confirmer-erreur]'), d.message, 'erreur');
  }

  return { afficher };
}
