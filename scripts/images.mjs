// Prepare les images du site a partir des photos du site principal.
// Usage : npm run images (a relancer seulement si on change les photos).
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

// photos d'origine du site principal : variable EVH_SITE, sinon le dossier voisin ../evh_site
const SRC = `${process.env.EVH_SITE ?? '../evh_site'}/_photos-sources`;
const OUT = 'public/img';

// nom de sortie, fichier source, largeurs, recadrage facultatif (en fraction)
const photos = [
  { name: 'louange-mains', src: 'P1086458.JPG', widths: [640, 1200, 1800] },
  { name: 'bible', src: 'P1086820.JPG', widths: [640, 1200] },
  { name: 'assemblee-chant', src: 'P1135818.JPG', widths: [640, 1200, 1800] },
  { name: 'adoration', src: 'P1086738.JPG', widths: [640, 1200] },
  { name: 'equipe-louange', src: 'P1086693.JPG', widths: [640, 1200] },
  { name: 'fraternite', src: 'P1086402.JPG', widths: [640, 1200] },
  { name: 'jeunes', src: 'P1086582.JPG', widths: [640, 1200] },
];

await mkdir(OUT, { recursive: true });
for (const p of photos) {
  const input = sharp(join(SRC, p.src)).rotate();
  const meta = await input.metadata();
  for (const w of p.widths) {
    const file = join(OUT, `${p.name}-${w}.webp`);
    await sharp(join(SRC, p.src)).rotate().resize({ width: Math.min(w, meta.width) })
      .webp({ quality: w > 1000 ? 72 : 76 }).toFile(file);
  }
  // image de partage (Open Graph) seulement pour la photo principale
  console.log(p.name, meta.width + 'x' + meta.height);
}
