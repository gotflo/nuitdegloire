// Outils communs aux deux pages du covoiturage (/covoiturage et /mon-covoiturage) :
// appel de l'API, erreurs par champ, état du bouton d'envoi, phase affichée, copie d'un lien.
// Aucun texte saisi par quelqu'un n'est jamais inséré avec innerHTML : seulement textContent.

import { covoiturage } from '../data/covoiturage.js';

export const MESSAGE_RESEAU = "Pas de connexion pour l'instant. Vérifie ton réseau, puis réessaie.";
export const MESSAGE_TECHNIQUE = 'Un problème technique de notre côté a empêché ta demande. Réessaie dans quelques minutes.';

/**
 * Appelle l'API. Ne lance jamais d'exception.
 * @returns {Promise<{ ok: boolean, status: number, data: any }>} status 0 : pas de réseau ou délai dépassé
 */
export async function appeler(champs = null, { delai = 25000 } = {}) {
  const controle = new AbortController();
  const minuterie = setTimeout(() => controle.abort(), delai);
  try {
    const init = { headers: { Accept: 'application/json' }, signal: controle.signal, credentials: 'same-origin', cache: 'no-store' };
    if (champs) {
      init.method = 'POST';
      if (champs instanceof FormData) {
        init.body = champs;
      } else {
        init.body = new FormData();
        for (const [cle, valeur] of Object.entries(champs)) init.body.append(cle, valeur ?? '');
      }
    }
    const r = await fetch(covoiturage.api, init);
    let data = null;
    try { data = await r.json(); } catch { data = null; }
    if (!data || typeof data !== 'object') {
      return { ok: false, status: r.status || 500, data: { code: 'reponse', message: MESSAGE_TECHNIQUE } };
    }
    if (!data.message && !r.ok) data.message = MESSAGE_TECHNIQUE;
    return { ok: r.ok && data.ok === true, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { code: 'reseau', message: MESSAGE_RESEAU } };
  } finally {
    clearTimeout(minuterie);
  }
}

/** Erreurs qu'un nouvel essai peut régler (réseau, serveur indisponible). */
export const reessayable = (r) => r.status === 0 || r.status >= 500;

/** Identifiant d'envoi : un double envoi ne crée jamais deux trajets ni deux réservations. */
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const placesTexte = (n) => `${n} place${n > 1 ? 's' : ''}`;
export const sansAccents = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Nettoie un texte comme le serveur : apostrophes droites, espaces regroupés. */
const APOSTROPHES = new RegExp(`[${String.fromCharCode(0x2018, 0x2019, 0x2bc, 0xb4)}]`, 'g');
export const nettoyer = (s) => String(s ?? '').replace(APOSTROPHES, "'").replace(/\s+/g, ' ').trim();

// ------------------------------------------------------------------ validation (mêmes règles que le serveur)

