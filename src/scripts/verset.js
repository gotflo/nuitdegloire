// « Un verset pour 2027 » : ouvert après minuit le 1er janvier (heure de Chicoutimi).
// Le verset tiré est gardé sur l'appareil : la même personne retrouve le même verset.

const SITE = 'https://nuitdegloire.vasesdhonneurchicoutimi.org';
const CLE = 'ndg-verset-2027';

// accents retirés : Marié et Marie reçoivent le même verset (signes combinants U+0300 à U+036F)
const accents = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g');
const normal = (s) => (s || '').trim().toLowerCase().normalize('NFD').replace(accents, '');

export function mountVerset() {
  const tete = document.querySelector('[data-ouverture]');
  if (!tete) return;
  const versets = window.__VERSETS__ || [];
  const q = new URLSearchParams(location.search);
  const ouvert = q.get('verset') === 'ouvert' || Date.now() >= Date.parse(tete.dataset.ouverture);

  const montre = (sel, oui) => document.querySelectorAll(sel).forEach((el) => { el.hidden = !oui; });
  montre('[data-texte-ferme], [data-ferme]', !ouvert);
  montre('[data-texte-ouvert], [data-ouvert]', ouvert);
  // un seul titre dans la page : son texte change à l'ouverture
  const titre = document.querySelector('[data-titre]');
  if (ouvert && titre?.dataset.titreOuvertTexte) titre.textContent = titre.dataset.titreOuvertTexte;
  if (!ouvert) {
    // page laissée ouverte avant minuit : elle s'ouvre d'elle-même à l'heure
    const reste = Date.parse(tete.dataset.ouverture) - Date.now();
    if (reste > 0 && reste < 864e5) setTimeout(() => location.reload(), reste + 1000);
  }
  if (!ouvert || !versets.length) return;

  const form = document.querySelector('[data-tirage]');
  const carte = document.querySelector('[data-carte]');
  const actions = document.querySelector('[data-carte-actions]');
  const etat = document.querySelector('[data-verset-etat]');
  const prenomInput = form.querySelector('#v-prenom');
  let courant = null;

  let gardes = {};
  try { gardes = JSON.parse(localStorage.getItem(CLE) || '{}'); } catch { gardes = {}; }

  const afficher = (prenom, v) => {
    courant = { prenom, ...v };
    carte.querySelector('[data-pour]').textContent = `${prenom},`;
    carte.querySelector('[data-texte]').textContent = `« ${v.texte} »`;
    carte.querySelector('[data-ref]').textContent = v.ref;
    carte.hidden = false;
    actions.hidden = false;
    const t = `Mon verset pour 2027, reçu à la Nuit de Gloire :\n\n« ${v.texte} »\n${v.ref}\n\nDécouvre le tien : ${SITE}/mon-verset`;
    document.querySelector('[data-verset-whatsapp]').href = `https://wa.me/?text=${encodeURIComponent(t)}`;
    carte.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const prenom = prenomInput.value.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!prenom) { prenomInput.focus(); etat.textContent = 'écris ton prénom d\'abord'; return; }
    etat.textContent = '';
    const cle = normal(prenom);
    let i = gardes[cle];
    if (typeof i !== 'number' || !versets[i]) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      i = a[0] % versets.length;
      gardes[cle] = i;
      try { localStorage.setItem(CLE, JSON.stringify(gardes)); } catch { /* rien */ }
    }
    afficher(prenom, versets[i]);
  });

  document.querySelector('[data-verset-copier]')?.addEventListener('click', async () => {
    if (!courant) return;
    try { await navigator.clipboard.writeText(`« ${courant.texte} »\n${courant.ref}`); etat.textContent = 'verset copié'; }
    catch { etat.textContent = 'copie impossible ici'; }
  });

  document.querySelector('[data-verset-image]')?.addEventListener('click', async () => {
    if (!courant) return;
    try {
      const f = await imageVerset(courant);
      const url = URL.createObjectURL(f);
      const a = document.createElement('a');
      a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      etat.textContent = 'image enregistrée, garde-la en fond d\'écran';
    } catch { etat.textContent = 'l\'image n\'a pas pu être créée ici'; }
  });
}

function lignes(ctx, texte, largeur) {
  const out = [];
  let l = '';
  for (const m of texte.split(' ')) {
    const essai = l ? `${l} ${m}` : m;
    if (ctx.measureText(essai).width > largeur && l) { out.push(l); l = m; } else l = essai;
  }
  if (l) out.push(l);
  return out;
}

async function imageVerset({ prenom, texte, ref }) {
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('italic 54px "Newsreader Variable"'),
    document.fonts.load('80px "Waiting for the Sunrise"'),
    document.fonts.load('40px Gloock'),
  ]).catch(() => {});
  const W = 1080, H = 1920; // format fond d'écran et statut
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1810'); g.addColorStop(0.6, '#160c08');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const h = ctx.createRadialGradient(W / 2, 420, 10, W / 2, 420, 700);
  h.addColorStop(0, 'rgba(242, 207, 99, 0.35)'); h.addColorStop(1, 'rgba(22, 12, 8, 0)');
  ctx.fillStyle = h; ctx.fillRect(0, 0, W, H);

  // petite flamme
  ctx.save();
  ctx.translate(W / 2, 430);
  const f = ctx.createLinearGradient(0, 70, 0, -110);
  f.addColorStop(0, '#c05c33'); f.addColorStop(0.4, '#f2a93b'); f.addColorStop(0.8, '#f2cf63'); f.addColorStop(1, '#fff1c9');
  ctx.fillStyle = f;
  ctx.beginPath();
  ctx.moveTo(0, -120);
  ctx.bezierCurveTo(25, -50, 70, -10, 52, 40);
  ctx.bezierCurveTo(40, 80, -40, 80, -52, 40);
  ctx.bezierCurveTo(-70, -10, -25, -50, 0, -120);
  ctx.fill();
  ctx.restore();

  const x = 110;
  ctx.fillStyle = '#f2cf63';
  ctx.font = '88px "Waiting for the Sunrise", "Newsreader Variable", cursive';
  ctx.fillText(`${prenom},`, x, 720);
  ctx.fillStyle = '#e6cfa3';
  ctx.font = 'italic 58px "Newsreader Variable", Georgia, serif';
  let y = 840;
  for (const l of lignes(ctx, `« ${texte} »`, W - 2 * x)) { ctx.fillText(l, x, y); y += 80; }
  ctx.fillStyle = '#d8b23f';
  ctx.font = '600 32px "Newsreader Variable", Georgia, serif';
  ctx.fillText(ref.toUpperCase(), x, y + 40);
  ctx.fillStyle = 'rgba(230, 207, 163, 0.7)';
  ctx.font = '44px Gloock, Georgia, serif';
  ctx.fillText('Mon verset pour 2027', x, H - 200);
  ctx.font = '28px "Newsreader Variable", Georgia, serif';
  ctx.fillText('Nuit de Gloire · Chicoutimi', x, H - 150);
  const blob = await new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/jpeg', 0.9));
  return new File([blob], 'mon-verset-2027.jpg', { type: 'image/jpeg' });
}
