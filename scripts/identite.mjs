// Identité visuelle : logo VH recadré, photo du pasteur, icônes du site et image de partage.
// Usage : npm run identite (à relancer seulement si le logo, la photo ou l'affiche changent).
// L'image de partage est dessinée en HTML puis photographiée par Chrome ou Edge en mode sans fenêtre,
// pour garder exactement les polices et la lampe du site.
import sharp from 'sharp';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PUB = 'public';
const IMG = join(PUB, 'img');
const TMP = 'scripts/.identite-tmp';
const NUIT = '#160c08';
await mkdir(TMP, { recursive: true });

// ---------- 1. Logo VH, recadré au plus près ----------
const logoSrc = join(IMG, 'logo-evh-300.png');
const logo = await sharp(logoSrc).ensureAlpha().extract({ left: 31, top: 52, width: 229, height: 198 }).png().toBuffer();
await sharp(logo).png({ palette: true, quality: 95 }).toFile(join(IMG, 'vh-or.png'));
console.log('vh-or.png 229x198');

// ---------- 2. Photo du pasteur (vient du site principal) ----------
// dossier du site principal : variable EVH_SITE, sinon le dossier voisin ../evh_site
const pasteur = `${process.env.EVH_SITE ?? '../evh_site'}/public/img/pasteur_abraham/pastor_abraham.jpg`;
for (const w of [480, 800]) {
  await sharp(pasteur).extract({ left: 150, top: 0, width: 800, height: 1000 })
    .resize({ width: w }).webp({ quality: 76 }).toFile(join(IMG, `pasteur-abraham-andebi-${w}.webp`));
}
console.log('pasteur-abraham-andebi 480 / 800');

// ---------- 3. Icônes : le VH doré sur le fond de nuit ----------
async function icone(taille, { arrondi = 0, part = 0.74 } = {}) {
  const fond = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}"><rect width="${taille}" height="${taille}" rx="${arrondi}" fill="${NUIT}"/></svg>`);
  const largeur = Math.round(taille * part);
  const vh = await sharp(logo).resize({ width: largeur, kernel: 'lanczos3' }).toBuffer();
  const { height: hauteur } = await sharp(vh).metadata();
  return sharp(fond).composite([{ input: vh, left: Math.round((taille - largeur) / 2), top: Math.round((taille - hauteur) / 2 + taille * 0.01) }]).png().toBuffer();
}

const ico = { 16: await icone(16, { arrondi: 3, part: 0.9 }), 32: await icone(32, { arrondi: 6, part: 0.86 }), 48: await icone(48, { arrondi: 9, part: 0.82 }) };
await writeFile(join(PUB, 'favicon-32.png'), ico[32]);
await writeFile(join(PUB, 'apple-touch-icon.png'), await icone(180, { part: 0.7 }));
await writeFile(join(PUB, 'icon-192.png'), await icone(192, { part: 0.6 }));
await writeFile(join(PUB, 'icon-512.png'), await icone(512, { part: 0.6 }));

// favicon.ico : un conteneur ICO qui porte directement les trois PNG
const tailles = [16, 32, 48];
const tete = Buffer.alloc(6 + 16 * tailles.length);
tete.writeUInt16LE(0, 0); tete.writeUInt16LE(1, 2); tete.writeUInt16LE(tailles.length, 4);
let decalage = tete.length;
tailles.forEach((t, i) => {
  const o = 6 + 16 * i;
  tete.writeUInt8(t, o); tete.writeUInt8(t, o + 1); tete.writeUInt8(0, o + 2); tete.writeUInt8(0, o + 3);
  tete.writeUInt16LE(1, o + 4); tete.writeUInt16LE(32, o + 6);
  tete.writeUInt32LE(ico[t].length, o + 8); tete.writeUInt32LE(decalage, o + 12);
  decalage += ico[t].length;
});
await writeFile(join(PUB, 'favicon.ico'), Buffer.concat([tete, ...tailles.map((t) => ico[t])]));
console.log('favicon.ico, favicon-32, apple-touch-icon, icon-192, icon-512');

await writeFile(join(PUB, 'site.webmanifest'), JSON.stringify({
  name: 'Nuit de Gloire 26-27 · Vases d\'Honneur Chicoutimi',
  short_name: 'Nuit de Gloire',
  lang: 'fr-CA',
  start_url: '/',
  display: 'browser',
  background_color: NUIT,
  theme_color: NUIT,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
}, null, 2) + '\n');

