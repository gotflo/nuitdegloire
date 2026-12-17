// Les affiches officielles de la Nuit de Gloire : fichiers à télécharger, vignettes de la page « Inviter quelqu'un »
// et image de partage (Facebook, Messenger, WhatsApp, texto).
// Originaux (PNG, ou JPEG reçu par WhatsApp) dans _photos-sources/affiches/, jamais en ligne ni dans git.
// Usage : npm run affiches (à relancer seulement si une affiche change ; changer alors les noms, voir mise-en-ligne.md).
import sharp from 'sharp';
import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const SRC = '_photos-sources/affiches';
const OUT = 'public/img/affiches';
await mkdir(OUT, { recursive: true });

// fichier d'origine, nom en ligne, largeurs des vignettes (jamais plus que l'original)
// Les vignettes suivent la place réelle de chaque affiche dans la grille de /inviter, écrans haute définition compris.
// Deux affiches reçues ne sont pas en ligne : l'horizontale (affiche-16x9.png) dit « Dressing code » au lieu de « Dress code »,
// et celle avec l'adresse (affiche-chicoutimi.png) porte le titre « Nuit de Gloine ».
// L'affiche en portrait (1007 x 1600) est arrivée en JPEG par WhatsApp : elle est copiée telle quelle pour le téléchargement,
// car la compresser une seconde fois la rendrait moins nette sans la rendre plus légère.
const affiches = [
  { src: 'affiche-portrait.jpg', nom: 'affiche-portrait', vignettes: [360, 720] },
  { src: 'affiche-9x16.png', nom: 'affiche-verticale', vignettes: [420, 941] },
  { src: 'affiche-carre.png', nom: 'affiche-carree', vignettes: [480, 960] },
];

for (const a of affiches) {
  const original = join(SRC, a.src);
  const { width, height } = await sharp(original).metadata();
  // à télécharger : pleine taille, en JPEG (dix fois plus léger que le PNG, sans perte visible)
  if (a.src.endsWith('.jpg')) await copyFile(original, join(OUT, `${a.nom}.jpg`));
  else await sharp(original).flatten({ background: '#29170f' })
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(join(OUT, `${a.nom}.jpg`));
  for (const w of a.vignettes) {
    await sharp(original).resize({ width: Math.min(w, width) }).webp({ quality: 82 }).toFile(join(OUT, `${a.nom}-${w}.webp`));
  }
  console.log(a.nom, `${width}x${height}`, a.vignettes.join(' / '));
}

// Image de partage 1200 x 630 : l'affiche carrée entière au centre (rien n'est coupé),
// sur un fond fait de la même affiche, floutée et assombrie, pour remplir les côtés.
const carree = join(SRC, 'affiche-carre.png');
const fond = await sharp(carree).resize(1200, 630, { fit: 'cover' }).blur(28).modulate({ brightness: 0.55 }).toBuffer();
const devant = await sharp(carree).resize({ height: 630 }).toBuffer();
const { width: lDevant } = await sharp(devant).metadata();
await sharp(fond).composite([{ input: devant, left: Math.round((1200 - lDevant) / 2), top: 0 }])
  .jpeg({ quality: 88, mozjpeg: true }).toFile('public/img/partage-nuit-de-gloire-v4.jpg');
console.log('partage-nuit-de-gloire-v4.jpg 1200x630');
