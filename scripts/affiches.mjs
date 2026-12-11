// Les affiches officielles de la Nuit de Gloire : fichiers à télécharger, vignettes de la page « Inviter quelqu'un »
// et image de partage (Facebook, Messenger, WhatsApp, texto).
// Originaux (PNG) dans _photos-sources/affiches/, jamais en ligne ni dans git.
// Usage : npm run affiches (à relancer seulement si une affiche change ; changer alors les noms, voir mise-en-ligne.md).
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const SRC = '_photos-sources/affiches';
const OUT = 'public/img/affiches';
await mkdir(OUT, { recursive: true });

// fichier d'origine, nom en ligne, largeurs des vignettes (jamais plus que l'original)
// Les vignettes suivent la place réelle de chaque affiche dans la grille de /inviter, écrans haute définition compris.
// L'affiche « à Chicoutimi » (affiche-chicoutimi.png) attend une version corrigée : son titre y est écrit « Gloine ».
const affiches = [
  { src: 'affiche-9x16.png', nom: 'affiche-verticale', vignettes: [420, 941] },
  { src: 'affiche-carre.png', nom: 'affiche-carree', vignettes: [480, 960] },
  { src: 'affiche-16x9.png', nom: 'affiche-horizontale', vignettes: [800, 1600] },
];

for (const a of affiches) {
  const original = join(SRC, a.src);
  const { width, height } = await sharp(original).metadata();
  // à télécharger : pleine taille, en JPEG (dix fois plus léger que le PNG, sans perte visible)
  await sharp(original).flatten({ background: '#29170f' })
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(join(OUT, `${a.nom}.jpg`));
  for (const w of a.vignettes) {
    await sharp(original).resize({ width: Math.min(w, width) }).webp({ quality: 82 }).toFile(join(OUT, `${a.nom}-${w}.webp`));
  }
  console.log(a.nom, `${width}x${height}`, a.vignettes.join(' / '));
}

// Image de partage 1200 x 630 : l'affiche horizontale entière au centre (rien n'est coupé),
// sur un fond fait de la même affiche, floutée et assombrie, pour remplir les côtés.
const horizontale = join(SRC, 'affiche-16x9.png');
const fond = await sharp(horizontale).resize(1200, 630, { fit: 'cover' }).blur(28).modulate({ brightness: 0.55 }).toBuffer();
const devant = await sharp(horizontale).resize({ height: 630 }).toBuffer();
const { width: lDevant } = await sharp(devant).metadata();
await sharp(fond).composite([{ input: devant, left: Math.round((1200 - lDevant) / 2), top: 0 }])
  .jpeg({ quality: 88, mozjpeg: true }).toFile('public/img/partage-nuit-de-gloire-v3.jpg');
console.log('partage-nuit-de-gloire-v3.jpg 1200x630');