/** Même logique que Evh\Phone::normalize (numéros nord-américains à 10 chiffres, ou +indicatif). */
export function telephoneNormalise(v) {
  const NANP = /^1[2-9]\d{2}[2-9]\d{2}\d{4}$/;
  let s = String(v).trim().replace(/[\s().\-]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (s.startsWith('+')) {
    const d = s.slice(1);
    if (!/^[1-9]\d{7,14}$/.test(d) || (d[0] === '1' && !NANP.test(d))) return null;
    return `+${d}`;
  }
  if (!/^\d+$/.test(s)) return null;
  if (s.length === 10) s = `1${s}`;
  return NANP.test(s) ? `+${s}` : null;
}

const PRENOM = /^[\p{L}\p{M}]+(?:[ '.-]+[\p{L}\p{M}]+)*\.?$/u;
const COURRIEL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const COORDONNEES = [/[^\s@]+@[^\s@]+\.[a-z]{2,}/i, /(?:\d[\s().-]*){7,}/];
const LIEN = /https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(?:com|ca|org|net|info|biz|io|xyz|ru|fr)\b/i;
const REFUSES = /[<>{}\\]/;

export const regles = {
  prenom(v) {
    if (!v) return 'Indique ton prénom.';
    if (v.length > covoiturage.longueurs.prenom) return `Ton prénom est trop long (${covoiturage.longueurs.prenom} caractères au plus).`;
    if (!PRENOM.test(v)) return "Écris seulement ton prénom, avec des lettres, des espaces, des traits d'union ou des apostrophes.";
    return '';
  },
  courriel(v) {
    if (!v) return 'Indique ton courriel.';
    if (v.length > covoiturage.longueurs.courriel || !COURRIEL.test(v)) return 'Ce courriel ne semble pas valide. Vérifie-le, par exemple marie@exemple.com.';
    return '';
  },
  telephone(v) {
    if (!v) return '';
    return v.length <= covoiturage.longueurs.telephone && telephoneNormalise(v)
      ? ''
      : "Ce numéro ne semble pas valide. Écris les 10 chiffres, avec l'indicatif régional (par exemple 418).";
  },
  secteur(v) {
    const max = covoiturage.longueurs.secteur;
    if (!v) return "Indique d'où tu pars : une ville ou un quartier.";
    if (v.length < 2) return 'Écris le nom en entier, par exemple Jonquière.';
    if (v.length > max) return `Trop long : ${max} caractères au plus. Le nom de la ville ou du quartier suffit.`;
    if (REFUSES.test(v)) return 'Certains caractères ne sont pas acceptés (< > { } \\).';
    if (COORDONNEES.some((r) => r.test(v)) || LIEN.test(v)) return 'Écris seulement la ville ou le quartier : ce nom est visible par tous.';
    return '';
  },
  rendez_vous(v) {
    if (v.length > covoiturage.longueurs.rendez_vous) return `Trop long : ${covoiturage.longueurs.rendez_vous} caractères au plus.`;
    if (REFUSES.test(v)) return 'Certains caractères ne sont pas acceptés (< > { } \\).';
    return '';
  },
  depart: (v) => (covoiturage.departs.includes(v) ? '' : 'Choisis ton heure de départ.'),
  retour: (v) => (v === 'oui' || v === 'non' ? '' : 'Dis-nous si tu peux aussi ramener des gens après la soirée.'),
  retour_vers: (v) => (covoiturage.retours.some((r) => r.valeur === v) ? '' : 'Choisis vers quelle heure tu repars.'),
  note(v) {
    if (v.length > covoiturage.longueurs.note) return `Ton mot est trop long (${covoiturage.longueurs.note} caractères au plus).`;
    if (REFUSES.test(v)) return 'Certains caractères ne sont pas acceptés (< > { } \\).';
    if (COORDONNEES.some((r) => r.test(v))) return "Ce mot est visible par tous : n'y écris ni numéro de téléphone ni courriel. Tes passagers recevront tes coordonnées en privé.";
    if (LIEN.test(v)) return 'Les liens vers un site ne sont pas acceptés dans ce mot.';
    return '';
  },
};

// ------------------------------------------------------------------ formulaire

/**
 * Gère les erreurs par champ, l'état du bouton d'envoi et le message général d'un formulaire.
 * Chaque champ est enveloppé dans un élément [data-champ="nom"] qui contient un
 * <p class="champ-erreur" data-erreur="nom" id="..."> relié au champ par aria-describedby.
 */
export class Formulaire {
  constructor(form) {
    this.form = form;
    this.bouton = form.querySelector('[data-envoyer]');
    this.texteBouton = this.bouton?.querySelector('[data-texte]') ?? this.bouton;
    this.libelle = this.texteBouton?.textContent ?? '';
    this.avis = form.querySelector('[data-avis]');
    this.occupe = false;
    // Une erreur disparaît dès qu'on corrige le champ.
    form.addEventListener('input', (e) => this.effacer(e.target?.name));
    form.addEventListener('change', (e) => this.effacer(e.target?.name));
  }

  valeur(nom) {
    const el = this.form.elements.namedItem(nom);
    if (!el) return '';
    if (el instanceof RadioNodeList) return el.value;
    if (el.type === 'radio' || el.type === 'checkbox') return el.checked ? el.value : '';
    return nettoyer(el.value ?? '');
  }

  /** Marque le champ (ou chaque bouton radio d'un groupe) comme valide ou non. */
  marquer(nom, invalide) {
    const groupe = this.form.querySelector(`fieldset[data-champ="${nom}"]`);
    const cibles = groupe ? groupe.querySelectorAll('input') : [this.form.elements.namedItem(nom)];
    cibles.forEach((el) => { if (el instanceof Element) el.setAttribute('aria-invalid', invalide ? 'true' : 'false'); });
  }

  /** Élément à qui donner le focus pour corriger ce champ. */
  focusable(nom) {
    const groupe = this.form.querySelector(`fieldset[data-champ="${nom}"]`);
    if (groupe) return groupe.querySelector('input:checked:not(:disabled)') || groupe.querySelector('input:not(:disabled)');
    const el = this.form.elements.namedItem(nom);
    return el instanceof Element ? el : null;
  }

  effacer(nom) {
    if (!nom) return;
    const p = this.form.querySelector(`[data-erreur="${nom}"]`);
    if (!p || p.hidden) return;
    p.hidden = true;
    p.textContent = '';
    this.marquer(nom, false);
  }

  /** Affiche (ou retire) l'erreur d'un seul champ, sans toucher aux autres ni au focus. */
  erreur(nom, message) {
    const p = this.form.querySelector(`[data-erreur="${nom}"]`);
    if (!p) return;
    p.hidden = !message;
    p.textContent = message || '';
    this.marquer(nom, Boolean(message));
  }

  /**
   * Affiche les erreurs (toutes les autres sont effacées) et donne le focus au premier champ à corriger.
   * @returns {string[]} les erreurs qui n'ont pas de champ dans ce formulaire
   */
  erreurs(liste = {}, { focus = true } = {}) {
    const sansChamp = [];
    this.form.querySelectorAll('[data-erreur]').forEach((p) => {
      const nom = p.dataset.erreur;
      const message = liste[nom] || '';
      p.hidden = !message;
      p.textContent = message;
      this.marquer(nom, Boolean(message));
    });
    for (const [nom, message] of Object.entries(liste)) {
      if (!this.form.querySelector(`[data-erreur="${nom}"]`)) sansChamp.push(message);
    }
    if (focus) {
      const premier = [...this.form.querySelectorAll('[data-erreur]')].find((p) => !p.hidden);
      if (premier) this.focusable(premier.dataset.erreur)?.focus();
    }
    return sansChamp;
  }

  /** Message général sous le formulaire. ton : 'erreur', 'ok' ou 'info'. action : bouton facultatif. */
  message(texte, { ton = 'erreur', action = null } = {}) {
    if (!this.avis) return;
    this.avis.textContent = '';
    if (!texte) { this.avis.hidden = true; return; }
    this.avis.dataset.ton = ton;
    const p = document.createElement('p');
    p.textContent = texte;
    this.avis.append(p);
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-trait petit-btn';
      b.textContent = action.texte;
      b.addEventListener('click', action.faire);
      this.avis.append(b);
    }
    this.avis.hidden = false;
  }

  /** Bouton d'envoi : occupé pendant la demande (le focus reste dessus, les clics sont ignorés). */
  attente(oui, texte = 'Envoi en cours') {
    this.occupe = oui;
    this.form.setAttribute('aria-busy', oui ? 'true' : 'false');
    if (!this.bouton) return;
    this.bouton.setAttribute('aria-disabled', oui ? 'true' : 'false');
    this.bouton.classList.toggle('occupe', oui);
    if (this.texteBouton) this.texteBouton.textContent = oui ? texte : this.libelle;
  }
}

// ------------------------------------------------------------------ phase affichée

const PHASES = { avant: 'ouvert', pendant: 'ferme', apres: 'termine' };

/** ?phase= dans l'adresse : change seulement l'affichage, jamais les règles du serveur. */
export function etatForce() {
  return PHASES[new URLSearchParams(location.search).get('phase')] ?? null;
}

/** L'état affiché : celui forcé par ?phase=, sinon celui donné par le serveur. */
export function afficherEtat(etatServeur, { forcerServeur = false } = {}) {
  const etat = (!forcerServeur && etatForce()) || etatServeur;
  if (['ouvert', 'ferme', 'termine'].includes(etat)) document.documentElement.dataset.covoit = etat;
  return etat;
}

/** Avant la réponse du serveur, l'état se devine avec la phase déjà posée sur <html> par le gabarit. */
export function etatDevine() {
  return PHASES[document.documentElement.dataset.phase] ?? 'ouvert';
}

// ------------------------------------------------------------------ petits outils

/** Annonce un texte aux lecteurs d'écran (zone [data-annonce] de la page). */
export function annoncer(texte) {
  const zone = document.querySelector('[data-annonce]');
  if (!zone) return;
  zone.textContent = '';
  setTimeout(() => { zone.textContent = texte; }, 60);
}

/**
 * Copie le lien d'un champ ; écrit le résultat dans etat (zone aria-live).
 * Si le presse-papiers est refusé, l'ancienne méthode (sélection puis copie) prend le relais.
 */
export async function copier(champ, etat) {
  const dire = (t) => { if (etat) etat.textContent = t; };
  try {
    await navigator.clipboard.writeText(champ.value);
    dire('Lien copié. Colle-le dans tes notes ou envoie-le-toi.');
    return;
  } catch { /* on essaie autrement */ }
  champ.focus();
  champ.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  dire(ok
    ? 'Lien copié. Colle-le dans tes notes ou envoie-le-toi.'
    : 'Le lien est sélectionné : copie-le avec Ctrl+C (ou en le touchant longuement sur un téléphone).');
}

/** Lien mailto: et tel: construits sans HTML. */
export function lienContact(type, valeur) {
  const a = document.createElement('a');
  if (type === 'courriel') a.href = `mailto:${valeur}`;
  else a.href = `tel:${String(valeur).replace(/[^\d+]/g, '')}`;
  a.textContent = valeur;
  return a;
}

/** Remplit les éléments [data-x="nom"] d'un bloc avec des textes (jamais du HTML). */
export function remplir(bloc, valeurs) {
  for (const [cle, valeur] of Object.entries(valeurs)) {
    bloc.querySelectorAll(`[data-x="${cle}"]`).forEach((el) => { el.textContent = valeur ?? ''; });
  }
}

/** Montre un élément et cache ses frères du même groupe [data-vue]. */
export function vue(conteneur, nom) {
  conteneur.querySelectorAll(':scope > [data-vue]').forEach((el) => { el.hidden = el.dataset.vue !== nom; });
  return conteneur.querySelector(`:scope > [data-vue="${nom}"]`);
}
