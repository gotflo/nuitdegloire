// Prépare les photos du site (WebP) à partir des originaux rangés dans _photos-sources/photos/.
// Ce dossier n'est jamais mis en ligne ni dans git (originaux de 3 à 6 Mo) : voir documentation/identite-visuelle.md.
// Usage : npm run images (à relancer seulement si on change les photos).
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const SRC = '_photos-sources/photos';
const OUT = 'public/img';

// Les photos de la salle ont un décor d'hiver bleu et blanc, et parfois des projecteurs violets.
// Un léger réchauffement (un peu plus de rouge, un peu moins de bleu) les rapproche du terracotta et de l'or,
// sans toucher aux teintes de peau. Le site ajoute ensuite son propre filtre (.photo img dans global.css).
const CHAUD = [
  [1.03, 0.02, 0],
  [0, 1, 0],
  [0, 0.03, 0.93],
];

// nom de sortie, original, largeurs, zone à découper dans l'original (en pixels), qualité facultative
// Une photo ne doit jamais être agrandie à l'écran : la largeur demandée est plafonnée à celle de la zone.
const photos = [
  // l'arche de « Une famille qui veille » (format 4:5) : un frère prie les yeux fermés, la main sur le cœur (wa-0, choisie par l'église).
  // Petit fichier (zone de 436 x 545) : la version 960 est agrandie ici avec soin (lanczos puis netteté), plus fine
  // que l'agrandissement fait par le navigateur sur les écrans très nets. C'est la seule photo agrandie (agrandir: true).
  { name: 'priere-main-coeur', src: 'wa-0.jpg', zone: { left: 146, top: 0, width: 436, height: 545 },
    widths: [436, 960], q: 88, chaud: false, net: 0.8, hq: true, agrandir: true },
  // Les photos numérotées (17, 20, 22, 25, 26) sont des visuels déjà publiés : une bande d'affiche est incrustée en bas
  // (titre, date et adresse d'une autre soirée). On ne garde que le haut de l'image, au-dessus de la bande et de ses paillettes.
  // Ce sont de petits fichiers (1152 x 768, ou 648 x 971) : on les garde à leur pleine taille, sans jamais les agrandir,
  // avec une compression douce, et le site ne les affiche jamais plus grand que ce qu'ils permettent sur un écran très net.
  // Couleurs d'origine (sans réchauffement), comme la photo de l'arche.
  // la bande « on loue, on prie, on se réjouit » de la Traversée (format 4:3)
  { name: 'culte-louange-v3', src: '22.jpg', zone: { left: 60, top: 0, width: 720, height: 540 }, widths: [480, 720], q: 88, chaud: false, hq: true },
  { name: 'culte-priere-v4', src: 'wa-7.jpg', zone: { left: 276, top: 0, width: 720, height: 540 }, widths: [480, 720], q: 88, chaud: false, hq: true },
  { name: 'culte-joie-v3', src: '26.jpg', zone: { left: 170, top: 0, width: 720, height: 540 }, widths: [480, 720], q: 88, chaud: false, hq: true },
  // « On se retrouve » sous le fil de la soirée : les accolades (16:9) et les photos entre amies (4:5)
  { name: 'retrouvailles-accolade', src: '20.jpg', zone: { left: 100, top: 0, width: 960, height: 540 }, widths: [640, 960], q: 88, chaud: false, hq: true },
  { name: 'retrouvailles-amies', src: '17.jpg', zone: { left: 0, top: 0, width: 648, height: 810 }, widths: [480, 648], q: 88, chaud: false, hq: true },
  // la suite de « On se retrouve » : la danse dans l'assemblée et l'agapè (4:3), puis tout le groupe (32:15)
  { name: 'retrouvailles-danse', src: 'wa-10.jpg', zone: { left: 150, top: 0, width: 720, height: 540 }, widths: [480, 720], q: 88, chaud: false, hq: true },
  { name: 'retrouvailles-agape', src: 'wa-4.jpg', zone: { left: 240, top: 0, width: 720, height: 540 }, widths: [480, 720], q: 88, chaud: false, hq: true },
  { name: 'retrouvailles-groupe', src: 'wa-1.jpg', zone: { left: 0, top: 0, width: 1152, height: 540 }, widths: [640, 1152], q: 88, chaud: false, hq: true },
  // une photo pour les pages qui n'en avaient pas (wa-9, 25, wa-3 : choisies par l'église, même bande d'affiche coupée)
  // Album photo : on danse et on filme avec son téléphone (format 32:15, toute la largeur au-dessus de la bande)
  { name: 'album-danse-telephones', src: 'wa-9.jpg', zone: { left: 0, top: 0, width: 1152, height: 540 }, widths: [640, 1152], q: 88, chaud: false, hq: true },
  // Témoignages : un frère prie, la tête inclinée (16:9)
  { name: 'temoignage-tete-inclinee', src: '25.jpg', zone: { left: 30, top: 0, width: 960, height: 540 }, widths: [640, 960], q: 88, chaud: false, hq: true },
  // Faire un don : la salle pleine pendant la louange (32:15)
  { name: 'don-salle-louange', src: 'wa-3.jpg', zone: { left: 0, top: 0, width: 1152, height: 540 }, widths: [640, 1152], q: 88, chaud: false, hq: true },
];

await mkdir(OUT, { recursive: true });
for (const p of photos) {
  const meta = await sharp(join(SRC, p.src)).metadata();
  const largeur = p.zone?.width ?? meta.width;
  for (const w of p.widths) {
    let img = sharp(join(SRC, p.src)).rotate();
    if (p.zone) img = img.extract(p.zone);
    if (p.chaud !== false) img = img.recomb(CHAUD);
    img = img.resize({ width: p.agrandir ? w : Math.min(w, largeur) });
    if (p.net) img = img.sharpen({ sigma: p.net });
    const qualite = p.q ?? (w > 1000 ? 72 : 76);
    await img.webp(p.hq ? { quality: qualite, effort: 6, smartSubsample: true } : { quality: qualite })
      .toFile(join(OUT, `${p.name}-${w}.webp`));
  }
  console.log(p.name, p.widths.join(' / '));
}
