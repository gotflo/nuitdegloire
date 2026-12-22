// J'y serai : la photo de la personne dans le visuel de la soirée, à enregistrer ou à partager.
// Tout se passe dans le navigateur : la photo ne quitte jamais l'appareil.
import { event } from '../data/event.js';
import { ajuste, chargerLogo } from './invitation.js';

const LIEN = 'https://nuitdegloire.vasesdhonneurchicoutimi.org/jy-serai';
const ADRESSE = `${event.place.street}, ${event.place.locality}`;
const W = 1080;

// cy : centre du cadran ; r : rayon de l'arche ; bas : fin de la photo ; titre : ligne de base du titre ; infos : haut du bloc du bas ; signature : ligne du logo de l'église
const FORMATS = {
  publication: { h: 1350, cy: 432, r: 306, bas: 965, titre: 1000, taille: 206, infos: 1098, logo: 340 },
  statut: { h: 1920, cy: 610, r: 376, bas: 1310, titre: 1350, taille: 236, infos: 1466, logo: 360, signature: 1772 },
};

// Le visuel suit la soirée, comme le reste du site.
const TITRES = { avant: "J'y serai", pendant: "J'y suis", apres: "J'y étais" };
const phase = () => (TITRES[document.documentElement.dataset.phase] ? document.documentElement.dataset.phase : 'avant');

const ZOOM_MAX = 4;
// Au-delà, une photo de téléphone pèse trop lourd en mémoire sans rien apporter à l'image.
const COTE_MAX = 4096;
// L'aperçu se dessine en 1080 px de large, l'image à garder deux fois plus grande :
// 2160 x 2700 pour une publication, 2160 x 3840 (4K) pour un statut.
const ECHELLE_IMAGE = 2;

const borne = (v, min, max) => Math.min(max, Math.max(min, v));
const toile = (l, h) => Object.assign(document.createElement('canvas'), { width: l, height: h });

// Une couche du visuel : tout s'y dessine aux mesures de 1080 px, quelle que soit sa taille réelle.
function couche(f, echelle) {
  const c = toile(W * echelle, f.h * echelle).getContext('2d');
  c.scale(echelle, echelle);
  c.imageSmoothingQuality = 'high';
  return c;
}
const poser = (c, dessus, f) => c.drawImage(dessus.canvas, 0, 0, W, f.h);

// le logo de l'église, le même que dans l'en-tête
async function chargerLogoEglise() {
  const img = new Image();
  img.src = '/img/vh-or.png';
  await img.decode();
  return img;
}

