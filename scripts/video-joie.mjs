// Fabrique la vidéo d'ambiance « Une nuit de joie » (page d'accueil) à partir de six photos de nos cultes.
// Chaque photo bouge doucement (zoom ou glissement), les plans s'enchaînent en fondu, sans son.
//
// Usage : npm run video
// Il faut ffmpeg dans le PATH et les photos d'origine du site principal
// (variable EVH_SITE, sinon le dossier voisin ../evh_site).
//
// Sorties :
//   public/video/nuit-de-gloire-joie-v3-1080.mp4  ordinateurs et tablettes (la vidéo couvre toute la largeur)
//   public/video/nuit-de-gloire-joie-v3-720.mp4   téléphones
//   public/img/joie-poster-v3.webp                image fixe (avant la lecture, ou seule si moins d'animations)
//
// Netteté : toutes les photos sont des originaux d'au moins 4272 pixels de large, jamais agrandis. Chaque plan est d'abord
// réduit en 3840x2160 (deux fois la taille finale) pour que le mouvement reste fin, puis filmé en 1920x1080.
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';

const SRC = `${process.env.EVH_SITE ?? '../evh_site'}/_photos-sources/`;
const TMP = 'scripts/.video-tmp/';
const DUREE = 2.8;              // secondes par plan
const FONDU = 0.8;              // durée d'un fondu enchaîné
const IMAGES = 67;              // images par plan moins une (2,8 s à 24 images par seconde)

// photo (original de 6000 pixels), recadrage facultatif (en pixels, avant le format 16:9), mouvement
// (les quatre premiers plans : l'assemblée qui chante et qui danse, photos de décembre 2026)
const plans = [
  { f: 'P1150974.JPG', mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.6'` },
  { f: 'P1150967.JPG', mvt: `z='1.12':x='(iw-iw/zoom)*(on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  { f: 'P1148725.JPG', mvt: `z='1.14-0.12*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` },
  { f: 'P1151041.JPG', mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.3'` },
  { f: 'P1135818.JPG', mvt: `z='1.12':x='(iw-iw/zoom)*(1-on/${IMAGES})':y='(ih-ih/zoom)*0.3'` },
  { f: 'P1086458.JPG', mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` },
];

// sans cache, sharp ne garde pas les fichiers ouverts (sinon Windows refuse de les effacer à la fin)
sharp.cache(false);

const ffmpeg = (args) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg a échoué (est-il installé et dans le PATH ?)');
};

await mkdir(TMP, { recursive: true });
await mkdir('public/video', { recursive: true });

// 1. Plans en 3840x2160 (deux fois la taille finale, pour un mouvement sans saccade)
for (const [i, p] of plans.entries()) {
  let img = sharp(SRC + p.f).rotate();
  if (p.zone) img = img.extract(p.zone);
  await img.resize(3840, 2160, { fit: 'cover', position: sharp.strategy.attention }).jpeg({ quality: 94 }).toFile(`${TMP}${i}.jpg`);
}

// 2. Montage : mouvement, fondus enchaînés, teinte chaude, fondu au noir au début et à la fin (boucle douce)
const entrees = plans.flatMap((_, i) => ['-loop', '1', '-framerate', '24', '-t', String(DUREE), '-i', `${TMP}${i}.jpg`]);
const filtres = plans.map((p, i) =>
  `[${i}]zoompan=${p.mvt}:s=1920x1080:fps=24:d=1,trim=duration=${DUREE},setpts=PTS-STARTPTS,fps=24[c${i}]`);
let precedent = 'c0';
for (let i = 1; i < plans.length; i++) {
  filtres.push(`[${precedent}][c${i}]xfade=transition=fade:duration=${FONDU}:offset=${(i * (DUREE - FONDU)).toFixed(2)}[x${i}]`);
  precedent = `x${i}`;
}
const total = plans.length * DUREE - (plans.length - 1) * FONDU;
filtres.push(`[${precedent}]hqdn3d=1:1:2:2,unsharp=5:5:0.35,eq=saturation=1.04:contrast=1.03,colorbalance=rs=.05:bs=-.05:rm=.04:bm=-.05,` +
  `fade=t=in:st=0:d=0.5,fade=t=out:st=${(total - 0.5).toFixed(2)}:d=0.5,format=yuv420p[v]`);

const h264 = (crf) => ['-c:v', 'libx264', '-preset', 'slow', '-tune', 'film', '-crf', String(crf), '-profile:v', 'high', '-movflags', '+faststart', '-an'];
ffmpeg([...entrees, '-filter_complex', filtres.join(';'), '-map', '[v]', '-r', '24', ...h264(27), 'public/video/nuit-de-gloire-joie-v3-1080.mp4']);
ffmpeg(['-i', 'public/video/nuit-de-gloire-joie-v3-1080.mp4', '-vf', 'scale=1280:720:flags=lanczos', ...h264(28), 'public/video/nuit-de-gloire-joie-v3-720.mp4']);

// 3. Image fixe
ffmpeg(['-ss', '1.4', '-i', 'public/video/nuit-de-gloire-joie-v3-1080.mp4', '-frames:v', '1', '-q:v', '2', `${TMP}poster.jpg`]);
await sharp(`${TMP}poster.jpg`).webp({ quality: 80 }).toFile('public/img/joie-poster-v3.webp');

await rm(TMP, { recursive: true, force: true });
console.log(`vidéo prête : ${total.toFixed(1)} s, 1080p et 720p, plus l'image fixe`);