// ---------- 4. Image de partage 1200 x 630 ----------
const b64 = async (p) => (await readFile(p)).toString('base64');
const police = (p) => `node_modules/${p}`;
const lampeAstro = await readFile('src/components/Lampe.astro', 'utf8');
const lampe = lampeAstro.slice(lampeAstro.indexOf('<svg'), lampeAstro.indexOf('</svg>') + 6)
  .replace(/class=\{`[^`]*`\}/, 'class="lampe"')
  .replace(/\{`url\(#\$\{g\('(\w+)'\)\}\)`\}/g, '"url(#l-$1)"')
  .replace(/=\{g\('(\w+)'\)\}/g, '="l-$1"');

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
@font-face{font-family:Gloock;src:url(data:font/woff2;base64,${await b64(police('@fontsource/gloock/files/gloock-latin-400-normal.woff2'))}) format('woff2')}
@font-face{font-family:Newsreader;font-weight:200 800;src:url(data:font/woff2;base64,${await b64(police('@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2'))}) format('woff2')}
@font-face{font-family:Main;src:url(data:font/woff2;base64,${await b64(police('@fontsource/waiting-for-the-sunrise/files/waiting-for-the-sunrise-latin-400-normal.woff2'))}) format('woff2')}
*{box-sizing:border-box}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:${NUIT}}
.c{position:relative;width:1200px;height:630px;overflow:hidden;color:#e6cfa3;
  background:radial-gradient(circle at 84% 36%,rgba(242,207,99,.20),rgba(192,92,51,.10) 30%,transparent 58%),radial-gradient(circle at 10% 110%,rgba(192,92,51,.16),transparent 45%),${NUIT}}
.grain{position:absolute;inset:0;opacity:.09;mix-blend-mode:screen}
.marque{position:absolute;left:74px;top:56px;display:flex;align-items:center;gap:20px}
.marque img{height:58px;width:auto}
.marque p{margin:0;font:500 23px/1.25 Newsreader;letter-spacing:.01em;padding-left:20px;border-left:1px solid rgba(230,207,163,.3)}
.marque p span{display:block;font-weight:400;font-size:19px;opacity:.72}
h1{position:absolute;left:68px;top:168px;margin:0;font:400 146px/.86 Gloock;color:#f3e8d4;letter-spacing:-.025em}
h1>span{display:block}
h1 .l2{padding-left:.42em;position:relative}
.annee{position:absolute;font:400 66px/1 Main;letter-spacing:0;color:#f2cf63;transform:rotate(-10deg);top:-.35em;margin-left:.18em;white-space:nowrap;text-shadow:0 0 22px rgba(242,207,99,.45)}
.infos{position:absolute;left:76px;bottom:60px;margin:0;font:400 27px/1.42 Newsreader}
.infos b{font-weight:600;color:#f3e8d4}
.lampe{position:absolute;right:6px;top:150px;width:540px;height:auto;overflow:visible}
.mot{position:absolute;right:92px;bottom:74px;margin:0;font:400 34px/1 Main;color:#d8b23f;transform:rotate(-3deg);text-align:right}
.mot span{display:block;font:500 15px/1.6 Newsreader;letter-spacing:.14em;text-transform:uppercase;color:rgba(230,207,163,.7);transform:none}
</style></head><body><div class="c">
<svg class="grain" width="1200" height="630" aria-hidden="true"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .7  0 0 0 .9 0"/></filter><rect width="1200" height="630" filter="url(#g)"/></svg>
<div class="marque"><img src="data:image/png;base64,${logo.toString('base64')}" alt=""><p>Église Vases d'Honneur Chicoutimi<span>Assemblée Plénitude d'Amour</span></p></div>
<h1><span>Nuit de</span><span class="l2">Gloire <span class="annee">26-27</span></span></h1>
${lampe}
<p class="mot">« Au milieu de la nuit, on cria »<span>Matthieu 25:6</span></p>
<p class="infos"><b>Jeudi 31 décembre 2026</b>, accueil dès 21 h<br>70, rue Racine Est, Chicoutimi · entrée libre</p>
</div></body></html>`;

const page = resolve(TMP, 'partage.html');
const photo = resolve(TMP, 'partage.png');
await writeFile(page, html);
const navigateurs = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const nav = navigateurs.find((n) => existsSync(n));
if (!nav) throw new Error('Chrome ou Edge introuvable pour dessiner l\'image de partage');
execFileSync(nav, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1200,630', '--virtual-time-budget=4000', `--screenshot=${photo}`, pathToFileURL(page).href], { stdio: 'ignore' });
await sharp(photo).resize(1200, 630, { fit: 'cover', position: 'top' }).jpeg({ quality: 86, mozjpeg: true })
  .toFile(join(IMG, 'partage-nuit-de-gloire.jpg'));
console.log('partage-nuit-de-gloire.jpg 1200x630');
await rm(TMP, { recursive: true, force: true });