export function mountJySerai() {
  const racine = document.querySelector('[data-jyserai]');
  if (!racine) return;
  const $ = (nom) => racine.querySelector(`[data-${nom}]`);
  const canvas = $('visuel');
  const cadre = $('cadre');
  const prise = $('prise');
  const choisir = $('choisir');
  const fichierPhoto = $('fichier');
  const prenom = $('prenom');
  const zoom = $('zoom');
  const etat = $('etat');
  const btnPartager = $('partager');
  const ctx = canvas.getContext('2d');

  let format = 'publication';
  let photo = null;
  let vue = { zoom: 1, x: 0, y: 0 };
  let couches = null;
  const logos = { soiree: null, eglise: null };
  let image = null;
  let minuterie = 0;
  let demande = 0;

  const dire = (msg) => { etat.textContent = msg; };
  const nom = () => prenom.value.replace(/\s+/g, ' ').trim().slice(0, 30);
  const zone = () => { const f = FORMATS[format]; return { x: W / 2 - f.r, y: f.cy - f.r, l: 2 * f.r, h: f.bas - f.cy + f.r }; };

  // ---------- Dessin ----------

  // Le fond et le cadre ne changent qu'avec le format, le prénom ou la phase : on les garde, et seule la photo est redessinée.
  function preparer() {
    const f = FORMATS[format];
    canvas.width = W;
    canvas.height = f.h;
    canvas.style.aspectRatio = `${W} / ${f.h}`;
    const z = zone();
    Object.assign(cadre.style, {
      left: `${(z.x / W) * 100}%`, top: `${(z.y / f.h) * 100}%`, width: `${(z.l / W) * 100}%`, height: `${(z.h / f.h) * 100}%`,
    });
    couches = { fond: couche(f, 1), photo: couche(f, 1), dessus: couche(f, 1) };
    dessinerFond(couches.fond, f);
    dessinerDessus(couches.dessus, f, nom(), logos, 1);
    dessiner();
  }

  function mesures() {
    const z = zone();
    const echelle = Math.max(z.l / photo.width, z.h / photo.height) * vue.zoom;
    const l = photo.width * echelle, h = photo.height * echelle;
    return { z, l, h, libreX: l - z.l, libreY: h - z.h };
  }

  function dessiner() {
    demande = 0;
    if (!couches) return;
    const f = FORMATS[format];
    poser(ctx, couches.fond, f);
    if (photo) {
      dessinerPhoto(couches.photo, f);
      poser(ctx, couches.photo, f);
    }
    poser(ctx, couches.dessus, f);
  }

  function dessinerPhoto(p, f) {
    const { z, l, h, libreX, libreY } = mesures();
    vue.x = borne(vue.x, -libreX, 0);
    vue.y = borne(vue.y, -libreY, 0);
    p.clearRect(0, 0, W, f.h);
    p.save();
    arche(p, f, f.r, f.bas);
    p.clip();
    p.drawImage(photo, z.x + vue.x, z.y + vue.y, l, h);
    p.restore();
    fondre(p, f);
  }

  // L'image à garder est redessinée en grand, pas agrandie à partir de l'aperçu.
  function dessinerImage() {
    const f = FORMATS[format];
    const c = couche(f, ECHELLE_IMAGE);
    const calque = couche(f, ECHELLE_IMAGE);
    dessinerFond(c, f);
    dessinerPhoto(calque, f);
    poser(c, calque, f);
    calque.clearRect(0, 0, W, f.h);
    dessinerDessus(calque, f, nom(), logos, ECHELLE_IMAGE);
    poser(c, calque, f);
    // la mémoire d'un canvas n'est rendue tout de suite sur iPhone que si on le vide
    calque.canvas.width = 0;
    return c.canvas;
  }

  // Après chaque changement, l'image finale se prépare d'avance :
  // les téléphones refusent d'ouvrir le partage si l'on attend trop longtemps après le toucher.
  function change({ tout = false } = {}) {
    image = null;
    dire('');
    clearTimeout(minuterie);
    majLiens();
    if (tout) preparer(); else if (!demande) demande = requestAnimationFrame(dessiner);
    if (photo) minuterie = setTimeout(() => { fabriquer().catch(() => {}); }, 450);
  }

  function fabriquer() {
    if (!image) {
      const grande = dessinerImage();
      const essai = new Promise((ok, ko) => grande.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/jpeg', 0.95))
        .then((b) => new File([b], nomFichier(), { type: 'image/jpeg' }))
        .finally(() => { grande.width = 0; });
      essai.catch(() => { if (image === essai) image = null; });
      image = essai;
    }
    return image;
  }

  const nomFichier = () => {
    const n = nom().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `jy-serai-nuit-de-gloire${n ? `-${n}` : ''}.jpg`;
  };

  // ---------- Photo ----------

  async function charger(fichier) {
    if (!fichier) return;
    dire('je prépare ta photo');
    const url = URL.createObjectURL(fichier);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const r = Math.min(1, COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const c = toile(Math.max(1, Math.round(img.naturalWidth * r)), Math.max(1, Math.round(img.naturalHeight * r)));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      photo = c;
    } catch {
      dire("cette photo ne s'ouvre pas ici, essaie avec une autre (JPG ou PNG)");
      return;
    } finally {
      URL.revokeObjectURL(url);
    }
    recentrer();
    racine.classList.add('a-photo');
    choisir.hidden = true;
    prise.hidden = false;
    racine.querySelectorAll('[data-avec-photo]').forEach((el) => { el.hidden = false; });
    change();
    dire('');
  }

  function recentrer() {
    vue = { zoom: 1, x: 0, y: 0 };
    zoom.value = '1';
    if (!photo) return;
    const { libreX, libreY } = mesures();
    // un visage est plus souvent dans le haut d'une photo
    vue.x = -libreX / 2;
    vue.y = -libreY * 0.3;
  }

  // Agrandit autour d'un point du visuel, pour que ce qui est sous les doigts y reste.
  function zoomer(valeur, px, py) {
    if (!photo) return;
    const z = zone();
    const ax = (px ?? z.x + z.l / 2) - z.x, ay = (py ?? z.y + z.h / 2) - z.y;
    const nouveau = borne(valeur, 1, ZOOM_MAX);
    const k = nouveau / vue.zoom;
    vue = { zoom: nouveau, x: ax - (ax - vue.x) * k, y: ay - (ay - vue.y) * k };
    zoom.value = String(nouveau);
    change();
  }

  const point = (e) => {
    const b = canvas.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * canvas.height };
  };
  const doigts = new Map();
  const milieu = () => {
    const [a, b] = [...doigts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  prise.addEventListener('pointerdown', (e) => {
    if (e.button || doigts.size === 2) return;
    prise.setPointerCapture(e.pointerId);
    doigts.set(e.pointerId, point(e));
  });
  prise.addEventListener('pointermove', (e) => {
    if (!doigts.has(e.pointerId)) return;
    const p = point(e);
    if (doigts.size === 1) {
      const avant = doigts.get(e.pointerId);
      vue.x += p.x - avant.x;
      vue.y += p.y - avant.y;
      doigts.set(e.pointerId, p);
      change();
      return;
    }
    const m = milieu();
    doigts.set(e.pointerId, p);
    const n = milieu();
    vue.x += n.x - m.x;
    vue.y += n.y - m.y;
    zoomer(vue.zoom * (n.d / Math.max(m.d, 1)), n.x, n.y);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => prise.addEventListener(t, (e) => doigts.delete(e.pointerId)));
  prise.addEventListener('keydown', (e) => {
    const pas = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!pas) return;
    e.preventDefault();
    vue.x += pas[0];
    vue.y += pas[1];
    change();
  });

  zoom.addEventListener('input', () => zoomer(Number(zoom.value)));
  $('recentrer').addEventListener('click', () => { recentrer(); change(); });
  racine.querySelectorAll('[data-ouvrir]').forEach((b) => b.addEventListener('click', () => fichierPhoto.click()));
  fichierPhoto.addEventListener('change', () => {
    charger(fichierPhoto.files[0]);
    // la même photo peut être choisie deux fois de suite
    fichierPhoto.value = '';
  });
  const scene = $('scene');
  scene.addEventListener('dragover', (e) => e.preventDefault());
  scene.addEventListener('drop', (e) => { e.preventDefault(); charger(e.dataTransfer?.files?.[0]); });

  racine.querySelectorAll('input[name="format"]').forEach((i) => i.addEventListener('change', () => {
    if (!i.checked) return;
    // le cadrage garde le même point de la photo au centre de l'arche
    let centre = null;
    if (photo) { const m = mesures(); centre = { x: (m.z.l / 2 - vue.x) / m.l, y: (m.z.h / 2 - vue.y) / m.h }; }
    format = i.value;
    if (centre) { const m = mesures(); vue.x = m.z.l / 2 - centre.x * m.l; vue.y = m.z.h / 2 - centre.y * m.h; }
    change({ tout: true });
  }));
  prenom.addEventListener('input', () => {
    try { localStorage.setItem('ndg-invitation', JSON.stringify({ de: nom() })); } catch { /* rien */ }
    change({ tout: true });
  });
  // le prénom déjà écrit sur la page Inviter (gardé sur cet appareil seulement)
  try { prenom.value ||= (JSON.parse(localStorage.getItem('ndg-invitation') || '{}').de || '').slice(0, 30); } catch { /* rien */ }

  // ---------- Enregistrer et partager ----------

  const message = () => [
    ...(phase() === 'apres'
      ? ["J'y étais ! La Nuit de Gloire, le 31 décembre à Chicoutimi.", `Et toi ? ${LIEN}`]
      : [`${TITRES[phase()]} ! Nuit de Gloire, jeudi 31 décembre dès 21 h, au ${ADRESSE}. Entrée libre.`,
        `Et toi, tu viens ? Fais ton visuel ici : ${LIEN}`]),
    ...(nom() ? ['', nom()] : []),
  ].join('\n');

  const partageable = (f) => { try { return !!navigator.canShare?.({ files: [f] }); } catch { return false; } };
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // les navigateurs intégrés à Facebook, Messenger et Instagram bloquent les téléchargements
  const integre = /FBAN|FBAV|Messenger|Instagram|; wv\)/.test(navigator.userAgent);

  if (partageable(new File([''], 'essai.jpg', { type: 'image/jpeg' }))) {
    btnPartager.hidden = false;
    $('aide-partage').hidden = false;
  }

  // Les mêmes envois que sur la page Inviter : ces liens portent le message, pas l'image.
  const liens = Object.fromEntries([...racine.querySelectorAll('[data-lien]')].map((a) => [a.dataset.lien, a]));
  const majLiens = () => {
    const t = encodeURIComponent(message());
    liens.whatsapp.href = `https://wa.me/?text=${t}`;
    liens.sms.href = `sms:?&body=${t}`;
    liens.courriel.href = `mailto:?subject=${encodeURIComponent(`${TITRES[phase()]} : Nuit de Gloire, le 31 décembre`)}&body=${t}`;
    liens.messenger.href = `fb-messenger://share/?link=${encodeURIComponent(LIEN)}`;
  };
  // Messenger : seulement sur téléphone, où l'application peut s'ouvrir.
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) liens.messenger.hidden = false;
  Object.values(liens).forEach((a) => a.addEventListener('click', () => dire('merci de faire briller la lampe !')));

  async function partager(donnees, merci) {
    try {
      await navigator.share(donnees);
      dire(merci);
      return true;
    } catch (e) {
      return e?.name === 'AbortError';
    }
  }

  btnPartager.addEventListener('click', async () => {
    try {
      const f = await fabriquer();
      if (!(await partager({ files: [f], text: message() }, 'merci de faire briller la lampe !'))) dire("le partage n'a pas marché, enregistre plutôt l'image");
    } catch { dire("l'image n'a pas pu être créée sur cet appareil"); }
  });

  const apercu = $('apercu');
  function montrer(f) {
    const lecteur = new FileReader();
    lecteur.onload = () => { apercu.querySelector('img').src = lecteur.result; apercu.showModal(); };
    lecteur.readAsDataURL(f);
  }
  $('fermer').addEventListener('click', () => apercu.close());

  $('enregistrer').addEventListener('click', async () => {
    try {
      const f = await fabriquer();
      if (integre) { montrer(f); return; }
      // sur iPhone, seul le menu de partage range l'image dans Photos
      if (ios) {
        if (!partageable(f) || !(await partager({ files: [f] }, ''))) montrer(f);
        return;
      }
      const url = URL.createObjectURL(f);
      const a = Object.assign(document.createElement('a'), { href: url, download: f.name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      dire('image enregistrée, tu peux la mettre en statut');
    } catch { dire("l'image n'a pas pu être créée sur cet appareil"); }
  });

  $('copier').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(message()); dire('message copié, colle-le où tu veux'); }
    catch { dire('copie impossible ici'); }
  });

  // ---------- Départ ----------

  new MutationObserver(() => change({ tout: true })).observe(document.documentElement, { attributeFilter: ['data-phase'] });
  preparer();
  Promise.all([
    chargerLogo().then((l) => { logos.soiree = l; }),
    chargerLogoEglise().then((l) => { logos.eglise = l; }),
    document.fonts.load('200px Gloock', "J'y serai étais"),
    document.fonts.load('600 30px "Newsreader Variable"'),
    document.fonts.load('90px "Waiting for the Sunrise"'),
  ].map((p) => p.catch(() => {}))).then(() => change({ tout: true }));
}

