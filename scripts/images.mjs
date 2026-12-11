// Prepare les images du site a partir des photos du site principal.
// Usage : npm run images (a relancer seulement si on change les photos).
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

// photos d'origine du site principal : variable EVH_SITE, sinon le dossier voisin ../evh_site
const SRC = `${process.env.EVH_SITE ?? '../evh_site'}/_photos-sources`;
const OUT = 'public/img';

// nom de sortie, fichier source, largeurs, recadrage facultatif (zone en pixels de l'original), qualité facultative
const photos = [
  { name: 'louange-mains', src: 'P1086458.JPG', widths: [640, 1200, 1800] },
  // la même photo découpée en hauteur (4:5) pour le cadre en arche de l'accueil : aucun agrandissement à l'écran
  { name: 'louange-mains-portrait', src: 'P1086458.JPG', zone: { left: 1500, top: 0, width: 2694, height: 3368 },
    widths: [640, 960, 1400], q: 80 },
  { name: 'bible', src: 'P1086820.JPG', widths: [640, 1200] },
  { name: 'assemblee-chant', src: 'P1135818.JPG', widths: [640, 1200, 1800] },
  { name: 'adoration', src: 'P1086738.JPG', widths: [640, 1200] },
  { name: 'equipe-louange', src: 'P1086693.JPG', widths: [640, 1200] },
  { name: 'fraternite', src: 'P1086402.JPG', widths: [640, 1200] },
  { name: 'jeunes', src: 'P1086582.JPG', widths: [640, 1200] },
  // décembre 2026 : la bande « on loue, on prie, on se réjouit » de La Traversée (accueil)
  { name: 'culte-louange', src: 'P1148304.JPG', widths: [640, 1024], q: 80 },
  { name: 'culte-priere', src: 'P1148349.JPG', widths: [640, 1024], q: 80 },
  { name: 'culte-joie', src: 'P1148712.JPG', widths: [640, 1024], q: 80 },
];

await mkdir(OUT, { recursive: true });
for (const p of photos) {
  const input = sharp(join(SRC, p.src)).rotate();
  const meta = await input.metadata();
  const largeur = p.zone?.width ?? meta.width;
  for (const w of p.widths) {
    const file = join(OUT, `${p.name}-${w}.webp`);
    let img = sharp(join(SRC, p.src)).rotate();
    if (p.zone) img = img.extract(p.zone);
    await img.resize({ width: Math.min(w, largeur) })
      .webp({ quality: p.q ?? (w > 1000 ? 72 : 76) }).toFile(file);
  }
  // image de partage (Open Graph) seulement pour la photo principale
  console.log(p.name, meta.width + 'x' + meta.height);
}
