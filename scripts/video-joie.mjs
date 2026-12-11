// Fabrique la vidéo d'ambiance « Une nuit de joie » (page d'accueil) à partir de six photos de nos cultes.
// Chaque photo bouge doucement (zoom ou glissement), les plans s'enchaînent en fondu, sans son.
// La fin se fond dans le début : la boucle tourne sans passage au noir.
//
// Usage : npm run video
// Il faut ffmpeg dans le PATH et les originaux dans _photos-sources/photos/ (jamais en ligne ni dans git).
//
// Sorties (changer le numéro de version à chaque nouvelle vidéo, voir mise-en-ligne.md) :
//   public/video/nuit-de-gloire-joie-v4-1080.mp4      ordinateurs et tablettes, 1920x1080
//   public/video/nuit-de-gloire-joie-v4-portrait.mp4  téléphones, 1080x1920 (sur un écran en hauteur, la vidéo
//                                                     en largeur ne montrerait que son tiers central, agrandi)
//   public/img/joie-poster-v4.webp                    image fixe en largeur (avant la lecture, ou seule si moins d'animations)
//   public/img/joie-poster-portrait-v4.webp           image fixe en hauteur, pour les téléphones
//
// Netteté : les originaux font 3888x2592 et ne sont jamais agrandis. Chaque plan est découpé dans l'original
// (une zone en largeur, une zone en hauteur), réduit au double de la taille finale pour que le mouvement reste fin,
// puis filmé à la taille finale.
//
// Les photos ne reprennent pas celles déjà montrées plus haut sur la page (l'arche et la bande de la Traversée).
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';

const SRC = '_photos-sources/photos/';
const TMP = 'scripts/.video-tmp/';
const DUREE = 2.8;              // secondes par plan
const FONDU = 0.8;              // durée d'un fondu enchaîné
const IMAGES = 67;              // images par plan moins une (2,8 s à 24 images par seconde)

// zone en largeur (16:9, toute la largeur de l'original) et zone en hauteur (9:16, toute la hauteur)
const large = (top) => ({ left: 0, top, width: 3888, height: 2187 });
const haute = (left) => ({ left, top: 0, width: 1458, height: 2592 });
// toute une rangée qui danse, une sœur qui rit (maracas), l'estrade vue depuis l'assemblée,
// des sœurs qui chantent en tapant des mains, une sœur qui rit en dansant, un frère qui chante sur l'estrade
const plans = [
  { f: 'IMG_9983.JPG', large: large(150), haute: haute(1100), mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.4'` },
  { f: 'IMG_9991.JPG', large: large(250), haute: haute(280), mvt: `z='1.12':x='(iw-iw/zoom)*(on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  // en hauteur, la zone s'arrête sous la rampe de projecteurs
  { f: 'IMG_9908.JPG', large: large(405), haute: { left: 1215, top: 400, width: 1224, height: 2176 }, mvt: `z='1.14-0.12*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` },
  { f: 'IMG_9977.JPG', large: large(330), haute: haute(350), mvt: `z='1.12':x='(iw-iw/zoom)*(1-on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  // le zoom vise la sœur qui rit, à droite
  { f: 'IMG_9965.JPG', large: large(200), haute: haute(2200), mvt: `z='1+0.10*on/${IMAGES}':x='(iw-iw/zoom)*0.75':y='(ih-ih/zoom)*0.35'` },
  { f: 'IMG_9619.JPG', large: large(405), haute: haute(1380), mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.3'` },
];

// sans cache, sharp ne garde pas les fichiers ouverts (sinon Windows refuse de les effacer à la fin)
sharp.cache(false);

const ffmpeg = (args) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg a échoué (est-il installé et dans le PATH ?)');
};

await rm(TMP, { recursive: true, force: true });
await mkdir(TMP, { recursive: true });
await mkdir('public/video', { recursive: true });

// Teinte chaude qui rejoint le terracotta, comme les photos du site, puis couleurs au format des vidéos du web (BT.709)
const TEINTE = 'hqdn3d=1:1:2:2,unsharp=5:5:0.35,eq=saturation=1.04:contrast=1.03,colorbalance=rs=.05:bs=-.05:rm=.04:bm=-.05';
const COULEURS = 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p';
const h264 = (crf) => ['-c:v', 'libx264', '-preset', 'slow', '-tune', 'film', '-crf', String(crf), '-profile:v', 'high', '-level:v', '4.0',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an'];

async function fabriquer({ format, l, h, crf, sortie, poster }) {
  // 1. Plans au double de la taille finale
  for (const [i, p] of plans.entries()) {
    await sharp(SRC + p.f).rotate().extract(p[format]).resize(l * 2, h * 2, { fit: 'cover' }).jpeg({ quality: 94 }).toFile(`${TMP}${format}-${i}.jpg`);
  }
  // 2. Montage. Le premier plan est rejoué à la fin : la vidéo commence et finit sur la même image,
  //    au moment où le dernier fondu s'achève, et la boucle tourne sans saut ni noir.
  const suite = [...plans.keys(), 0];
  const entrees = suite.flatMap((i) => ['-loop', '1', '-framerate', '24', '-t', String(DUREE), '-i', `${TMP}${format}-${i}.jpg`]);
  const filtres = suite.map((i, n) =>
    `[${n}]zoompan=${plans[i].mvt}:s=${l}x${h}:fps=24:d=1,trim=duration=${DUREE},setpts=PTS-STARTPTS,fps=24[c${n}]`);
  let precedent = 'c0';
  for (let n = 1; n < suite.length; n++) {
    filtres.push(`[${precedent}][c${n}]xfade=transition=fade:duration=${FONDU}:offset=${(n * (DUREE - FONDU)).toFixed(2)}[x${n}]`);
    precedent = `x${n}`;
  }
  const debut = FONDU;
  const fin = plans.length * (DUREE - FONDU) + FONDU;
  filtres.push(`[${precedent}]trim=start=${debut}:end=${fin},setpts=PTS-STARTPTS,${TEINTE},${COULEURS}[v]`);
  ffmpeg([...entrees, '-filter_complex', filtres.join(';'), '-map', '[v]', '-r', '24', ...h264(crf), sortie]);
  // 3. Image fixe : la toute première image, celle que la vidéo montre en démarrant
  ffmpeg(['-i', sortie, '-frames:v', '1', '-q:v', '2', `${TMP}${format}-poster.jpg`]);
  await sharp(`${TMP}${format}-poster.jpg`).webp({ quality: 80 }).toFile(poster);
  return fin - debut;
}

const duree = await fabriquer({ format: 'large', l: 1920, h: 1080, crf: 27,
  sortie: 'public/video/nuit-de-gloire-joie-v4-1080.mp4', poster: 'public/img/joie-poster-v4.webp' });
await fabriquer({ format: 'haute', l: 1080, h: 1920, crf: 29,
  sortie: 'public/video/nuit-de-gloire-joie-v4-portrait.mp4', poster: 'public/img/joie-poster-portrait-v4.webp' });

await rm(TMP, { recursive: true, force: true });
console.log(`vidéo prête : ${duree.toFixed(1)} s en boucle, en largeur (1080p) et en hauteur, plus les deux images fixes`);