// ---------- Les éléments du visuel ----------

const TEXTE = '"Newsreader Variable", Georgia, serif';
const MAIN = (t) => `${t}px "Waiting for the Sunrise", "Newsreader Variable", cursive`;

function arche(c, f, r, bas) {
  c.beginPath();
  c.moveTo(W / 2 - r, bas);
  c.lineTo(W / 2 - r, f.cy);
  c.arc(W / 2, f.cy, r, Math.PI, 0);
  c.lineTo(W / 2 + r, bas);
}

// Efface peu à peu le bas d'une couche : la photo et l'arche se perdent dans la nuit, sous le titre.
function fondre(c, f) {
  const g = c.createLinearGradient(0, f.bas - 340, 0, f.bas - 8);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(0.5, 'rgba(0, 0, 0, 0.74)');
  g.addColorStop(1, 'rgba(0, 0, 0, 1)');
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = g;
  c.fillRect(0, f.bas - 340, W, f.h);
  c.restore();
}

// Hasard toujours pareil : le visuel ne change pas d'un dessin à l'autre.
function hasard(graine) {
  let s = graine;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function feu(c, x, y, rayon, graine, force) {
  const h = hasard(graine);
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + h() * 0.12;
    const fin = rayon * (0.62 + h() * 0.38), debut = rayon * (0.16 + h() * 0.12);
    const chute = fin * 0.1;
    const g = c.createLinearGradient(Math.cos(a) * debut, Math.sin(a) * debut, Math.cos(a) * fin, Math.sin(a) * fin + chute);
    g.addColorStop(0, 'rgba(192, 92, 51, 0)');
    g.addColorStop(0.7, `rgba(216, 178, 63, ${force * 0.7})`);
    g.addColorStop(1, `rgba(255, 241, 201, ${force})`);
    c.strokeStyle = g;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(Math.cos(a) * debut, Math.sin(a) * debut);
    c.quadraticCurveTo(Math.cos(a) * fin * 0.7, Math.sin(a) * fin * 0.7 - chute * 0.4, Math.cos(a) * fin, Math.sin(a) * fin + chute);
    c.stroke();
    c.fillStyle = `rgba(255, 241, 201, ${force})`;
    c.beginPath();
    c.arc(Math.cos(a) * fin, Math.sin(a) * fin + chute, 1.6 + h() * 1.6, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function halo(c, f, x, y, r, couleurs) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  couleurs.forEach(([p, v]) => g.addColorStop(p, v));
  c.fillStyle = g;
  c.fillRect(0, 0, W, f.h);
}

function dessinerFond(c, f) {
  const g = c.createLinearGradient(0, 0, 0, f.h);
  g.addColorStop(0, '#29170f');
  g.addColorStop(0.55, '#331e14');
  g.addColorStop(1, '#160c08');
  c.fillStyle = g;
  c.fillRect(0, 0, W, f.h);
  halo(c, f, W / 2, f.cy, f.r * 2.1, [[0, 'rgba(242, 207, 99, 0.34)'], [0.5, 'rgba(192, 92, 51, 0.26)'], [1, 'rgba(192, 92, 51, 0)']]);
  halo(c, f, W / 2, f.bas, 620, [[0, 'rgba(192, 92, 51, 0.32)'], [1, 'rgba(192, 92, 51, 0)']]);

  feu(c, 78, f.cy - f.r * 0.5, 138, 11, 0.85);
  feu(c, W - 84, f.cy - f.r * 0.9, 128, 23, 0.8);
  feu(c, W - 40, f.cy + f.r * 0.22, 104, 37, 0.5);
  feu(c, 30, f.cy + f.r * 0.5, 92, 51, 0.45);

  const h = hasard(7);
  for (let i = 0; i < 120; i++) {
    const x = h() * W, y = h() * f.h, r = 0.8 + h() * 2.4;
    c.fillStyle = `rgba(242, 207, 99, ${0.1 + h() * 0.4})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  // l'intérieur de l'arche, tant qu'il n'y a pas de photo
  const d = couche(f, 1);
  arche(d, f, f.r, f.bas);
  d.fillStyle = '#4a2a1d';
  d.fill();
  fondre(d, f);
  poser(c, d, f);
}

function dessinerDessus(c, f, prenom, logos, echelle) {
  const cx = W / 2;
  const large = Math.round(f.r * 0.23);
  const or = c.createLinearGradient(cx - f.r, f.cy - f.r, cx + f.r, f.bas);
  [[0, '#fff1c9'], [0.25, '#d8b23f'], [0.5, '#f2cf63'], [0.75, '#b98a2a'], [1, '#f2cf63']].forEach(([p, v]) => or.addColorStop(p, v));

  // Le haut de l'arche est le cadran de l'horloge du logo : la personne se tient à minuit.
  c.beginPath();
  c.arc(cx, f.cy, f.r + large, Math.PI, 0);
  c.arc(cx, f.cy, f.r, 0, Math.PI, true);
  c.closePath();
  c.fillStyle = 'rgba(41, 23, 15, 0.82)';
  c.fill();
  c.strokeStyle = or;
  c.lineWidth = 7;
  arche(c, f, f.r, f.bas);
  c.stroke();
  c.lineWidth = 3;
  arche(c, f, f.r + large, f.bas);
  c.stroke();

  for (let m = -15; m <= 15; m++) {
    const heure = m % 5 === 0;
    c.save();
    c.translate(cx, f.cy);
    c.rotate((m * Math.PI) / 30);
    c.fillStyle = heure ? '#f2cf63' : 'rgba(216, 178, 63, 0.75)';
    if (heure) c.fillRect(-2, -f.r - large + 3, 4, 12); else c.fillRect(-1, -f.r - large + 3, 2, 8);
    if (heure) {
      c.font = `${Math.round(large * 0.56)}px Gloock, Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(['IX', 'X', 'XI', 'XII', 'I', 'II', 'III'][m / 5 + 3], 0, -f.r - large * 0.42);
    }
    c.restore();
  }
  fondre(c, f);

  // l'éclat de minuit
  const ey = f.cy - f.r - large;
  const lueur = c.createRadialGradient(cx, ey, 0, cx, ey, 70);
  lueur.addColorStop(0, 'rgba(255, 241, 201, 0.95)');
  lueur.addColorStop(0.25, 'rgba(242, 207, 99, 0.45)');
  lueur.addColorStop(1, 'rgba(242, 207, 99, 0)');
  c.fillStyle = lueur;
  c.fillRect(cx - 70, ey - 70, 140, 140);
  c.fillStyle = '#fff1c9';
  [[58, 4], [4, 42]].forEach(([a, b]) => {
    c.beginPath();
    c.moveTo(cx - a, ey);
    c.quadraticCurveTo(cx, ey, cx, ey - b);
    c.quadraticCurveTo(cx, ey, cx + a, ey);
    c.quadraticCurveTo(cx, ey, cx, ey + Math.min(b, 16));
    c.quadraticCurveTo(cx, ey, cx - a, ey);
    c.fill();
  });

  // le titre
  const titre = TITRES[phase()];
  // les ombres d'un canvas ne suivent pas son échelle, contrairement au reste
  const ombre = (flou, force) => { c.shadowColor = `rgba(22, 12, 8, ${force})`; c.shadowBlur = flou * echelle; c.shadowOffsetY = 4 * echelle; };
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const encre = c.createLinearGradient(0, f.titre - f.taille * 0.75, 0, f.titre + f.taille * 0.2);
  [[0, '#fff1c9'], [0.45, '#f2cf63'], [1, '#d8b23f']].forEach(([p, v]) => encre.addColorStop(p, v));
  c.save();
  ombre(34, 0.85);
  c.fillStyle = encre;
  ajuste(c, titre, f.taille, 90, (n) => `${n}px Gloock, Georgia, serif`, W - 150);
  c.fillText(titre, cx, f.titre);
  const demi = c.measureText(titre).width / 2;
  c.restore();

  c.save();
  ombre(16, 0.95);
  c.fillStyle = '#fff1c9';
  if (prenom) {
    c.save();
    ajuste(c, prenom, 92, 40, MAIN, 620);
    c.translate(cx, f.titre - f.taille * 0.86);
    c.rotate(-0.045);
    // deux passages : l'ombre doit suffire même sur un vêtement blanc
    c.fillText(prenom, 0, 0);
    c.fillText(prenom, 0, 0);
    c.restore();
  }
  c.font = MAIN(74);
  c.textAlign = 'right';
  c.translate(cx + demi, f.titre + 74);
  c.rotate(-0.05);
  c.fillText('et toi ?', 0, 0);
  c.restore();

  // le bas : le logo officiel, puis l'essentiel
  const marge = 84;
  const { soiree, eglise } = logos;
  const hauteur = (img, l) => (l * img.naturalHeight) / img.naturalWidth;
  if (soiree) c.drawImage(soiree, marge, f.infos, f.logo, hauteur(soiree, f.logo));
  const x = marge + f.logo + 46;
  const largeur = W - marge - x;
  const lignes = phase() === 'apres'
    ? [['600', 38, '#f2cf63', event.dateLabel]]
    : [['600', 38, '#f2cf63', 'Jeudi 31 décembre, dès 21 h'], ['400', 34, '#f3e8d4', ADRESSE], ['400', 34, '#f3e8d4', 'Entrée libre']];
  if (!f.signature) lignes.push(['400', 30, '#e6cfa3', event.host]);
  lignes.push(['400', 25, '#e6cfa3', LIEN.replace('https://', '').replace('/jy-serai', '')]);
  c.textAlign = 'left';
  let y = f.infos + (f.signature ? 66 : 46);
  for (const [graisse, taille, couleur, texte] of lignes) {
    c.fillStyle = couleur;
    ajuste(c, texte, taille, 18, (n) => `${graisse} ${n}px ${TEXTE}`, largeur);
    c.fillText(texte, x, y);
    y += f.signature ? 46 : 43;
  }

  // Le logo de l'église : dans le coin d'une publication, en signature sous un statut, qui a plus de place
  // (le haut d'un statut est caché par le nom de la personne dans WhatsApp).
  if (!eglise) return;
  if (!f.signature) { c.drawImage(eglise, 56, 50, 112, hauteur(eglise, 112)); return; }
  const l = 96;
  ajuste(c, event.host, 36, 24, (n) => `${n}px Gloock, Georgia, serif`, 700);
  const total = l + 28 + c.measureText(event.host).width;
  const debut = (W - total) / 2;
  c.drawImage(eglise, debut, f.signature - hauteur(eglise, l) / 2, l, hauteur(eglise, l));
  c.fillStyle = '#e6cfa3';
  c.textBaseline = 'middle';
  c.fillText(event.host, debut + l + 28, f.signature + 2);
  c.textBaseline = 'alphabetic';
}
