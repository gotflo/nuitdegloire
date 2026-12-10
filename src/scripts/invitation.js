// Invitation personnalisée : aperçu en direct, liens d'envoi et image à télécharger.
// Tout se passe dans le navigateur : rien n'est envoyé à notre serveur.

const SITE = 'https://nuitdegloire.vasesdhonneurchicoutimi.org';
const MOTS = [];

const propre = (s) => (s || '').replace(/\s+/g, ' ').trim().slice(0, 40);

export function mountInvitation() {
  const form = document.querySelector('[data-invitation]');
  if (!form) return;
  form.querySelectorAll('.mot span').forEach((s, i) => { if (i < 3) MOTS.push(s.textContent.trim()); });

  const pour = form.querySelector('#inv-pour');
  const de = form.querySelector('#inv-de');
  const libre = form.querySelector('#inv-libre');
  const zoneLibre = form.querySelector('[data-mot-libre]');
  const elSalut = document.querySelector('[data-salut]');
  const elMot = document.querySelector('[data-mot]');
  const elSigne = document.querySelector('[data-signe]');
  const etat = document.querySelector('[data-etat]');
  const liens = Object.fromEntries([...document.querySelectorAll('[data-lien]')].map((a) => [a.dataset.lien, a]));
  const btnPartager = document.querySelector('[data-partager]');

  // On reprend les prénoms de la dernière fois (gardés sur cet appareil seulement).
  try {
    const g = JSON.parse(localStorage.getItem('ndg-invitation') || '{}');
    if (g.de && !de.value) de.value = g.de;
  } catch { /* rien */ }

  const choix = () => form.querySelector('input[name="mot"]:checked')?.value ?? '0';
  const mot = () => {
    const c = choix();
    if (c === 'libre') return (libre.value || '').trim() || 'Viens passer minuit avec moi à la Nuit de Gloire.';
    return MOTS[Number(c)] || MOTS[0];
  };
  const lienPerso = () => {
    const u = new URL(SITE + '/');
    if (propre(pour.value)) u.searchParams.set('pour', propre(pour.value));
    if (propre(de.value)) u.searchParams.set('de', propre(de.value));
    return u.href;
  };
  const texte = () => {
    const p = propre(pour.value);
    const d = propre(de.value);
    return [
      p ? `${p},` : 'Bonjour,',
      '',
      mot(),
      '',
      'Nuit de Gloire, jeudi 31 décembre dès 21 h',
      '70, rue Racine Est, Chicoutimi. Entrée libre.',
      `Tout est ici : ${lienPerso()}`,
      ...(d ? ['', d] : []),
    ].join('\n');
  };

  const maj = () => {
    const p = propre(pour.value);
    const d = propre(de.value);
    elSalut.textContent = p ? `${p},` : 'Bonjour,';
    elMot.textContent = mot();
    elSigne.textContent = d ? d : '';
    zoneLibre.hidden = choix() !== 'libre';
    const t = encodeURIComponent(texte());
    liens.whatsapp.href = `https://wa.me/?text=${t}`;
    liens.sms.href = `sms:?&body=${t}`;
    liens.courriel.href = `mailto:?subject=${encodeURIComponent(p ? `${p}, je t'invite à la Nuit de Gloire` : 'Je t\'invite à la Nuit de Gloire')}&body=${t}`;
    liens.messenger.href = `fb-messenger://share/?link=${encodeURIComponent(lienPerso())}`;
    try { localStorage.setItem('ndg-invitation', JSON.stringify({ de: d })); } catch { /* rien */ }
  };
  form.addEventListener('input', maj);
  form.addEventListener('change', maj);
  form.addEventListener('submit', (e) => e.preventDefault());
  maj();

  const dire = (msg) => { if (etat) etat.textContent = msg; };

  // Messenger : seulement sur téléphone, où l'application peut s'ouvrir.
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) liens.messenger.hidden = false;

  // Partage natif du téléphone (WhatsApp, Messenger, Messages, etc.).
  if (navigator.share) {
    btnPartager.hidden = false;
    btnPartager.addEventListener('click', async () => {
      try {
        const fichier = await fabriquerImage(propre(pour.value), mot(), propre(de.value)).catch(() => null);
        const donnees = { title: 'Nuit de Gloire', text: texte() };
        if (fichier && navigator.canShare?.({ files: [fichier] })) donnees.files = [fichier];
        await navigator.share(donnees);
        dire('envoyée, merci de faire briller la lampe !');
      } catch (e) {
        if (e?.name !== 'AbortError') dire('le partage n\'a pas marché, essaie un autre bouton');
      }
    });
  }

  document.querySelector('[data-copier]')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(texte()); dire('message copié, colle-le où tu veux'); }
    catch { dire('copie impossible ici, sélectionne le texte à la main'); }
  });

  document.querySelector('[data-image]')?.addEventListener('click', async () => {
    dire("je prépare l'image");
    try {
      const fichier = await fabriquerImage(propre(pour.value), mot(), propre(de.value));
      const url = URL.createObjectURL(fichier);
      const a = document.createElement('a');
      a.href = url; a.download = fichier.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      dire('image prête, tu peux l\'envoyer ou la mettre en statut');
    } catch {
      dire('l\'image n\'a pas pu être créée sur cet appareil');
    }
  });

  [liens.whatsapp, liens.sms, liens.courriel, liens.messenger].forEach((a) => a.addEventListener('click', () => dire('merci de faire briller la lampe !')));
}

