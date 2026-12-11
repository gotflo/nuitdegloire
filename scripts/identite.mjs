// Identité visuelle : logo VH recadré, logo officiel de la soirée, photo du pasteur et icônes du site.
// Usage : npm run identite (à relancer seulement si un logo ou la photo du pasteur changent).
import sharp from 'sharp';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const PUB = 'public';
const IMG = join(PUB, 'img');
const TMP = 'scripts/.identite-tmp';
const NUIT = '#160c08';
await mkdir(TMP, { recursive: true });

// ---------- 1. Logo VH, recadré au plus près ----------
const logoSrc = join(IMG, 'logo-evh-300.png');
const logo = await sharp(logoSrc).ensureAlpha().extract({ left: 31, top: 52, width: 229, height: 198 }).png().toBuffer();
await sharp(logo).png({ palette: true, quality: 95 }).toFile(join(IMG, 'vh-or.png'));
console.log('vh-or.png 229x198');

// ---------- 1 bis. Logo officiel de la Nuit de Gloire (fichier d'origine dans ressources/) ----------
// Logo complet (accueil, invitation) et partie haute seule, l'horloge et « Nuit de Gloire » (en-tête).
const officiel = await sharp('ressources/logo-nuit-de-gloire-officiel.png').trim({ threshold: 10 }).png().toBuffer();
const { width: LW, height: LH } = await sharp(officiel).metadata();
// transparence gardée (le fond du site n'est pas uni) ; qualité réglée à l'œil, sans perte visible sur l'or
for (const w of [640, 960, 1280]) {
  await sharp(officiel).resize({ width: Math.min(w, LW) }).webp({ quality: 76, alphaQuality: 40, smartSubsample: true, effort: 6 })
    .toFile(join(IMG, `logo-nuit-de-gloire-${w}.webp`));
}
const motLogo = await sharp(officiel).extract({ left: 0, top: 0, width: LW, height: Math.round(LH * 0.655) }).png().toBuffer();
for (const w of [260, 520]) {
  await sharp(motLogo).resize({ width: w }).webp({ quality: 82, alphaQuality: 60, smartSubsample: true, effort: 6 })
    .toFile(join(IMG, `logo-nuit-de-gloire-mot-${w}.webp`));
}
console.log(`logo-nuit-de-gloire 640 / 960 / 1280 (${LW}x${LH}), partie haute 260 / 520`);

// ---------- 2. Photo du pasteur (vient du site principal) ----------
// dossier du site principal : variable EVH_SITE, sinon le dossier voisin ../evh_site
const pasteur = `${process.env.EVH_SITE ?? '../evh_site'}/public/img/pasteur_abraham/pastor_abraham.jpg`;
for (const w of [480, 800]) {
  await sharp(pasteur).extract({ left: 150, top: 0, width: 800, height: 1000 })
    .resize({ width: w }).webp({ quality: 76 }).toFile(join(IMG, `pasteur-abraham-andebi-${w}.webp`));
}
console.log('pasteur-abraham-andebi 480 / 800');

// ---------- 3. Icônes : le VH doré sur le fond de nuit ----------
async function icone(taille, { arrondi = 0, part = 0.74 } = {}) {
  const fond = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}"><rect width="${taille}" height="${taille}" rx="${arrondi}" fill="${NUIT}"/></svg>`);
  const largeur = Math.round(taille * part);
  const vh = await sharp(logo).resize({ width: largeur, kernel: 'lanczos3' }).toBuffer();
  const { height: hauteur } = await sharp(vh).metadata();
  return sharp(fond).composite([{ input: vh, left: Math.round((taille - largeur) / 2), top: Math.round((taille - hauteur) / 2 + taille * 0.01) }]).png().toBuffer();
}

const ico = { 16: await icone(16, { arrondi: 3, part: 0.9 }), 32: await icone(32, { arrondi: 6, part: 0.86 }), 48: await icone(48, { arrondi: 9, part: 0.82 }) };
await writeFile(join(PUB, 'favicon-32.png'), ico[32]);
await writeFile(join(PUB, 'apple-touch-icon.png'), await icone(180, { part: 0.7 }));
await writeFile(join(PUB, 'icon-192.png'), await icone(192, { part: 0.6 }));
await writeFile(join(PUB, 'icon-512.png'), await icone(512, { part: 0.6 }));

// favicon.ico : un conteneur ICO qui porte directement les trois PNG
const tailles = [16, 32, 48];
const tete = Buffer.alloc(6 + 16 * tailles.length);
tete.writeUInt16LE(0, 0); tete.writeUInt16LE(1, 2); tete.writeUInt16LE(tailles.length, 4);
let decalage = tete.length;
tailles.forEach((t, i) => {
  const o = 6 + 16 * i;
  tete.writeUInt8(t, o); tete.writeUInt8(t, o + 1); tete.writeUInt8(0, o + 2); tete.writeUInt8(0, o + 3);
  tete.writeUInt16LE(1, o + 4); tete.writeUInt16LE(32, o + 6);
  tete.writeUInt32LE(ico[t].length, o + 8); tete.writeUInt32LE(decalage, o + 12);
  decalage += ico[t].length;
});
await writeFile(join(PUB, 'favicon.ico'), Buffer.concat([tete, ...tailles.map((t) => ico[t])]));
console.log('favicon.ico, favicon-32, apple-touch-icon, icon-192, icon-512');

await writeFile(join(PUB, 'site.webmanifest'), JSON.stringify({
  name: 'Nuit de Gloire 26-27 · Vases d\'Honneur Chicoutimi',
  short_name: 'Nuit de Gloire',
  lang: 'fr-CA',
  start_url: '/',
  display: 'browser',
  background_color: NUIT,
  theme_color: NUIT,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
}, null, 2) + '\n');

// L'image de partage (1200 x 630) est tirée de l'affiche officielle : voir scripts/affiches.mjs.
await rm(TMP, { recursive: true, force: true });
