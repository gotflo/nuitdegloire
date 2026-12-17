// Fabrique la vidéo de fond de l'ouverture (haut de la page d'accueil) à partir d'un plan de louange :
// une assemblée en tenues or, champagne et terracotta, les mains levées vers les lumières, filmée au ralenti.
// Le plan d'origine dure 8 secondes et se range dans _photos-sources/videos/ (hors git, jamais en ligne).
//
// Pour que la boucle tourne sans saut, le plan est joué à l'endroit puis à l'envers : la caméra avance,
// puis recule, et la dernière image rejoint la première. La boucle commence au milieu du plan,
// sur l'image qui sert aussi d'image fixe, pour que le passage de l'image fixe à la vidéo ne se voie pas.
//
// Usage : npm run video-louange (il faut ffmpeg dans le PATH)
//
// Sorties (changer le numéro de version à chaque nouvelle vidéo, voir mise-en-ligne.md) :
//   public/video/nuit-de-gloire-louange-v1-1080.mp4      écrans en largeur, 1920x1080
//   public/video/nuit-de-gloire-louange-v1-portrait.mp4  écrans en hauteur (téléphones, tablettes tenues droites), 720x1280
//   public/img/louange-poster-v1.webp                    image fixe en largeur (avant la lecture, ou seule si moins d'animations)
//   public/img/louange-poster-portrait-v1.webp           image fixe en hauteur
import sharp from 'sharp';
import { spawn } from 'node:child_process';

const SOURCE = '_photos-sources/videos/louange-01.mp4';
const FPS = 24;
const DEBUT = 24;             // on laisse de côté la première seconde, où un bras passe vite devant la caméra
const IMAGES = 192 - DEBUT;   // le plan fait 8 secondes
const DEPART = 84;            // la boucle et l'image fixe commencent ici (4,5 s du plan), sur les visages qui chantent

// Étalonnage « nuit » : plus sombre et plus profond que l'original, pour que le logo doré et le texte passent devant.
// Les oranges perdent un peu de saturation et tournent légèrement vers le jaune, les hautes lumières tombent
// sur le champagne au lieu du blanc, et les noirs tirent vers le brun de la nuit du site. Les ombres restent
// chaudes pour garder aux peaux leur couleur. Essayé contre l'or chaud d'origine et un virage terracotta et champagne :
// c'est lui qui garde le texte le plus lisible et le logo le plus net.
// Le léger débruitage retire le grain du plan, qui pèse lourd sans se voir derrière le voile.
const COURBES = [
  "r='0/0.035 0.25/0.15 0.5/0.36 0.75/0.62 0.9/0.8 1/0.92'",
  "g='0/0.02 0.25/0.15 0.5/0.36 0.75/0.615 0.9/0.78 1/0.88'",
  "b='0/0.012 0.25/0.15 0.5/0.355 0.75/0.59 0.9/0.72 1/0.78'",
].join(':');
const TEINTE = `eq=saturation=0.7,curves=${COURBES},hue=h=4,colorbalance=rs=0.035:bs=-0.02,hqdn3d=2:2:8:8`;

// En hauteur, on garde une bande de 608 pixels sur 1920 : elle suit les mains levées au début du plan,
// puis la femme qui chante.
const FORMATS = {
  large: {
    cadre: 'scale=1920:1080', crf: 29,
    sortie: 'public/video/nuit-de-gloire-louange-v1-1080.mp4', poster: 'public/img/louange-poster-v1.webp',
  },
  haute: {
    cadre: 'crop=608:1080:520:0,scale=720:1280:flags=lanczos', crf: 29,
    sortie: 'public/video/nuit-de-gloire-louange-v1-portrait.mp4', poster: 'public/img/louange-poster-portrait-v1.webp',
  },
};

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg s'est arrêté (code ${code})`))));
  });
}

for (const [nom, f] of Object.entries(FORMATS)) {
  // à l'endroit, à l'envers sans les deux bouts, puis encore à l'endroit pour couper la boucle à partir de DEPART
  const boucle = 2 * IMAGES - 2;
  const graphe = [
    `[0:v]trim=start_frame=${DEBUT},setpts=PTS-STARTPTS,${TEINTE},${f.cadre},setsar=1,split=3[a][b][c]`,
    `[b]reverse,trim=start_frame=1:end_frame=${IMAGES - 1},setpts=PTS-STARTPTS[r]`,
    `[a][r][c]concat=n=3:v=1:a=0,trim=start_frame=${DEPART}:end_frame=${DEPART + boucle},setpts=N/${FPS}/TB,fps=${FPS}[v]`,
  ].join(';');
  await ffmpeg([
    '-i', SOURCE, '-filter_complex', graphe, '-map', '[v]', '-an',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(f.crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-movflags', '+faststart', f.sortie,
  ]);

  // l'image fixe est la première image de la boucle
  const png = await new Promise((resolve, reject) => {
    const morceaux = [];
    const p = spawn('ffmpeg', ['-v', 'error', '-i', f.sortie, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-']);
    p.stdout.on('data', (d) => morceaux.push(d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(morceaux)) : reject(new Error(`ffmpeg s'est arrêté (code ${code})`))));
  });
  await sharp(png).webp({ quality: 72 }).toFile(f.poster);
  console.log(`${nom} : ${f.sortie} et ${f.poster}`);
}