// ---------- Image de l'invitation (1080 x 1350, format statut et publication) ----------

// Coupe le texte en lignes ; un mot trop long pour une ligne est coupé lettre par lettre.
function lignes(ctx, texte, largeur) {
  const mots = [];
  for (const m of texte.split(/\s+/).filter(Boolean)) {
    if (ctx.measureText(m).width <= largeur) { mots.push(m); continue; }
    let morceau = '';
    for (const ch of m) {
      if (ctx.measureText(morceau + ch).width > largeur && morceau) { mots.push(morceau); morceau = ch; } else morceau += ch;
    }
    if (morceau) mots.push(morceau);
  }
  const out = [];
  let ligne = '';
  for (const m of mots) {
    const essai = ligne ? `${ligne} ${m}` : m;
    if (ctx.measureText(essai).width > largeur && ligne) { out.push(ligne); ligne = m; } else ligne = essai;
  }
  if (ligne) out.push(ligne);
  return out;
}

// Réduit la police jusqu'à ce que le texte tienne sur une ligne.
function ajuste(ctx, texte, base, min, police, largeur) {
  let t = base;
  ctx.font = police(t);
  while (ctx.measureText(texte).width > largeur && t > min) { t -= 2; ctx.font = police(t); }
}

async function chargerLampe() {
  const svg = document.querySelector('.carton-lampe svg');
  if (!svg) return null;
  const copie = svg.cloneNode(true);
  copie.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copie.setAttribute('width', '840');
  copie.setAttribute('height', '520');
  const blob = new Blob([new XMLSerializer().serializeToString(copie)], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function fabriquerImage(pour, mot, de) {
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('80px Gloock'),
    document.fonts.load('italic 40px "Newsreader Variable"'),
    document.fonts.load('70px "Waiting for the Sunrise"'),
  ]).catch(() => {});

  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  const fond = ctx.createLinearGradient(0, 0, 0, H);
  fond.addColorStop(0, '#241510');
  fond.addColorStop(0.7, '#160c08');
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(860, 250, 20, 860, 250, 620);
  halo.addColorStop(0, 'rgba(242, 207, 99, 0.30)');
  halo.addColorStop(0.45, 'rgba(192, 92, 51, 0.10)');
  halo.addColorStop(1, 'rgba(22, 12, 8, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  const lampe = await chargerLampe().catch(() => null);
  if (lampe) ctx.drawImage(lampe, 330, 40, 700, 433);

  const x = 96;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f2cf63';
  const ecriture = (t) => `${t}px "Waiting for the Sunrise", "Newsreader Variable", cursive`;
  const salut = pour ? `${pour},` : 'Bonjour,';
  ajuste(ctx, salut, 84, 40, ecriture, W - 2 * x);
  ctx.save();
  ctx.translate(x, 560);
  ctx.rotate(-0.035);
  ctx.fillText(salut, 0, 0);
  ctx.restore();

  ctx.fillStyle = '#e6cfa3';
  // le mot garde toute sa longueur : la police rapetisse pour qu'il tienne avant la date
  let taille = 46, ls, pas;
  do {
    ctx.font = `italic ${taille}px "Newsreader Variable", Georgia, serif`;
    ls = lignes(ctx, mot, W - 2 * x);
    pas = Math.round(taille * 1.39);
  } while (ls.length * pas > 310 && (taille -= 2) >= 26);
  let y = 660;
  for (const l of ls.slice(0, Math.floor(310 / pas) + 1)) { ctx.fillText(l, x, y); y += pas; }

  y = Math.max(y + 40, 1010);
  ctx.strokeStyle = 'rgba(230, 207, 163, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 50); ctx.lineTo(W - x, y - 50); ctx.stroke();
  ctx.fillStyle = '#d8b23f';
  ctx.font = '600 26px "Newsreader Variable", Georgia, serif';
  ctx.fillText('JEUDI 31 DÉCEMBRE, DÈS 21 H', x, y);
  ctx.fillStyle = '#e6cfa3';
  ctx.font = '36px "Newsreader Variable", Georgia, serif';
  ctx.fillText('70, rue Racine Est, Chicoutimi · Entrée libre', x, y + 52);

  if (de) {
    ctx.fillStyle = '#f2cf63';
    ajuste(ctx, de, 70, 34, ecriture, W - 2 * x);
    ctx.textAlign = 'right';
    ctx.fillText(de, W - x, y + 150);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#e6cfa3';
  ctx.font = '58px Gloock, Georgia, serif';
  ctx.fillText('Nuit de Gloire', x, H - 92);
  const largeurTitre = ctx.measureText('Nuit de Gloire').width;
  ctx.fillStyle = '#f2cf63';
  ctx.font = '54px "Waiting for the Sunrise", "Newsreader Variable", cursive';
  ctx.fillText('26-27', x + largeurTitre + 22, H - 106);
  ctx.fillStyle = 'rgba(230, 207, 163, 0.6)';
  ctx.font = '24px "Newsreader Variable", Georgia, serif';
  ctx.fillText('nuitdegloire.vasesdhonneurchicoutimi.org', x, H - 48);

  const blob = await new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/jpeg', 0.9));
  const nom = pour ? `invitation-nuit-de-gloire-${pour.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}.jpg` : 'invitation-nuit-de-gloire.jpg';
  return new File([blob], nom, { type: 'image/jpeg' });
}
