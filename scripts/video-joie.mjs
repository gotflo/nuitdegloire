// Fabrique la vidéo d'ambiance « Une nuit de joie » (page d'accueil) à partir de cinq photos de nos cultes.
// Chaque photo bouge doucement (zoom ou glissement), les plans s'enchaînent en fondu, sans son.
//
// Usage : npm run video
// Il faut ffmpeg dans le PATH et les photos d'origine du site principal
// (variable EVH_SITE, sinon le dossier voisin ../evh_site).
//
// Sorties :
//   public/video/nuit-de-gloire-joie-720.mp4   ordinateurs et tablettes
//   public/video/nuit-de-gloire-joie-480.mp4   téléphones
//   public/img/joie-poster.webp                image fixe (avant la lecture, ou seule si moins d'animations)
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';

const SRC = `${process.env.EVH_SITE ?? '../evh_site'}/_photos-sources/`;
const TMP = 'scripts/.video-tmp/';
const DUREE = 2.8;              // secondes par plan
const FONDU = 0.8;              // durée d'un fondu enchaîné
const IMAGES = 67;              // images par plan moins une (2,8 s à 24 images par seconde)

// photo, recadrage facultatif (en pixels, avant le format 16:9), mouvement
const plans = [
  { f: 'P1086458.JPG', mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` },
  { f: 'P1086441.png', zone: { left: 190, top: 0, width: 920, height: 518 }, // sans le bandeau du bas
    mvt: `z='1.12':x='(iw-iw/zoom)*(1-on/${IMAGES})':y='(ih-ih/zoom)/2'` },
  { f: 'P1086693.JPG', mvt: `z='1.14-0.12*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` },
  { f: 'P1081840.JPG', mvt: `z='1+0.10*on/${IMAGES}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*0.35'` },
  { f: 'P1086738.JPG', mvt: `z='1.12':x='(iw-iw/zoom)*(on/${IMAGES})':y='(ih-ih/zoom)*0.4'` },
];

// sans cache, sharp ne garde pas les fichiers ouverts (sinon Windows refuse de les effacer à la fin)
sharp.cache(false);

const ffmpeg = (args) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg a échoué (est-il installé et dans le PATH ?)');
};

await mkdir(TMP, { recursive: true });
await mkdir('public/video', { recursive: true });

// 1. Plans en 2560x1440 (deux fois la taille finale, pour un mouvement sans saccade)
for (const [i, p] of plans.entries()) {
  let img = sharp(SRC + p.f).rotate();
  if (p.zone) img = img.extract(p.zone);
  await img.resize(2560, 1440, { fit: 'cover', position: sharp.strategy.attention }).jpeg({ quality: 92 }).toFile(`${TMP}${i}.jpg`);
}

// 2. Montage : mouvement, fondus enchaînés, teinte chaude, fondu au noir au début et à la fin (boucle douce)
const entrees = plans.flatMap((_, i) => ['-loop', '1', '-framerate', '24', '-t', String(DUREE), '-i', `${TMP}${i}.jpg`]);
const filtres = plans.map((p, i) =>
  `[${i}]zoompan=${p.mvt}:s=1280x720:fps=24:d=1,trim=duration=${DUREE},setpts=PTS-STARTPTS,fps=24[c${i}]`);
let precedent = 'c0';
for (let i = 1; i < plans.length; i++) {
  filtres.push(`[${precedent}][c${i}]xfade=transition=fade:duration=${FONDU}:offset=${(i * (DUREE - FONDU)).toFixed(2)}[x${i}]`);
  precedent = `x${i}`;
}
const total = plans.length * DUREE - (plans.length - 1) * FONDU;
filtres.push(`[${precedent}]eq=saturation=1.04:contrast=1.03,colorbalance=rs=.05:bs=-.05:rm=.04:bm=-.05,` +
  `fade=t=in:st=0:d=0.5,fade=t=out:st=${(total - 0.5).toFixed(2)}:d=0.5,format=yuv420p[v]`);

const h264 = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-profile:v', 'high', '-movflags', '+faststart', '-an'];
ffmpeg([...entrees, '-filter_complex', filtres.join(';'), '-map', '[v]', '-r', '24', ...h264, 'public/video/nuit-de-gloire-joie-720.mp4']);
ffmpeg(['-i', 'public/video/nuit-de-gloire-joie-720.mp4', '-vf', 'scale=854:480:flags=lanczos', ...h264, 'public/video/nuit-de-gloire-joie-480.mp4']);

// 3. Image fixe
ffmpeg(['-ss', '1.4', '-i', 'public/video/nuit-de-gloire-joie-720.mp4', '-frames:v', '1', '-q:v', '3', `${TMP}poster.jpg`]);
await sharp(`${TMP}poster.jpg`).webp({ quality: 72 }).toFile('public/img/joie-poster.webp');

await rm(TMP, { recursive: true, force: true });
console.log(`vidéo prête : ${total.toFixed(1)} s, 720p et 480p, plus l'image fixe`);
