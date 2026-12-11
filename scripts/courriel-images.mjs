// Images des courriels du covoiturage : le bandeau du haut (logo officiel sur la nuit, avec une
// lueur dorée) et le petit trait tracé à la main sous le titre, comme sur le site.
// Usage : npm run courriel-images (à relancer seulement si le logo change ; renommer alors les
// fichiers, le CDN de l'hébergeur garde les images 30 jours).
//
// Les courriels ne lisent pas le WebP partout (Outlook) : JPEG pour le bandeau, PNG pour le trait.
// Les images font le double de leur taille affichée, pour rester nettes sur les écrans denses.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const SORTIE = join('public', 'img', 'courriel');
await mkdir(SORTIE, { recursive: true });

// ---- Bandeau : 600 x 300 affiché, 1200 x 600 en vrai
const L = 1200;
const H = 600;
const fond = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
  <defs>
    <linearGradient id="nuit" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1f120c"/>
      <stop offset="1" stop-color="#160c08"/>
    </linearGradient>
    <radialGradient id="lueur" cx="50%" cy="46%" r="52%">
      <stop offset="0" stop-color="#f2cf63" stop-opacity="0.22"/>
      <stop offset="0.45" stop-color="#c05c33" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#160c08" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${L}" height="${H}" fill="url(#nuit)"/>
  <rect width="${L}" height="${H}" fill="url(#lueur)"/>
  <rect x="0" y="${H - 3}" width="${L}" height="3" fill="#d8b23f" opacity="0.55"/>
</svg>`);

const logo = await sharp('ressources/logo-nuit-de-gloire-officiel.png')
  .trim({ threshold: 10 })
  .resize({ width: 860, kernel: 'lanczos3' })
  .png()
  .toBuffer({ resolveWithObject: true });

await sharp(fond)
  .composite([{ input: logo.data, left: Math.round((L - logo.info.width) / 2), top: Math.round((H - logo.info.height) / 2) }])
  .jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: '4:4:4' })
  .toFile(join(SORTIE, 'entete-nuit-de-gloire.jpg'));
console.log(`entete-nuit-de-gloire.jpg ${L}x${H} (logo ${logo.info.width}x${logo.info.height})`);

// ---- Trait à la main (forme « boucle » de src/components/TraitMain.astro) : 120 x 12 affiché
const trait = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="48" viewBox="0 0 240 24">
  <path d="M3 14 C40 4 70 18 104 10 C128 4 140 18 128 20 C118 22 116 8 140 6 C170 4 200 14 237 8"
        fill="none" stroke="#c05c33" stroke-width="2.2" stroke-linecap="round"/>
</svg>`);
await sharp(trait).png({ palette: true, quality: 95 }).toFile(join(SORTIE, 'trait.png'));
console.log('trait.png 480x48');
