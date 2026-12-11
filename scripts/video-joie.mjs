// Fabrique la vidéo d'ambiance « Une nuit de joie » (page d'accueil) à partir des photos choisies par l'église.
// Chaque photo bouge doucement (zoom ou glissement), les plans s'enchaînent en fondu, sans son.
// La fin se fond dans le début : la boucle tourne sans passage au noir.
//
// Usage : npm run video
// Il faut ffmpeg dans le PATH et les originaux dans _photos-sources/photos/ (jamais en ligne ni dans git).
//
// Sorties (changer le numéro de version à chaque nouvelle vidéo, voir mise-en-ligne.md) :
//   public/video/nuit-de-gloire-joie-v8-1080.mp4      ordinateurs et tablettes, 1920x1080
//   public/video/nuit-de-gloire-joie-v8-portrait.mp4  téléphones, 1080x1920 (sur un écran en hauteur, la vidéo
//                                                     en largeur ne montrerait que son tiers central, agrandi)
//   public/img/joie-poster-v8.webp                    image fixe en largeur (avant la lecture, ou seule si moins d'animations)
//   public/img/joie-poster-portrait-v8.webp           image fixe en hauteur, pour les téléphones
//
// Les photos : celles choisies par l'église (17, 20, 22, 26, et les images reçues par WhatsApp, wa-1 à wa-10).
// Ce sont de petits fichiers (1152 x 768, ou 648 x 971) avec une bande d'affiche incrustée en bas : chaque zone est prise
// au-dessus de la bande (jamais plus bas que 540 pixels) et doit donc être agrandie pour remplir l'écran.
// Pour garder le plus de netteté : zones les plus grandes possible, zoom du mouvement limité (8 % au plus),
// agrandissement soigné (lanczos) puis léger renforcement de la netteté. Avec les originaux de l'appareil photo,
// il suffira de changer les fichiers et les zones ci-dessous, puis de relancer la commande (nouveau numéro de version).
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';

const SRC = '_photos-sources/photos/';
const TMP = 'scripts/.video-tmp/';
const DUREE = 2.8;              // secondes par plan
const FONDU = 0.8;              // durée d'un fondu enchaîné
const IMAGES = 67;              // images par plan moins une (2,8 s à 24 images par seconde)

// zone en largeur (16:9) et zone en hauteur (9:16), en pixels dans le fichier, toujours au-dessus de la bande
// un chantre qui chante à pleine voix, l'assemblée qui danse, un chantre qui lève les mains, le prédicateur et le chœur,
// une sœur qui prie les bras ouverts, des jeunes qui dansent, le chœur qui danse sur l'estrade, trois frères qui dansent,
// l'accolade, l'agapè, trois amies, tout le groupe sur la photo
const plans = [
  { f: '26.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 380, top: 0, width: 304, height: 540 },
    mvt: `z='1+0.08*on/${IMAGES}':x='(iw-iw/zoom)*0.5':y='(ih-ih/zoom)*0.3'` },
  { f: 'wa-9.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 290, top: 0, width: 304, height: 540 },
    mvt: `z='1.06':x='(iw-iw/zoom)*(1-on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  { f: '22.jpg', large: { left: 150, top: 0, width: 960, height: 540 }, haute: { left: 280, top: 0, width: 304, height: 540 },
    mvt: `z='1.06':x='(iw-iw/zoom)*(on/${IMAGES})':y='(ih-ih/zoom)*0.25'` },
  { f: 'wa-2.jpg', large: { left: 0, top: 0, width: 960, height: 540 }, haute: { left: 230, top: 0, width: 304, height: 540 },
    mvt: `z='1.08-0.08*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.35'` },
  { f: 'wa-7.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 484, top: 0, width: 304, height: 540 },
    mvt: `z='1+0.08*on/${IMAGES}':x='(iw-iw/zoom)*0.5':y='(ih-ih/zoom)*0.3'` },
  { f: 'wa-10.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 360, top: 0, width: 304, height: 540 },
    mvt: `z='1.06':x='(iw-iw/zoom)*(1-on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  { f: 'wa-5.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 260, top: 0, width: 304, height: 540 },
    mvt: `z='1.06':x='(iw-iw/zoom)*(on/${IMAGES})':y='(ih-ih/zoom)*0.25'` },
  { f: 'wa-6.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 420, top: 0, width: 304, height: 540 },
    mvt: `z='1+0.08*on/${IMAGES}':x='(iw-iw/zoom)*0.5':y='(ih-ih/zoom)*0.3'` },
  { f: '20.jpg', large: { left: 100, top: 0, width: 960, height: 540 }, haute: { left: 468, top: 0, width: 304, height: 540 },
    mvt: `z='1.08-0.08*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.35'` },
  { f: 'wa-4.jpg', large: { left: 0, top: 0, width: 960, height: 540 }, haute: { left: 230, top: 0, width: 304, height: 540 },
    mvt: `z='1.06':x='(iw-iw/zoom)*(on/${IMAGES})':y='(ih-ih/zoom)*0.25'` },
  // les trois amies : une photo en hauteur, la zone en largeur prend les visages
  { f: '17.jpg', large: { left: 0, top: 90, width: 648, height: 364 }, haute: { left: 100, top: 0, width: 455, height: 809 },
    mvt: `z='1.06':x='(iw-iw/zoom)*(1-on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  { f: 'wa-1.jpg', large: { left: 96, top: 0, width: 960, height: 540 }, haute: { left: 400, top: 0, width: 304, height: 540 },
    mvt: `z='1+0.08*on/${IMAGES}':x='(iw-iw/zoom)*0.5':y='(ih-ih/zoom)*0.3'` },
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
const TEINTE = 'unsharp=5:5:0.5,eq=saturation=1.04:contrast=1.03,colorbalance=rs=.05:bs=-.05:rm=.04:bm=-.05';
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
  await sharp(`${TMP}${format}-poster.jpg`).webp({ quality: 86, effort: 6, smartSubsample: true }).toFile(poster);
  return fin - debut;
}

const duree = await fabriquer({ format: 'large', l: 1920, h: 1080, crf: 27,
  sortie: 'public/video/nuit-de-gloire-joie-v8-1080.mp4', poster: 'public/img/joie-poster-v8.webp' });
await fabriquer({ format: 'haute', l: 1080, h: 1920, crf: 29,
  sortie: 'public/video/nuit-de-gloire-joie-v8-portrait.mp4', poster: 'public/img/joie-poster-portrait-v8.webp' });

await rm(TMP, { recursive: true, force: true });
console.log(`vidéo prête : ${duree.toFixed(1)} s en boucle, en largeur (1080p) et en hauteur, plus les deux images fixes`);
