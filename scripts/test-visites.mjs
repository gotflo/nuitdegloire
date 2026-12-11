// Essai complet de la mesure des visites, de bout en bout : les vrais scripts PHP
// (public/api/visite.php et visites.php), une vraie base MySQL et, si Chrome est là, un vrai
// navigateur qui visite le site construit. Tout se passe dans un dossier temporaire, sur des
// ports à part : rien ne touche au serveur de production ni aux bases de l'ordinateur.
//
// Usage :
//   npm run build
//   node --experimental-websocket scripts/test-visites.mjs   (Node 20 ; Node 22 ou plus : sans l'option)
//   ... test-visites.mjs --servir   après les essais, garde tout ouvert 10 minutes et donne l'adresse
//                                    de la page des chiffres, pour la regarder dans un navigateur
//
// Il faut PHP 8.1 ou plus (pdo_mysql), MySQL 8 (mysqld) et le site principal à côté (../evh_site)
// pour sa bibliothèque PHP. Sous Windows avec Laragon, PHP et MySQL sont trouvés tout seuls.
// Variables : PHP_BIN, MYSQL_DIR, EVH_SITE, CHROME_BIN, NDG_TEST_PORT (8490 par défaut).

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

const SERVIR = process.argv.includes('--servir');
const DEPOT = resolve(import.meta.dirname, '..');
const EVH_SITE = process.env.EVH_SITE ? resolve(process.env.EVH_SITE) : siteVoisin();
function siteVoisin() {
  for (let d = DEPOT; dirname(d) !== d; d = dirname(d)) {
    const candidat = join(dirname(d), 'evh_site');
    if (existsSync(join(candidat, 'public/api/_lib/bootstrap.php'))) return candidat;
  }
  return resolve(DEPOT, '../evh_site');
}
function laragon(sousDossier, exe) {
  const dossier = join('C:/laragon/bin', sousDossier);
  if (process.platform !== 'win32' || !existsSync(dossier)) return null;
  for (const v of readdirSync(dossier).sort().reverse()) {
    const chemin = exe ? join(dossier, v, exe) : join(dossier, v);
    if (existsSync(chemin)) return chemin;
  }
  return null;
}
const exe = process.platform === 'win32' ? '.exe' : '';
const PHP = process.env.PHP_BIN || laragon('php', 'php.exe') || 'php';
const MYSQL_DIR = process.env.MYSQL_DIR || laragon('mysql', null);
const MYSQLD = MYSQL_DIR ? join(MYSQL_DIR, 'bin', `mysqld${exe}`) : 'mysqld';
const CHROME = process.env.CHROME_BIN || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((c) => existsSync(c));

const BASE = Number(process.env.NDG_TEST_PORT || 8490);
const PORT_PHP = BASE;
const PORT_MYSQL = BASE + 10;
const PORT_CHROME = BASE + 20;
const ICI = `http://127.0.0.1:${PORT_PHP}`;

const RACINE = mkdtempSync(join(tmpdir(), 'ndg-visites-'));
const PUBLIC_HTML = join(RACINE, 'public_html');
const SITE = join(PUBLIC_HTML, 'nuitdegloire');
const PRIVE = join(RACINE, 'evh_private');
const OUTIL = join(RACINE, 'outil.php');
const CLE = randomBytes(24).toString('base64url');
const enfants = [];

// Un vrai navigateur, pas un robot : le compteur écarte les agents « HeadlessChrome », « bot »...
const AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const envPropre = () => {
  const env = { ...process.env };
  for (const cle of Object.keys(env)) if (/^(DB_|MAIL_|SMTP_|NDG_|APP_ENV|ALLOWED_ORIGINS|EVH_)/i.test(cle)) delete env[cle];
  env.EVH_PRIVATE_DIR = PRIVE;
  return env;
};
const portLibre = (port) => new Promise((ok) => {
  const s = createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true)));
  s.listen(port, '127.0.0.1');
});
function lancer(cmd, argv) {
  const p = spawn(cmd, argv, { env: envPropre(), stdio: 'ignore', windowsHide: true });
  enfants.push(p);
  return p;
}
function outil(...argv) {
  const r = spawnSync(PHP, [OUTIL, ...argv], { env: envPropre(), encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`outil.php ${argv[0]} : ${r.stderr || r.stdout}`);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}
async function attendre(condition, delai, quoi) {
  const fin = Date.now() + delai;
  for (;;) {
    try { if (await condition()) return; } catch { /* pas encore prêt */ }
    if (Date.now() > fin) throw new Error(`${quoi} ne répond pas`);
    await pause(200);
  }
}
function ecrireEnv(plus = {}) {
  const valeurs = {
    APP_ENV: 'test',
    DB_DSN: `"mysql:host=127.0.0.1;port=${PORT_MYSQL};dbname=ndg_test;charset=utf8mb4"`,
    DB_USER: 'root',
    DB_PASSWORD: '',
    NDG_VISITES_CLE_SHA256: createHash('sha256').update(CLE).digest('hex'),
    ...plus,
  };
  const lignes = Object.entries(valeurs).filter(([, v]) => v !== null).map(([k, v]) => `${k}=${v}`);
  writeFileSync(join(PRIVE, '.env'), `${lignes.join('\n')}\n`);
}

async function preparer() {
  if (!existsSync(join(EVH_SITE, 'public/api/_lib/bootstrap.php'))) throw new Error(`Bibliothèque du site principal introuvable (EVH_SITE) : ${EVH_SITE}`);
  for (const port of [PORT_PHP, PORT_MYSQL, PORT_CHROME]) {
    if (!(await portLibre(port))) throw new Error(`Le port ${port} est déjà pris. Choisis un autre premier port avec NDG_TEST_PORT.`);
  }
  // La même organisation que sur le serveur : public_html/api/_lib, public_html/nuitdegloire, evh_private.
  mkdirSync(join(PUBLIC_HTML, 'api'), { recursive: true });
  cpSync(join(EVH_SITE, 'public/api/_lib'), join(PUBLIC_HTML, 'api/_lib'), { recursive: true });
  if (existsSync(join(DEPOT, 'dist/index.html'))) cpSync(join(DEPOT, 'dist'), SITE, { recursive: true });
  mkdirSync(join(SITE, 'api'), { recursive: true });
  cpSync(join(DEPOT, 'public/api'), join(SITE, 'api'), { recursive: true });
  mkdirSync(PRIVE, { recursive: true });
  ecrireEnv();

  // Routeur de php -S : imite le .htaccess (pages sans .html, dossiers internes refusés).
  writeFileSync(join(RACINE, 'routeur.php'), `<?php
$chemin = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/');
if (preg_match('#(^|/)(_|\\.)#', $chemin) && !str_starts_with($chemin, '/_assets/')) { http_response_code(403); echo 'Interdit'; return true; }
$racine = $_SERVER['DOCUMENT_ROOT'];
if ($chemin === '/') { $chemin = '/index.html'; }
if (is_file($racine . $chemin)) { return false; }
$page = $racine . rtrim($chemin, '/') . '.html';
if (is_file($page)) { header('Content-Type: text/html; charset=utf-8'); readfile($page); return true; }
http_response_code(404); if (is_file($racine . '/404.html')) { readfile($racine . '/404.html'); } return true;
`);
  writeFileSync(OUTIL, `<?php
declare(strict_types=1);
$commande = $argv[1] ?? '';
if ($commande === 'base') {
  $pdo = new PDO('mysql:host=127.0.0.1;port=${PORT_MYSQL};charset=utf8mb4', 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
  $pdo->exec('CREATE DATABASE IF NOT EXISTS ndg_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  echo json_encode(true); exit;
}
$pdo = new PDO('mysql:host=127.0.0.1;port=${PORT_MYSQL};dbname=ndg_test;charset=utf8mb4', 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
if ($commande === 'arret') { $pdo->exec('SHUTDOWN'); echo json_encode(true); exit; }
if ($commande === 'sql') { $s = $pdo->prepare($argv[2]); $s->execute(array_slice($argv, 3)); echo json_encode($s->columnCount() ? $s->fetchAll(PDO::FETCH_ASSOC) : true); exit; }
fwrite(STDERR, 'commande inconnue'); exit(1);
`);

  const donnees = join(RACINE, 'mysql-data');
  const init = spawnSync(MYSQLD, ['--no-defaults', '--initialize-insecure', `--datadir=${donnees}`, ...(MYSQL_DIR ? [`--basedir=${MYSQL_DIR}`] : [])], { encoding: 'utf8', windowsHide: true });
  if (init.status !== 0) throw new Error(`mysqld --initialize-insecure a échoué : ${init.stderr || init.error?.message}`);
  lancer(MYSQLD, ['--no-defaults', `--datadir=${donnees}`, ...(MYSQL_DIR ? [`--basedir=${MYSQL_DIR}`] : []),
    `--port=${PORT_MYSQL}`, '--bind-address=127.0.0.1', '--mysqlx=OFF', '--skip-log-bin', `--log-error=${join(RACINE, 'mysql.err')}`, '--innodb-buffer-pool-size=32M']);
  await attendre(() => { outil('base'); return true; }, 60000, 'MySQL');

  lancer(PHP, ['-S', `127.0.0.1:${PORT_PHP}`, '-t', SITE, join(RACINE, 'routeur.php')]);
  await attendre(async () => (await fetch(`${ICI}/api/visite.php`)).status === 204, 20000, 'PHP');
}

// ------------------------------------------------------------------ outils d'essai

async function envoi(champs, { agent = AGENT, origine = ICI, entetes = {}, methode = 'POST' } = {}) {
  const h = { 'User-Agent': agent, ...entetes };
  if (origine) h.Origin = origine;
  const r = await fetch(`${ICI}/api/visite.php`, { method: methode, headers: h, body: methode === 'POST' ? new URLSearchParams(champs) : undefined });
  if (r.status !== 204) throw new Error(`visite.php a répondu ${r.status} au lieu de 204`);
  return r;
}
/** Tous les totaux, sous la forme { 'vues /': 3, 'visiteurs ': 1, ... } (la table n'existe peut-être pas encore). */
function totaux() {
  const existe = outil('sql', "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = 'ndg_test' AND table_name = 'ndg_visites'")[0].n;
  if (!Number(existe)) return {};
  const t = {};
  for (const l of outil('sql', 'SELECT mesure, cle, SUM(n) AS n FROM ndg_visites GROUP BY mesure, cle')) t[`${l.mesure} ${l.cle}`] = Number(l.n);
  return t;
}
function ecart(avant, apres) {
  const d = {};
  for (const k of new Set([...Object.keys(avant), ...Object.keys(apres)])) {
    const v = (apres[k] ?? 0) - (avant[k] ?? 0);
    if (v) d[k] = v;
  }
  return d;
}

let reussis = 0;
const rates = [];
let section = '';
function partie(nom) { section = nom; console.log(`\n${nom}`); }
async function essai(nom, fn) {
  try { await fn(); reussis++; console.log(`  ok     ${nom}`); } catch (e) { rates.push(`${section} : ${nom}`); console.log(`  RATÉ   ${nom}\n         ${e.message}`); }
}
/** Les clés d'un objet dans l'ordre alphabétique, pour comparer des totaux sans dépendre de leur ordre. */
const trie = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
function egal(obtenu, attendu, quoi = '') {
  const a = JSON.stringify(trie(obtenu)), b = JSON.stringify(trie(attendu));
  if (a !== b) throw new Error(`${quoi ? `${quoi} : ` : ''}obtenu ${a}, attendu ${b}`);
}
function vrai(c, quoi) { if (!c) throw new Error(quoi); }
/** Ce qui change dans les totaux pendant fn. */
async function change(fn) { const avant = totaux(); await fn(); return ecart(avant, totaux()); }

// ------------------------------------------------------------------ navigateur (facultatif)

async function navigateur() {
  const profil = join(RACINE, 'chrome');
  const p = lancer(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT_CHROME}`, `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', 'about:blank']);
  let cibles;
  await attendre(async () => { cibles = await (await fetch(`http://127.0.0.1:${PORT_CHROME}/json/list`)).json(); return cibles.some((c) => c.type === 'page'); }, 20000, 'Chrome');
  const ws = new WebSocket(cibles.find((c) => c.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let id = 0;
  const attente = new Map(), ecoutes = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && attente.has(msg.id)) { const { ok, ko } = attente.get(msg.id); attente.delete(msg.id); msg.error ? ko(new Error(msg.error.message)) : ok(msg.result); }
    else if (msg.method) ecoutes.forEach((e) => e(msg));
  };
  const envoyer = (method, params = {}) => new Promise((ok, ko) => { const i = ++id; attente.set(i, { ok, ko }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evenement = (nom) => new Promise((ok) => { const e = (msg) => { if (msg.method === nom) { ecoutes.splice(ecoutes.indexOf(e), 1); ok(); } }; ecoutes.push(e); setTimeout(ok, 15000); });
  await envoyer('Page.enable');
  await envoyer('Emulation.setUserAgentOverride', { userAgent: AGENT });
  const ouvrir = async (url) => { const c = evenement('Page.loadEventFired'); await envoyer('Page.navigate', { url: ICI + url }); await c; await pause(1200); };
  const js = async (expr) => (await envoyer('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;
  return { ouvrir, js, fermer: () => { try { ws.close(); } catch { /* déjà fermé */ } p.kill(); } };
}

// ------------------------------------------------------------------ essais

async function essais() {
  partie('Compter');
  await essai('la table se crée toute seule au premier envoi, et une première visite compte partout', async () => {
    egal(totaux(), {}, 'avant');
    const d = await change(() => envoi({ p: '/', n: '1', j: '1', s: 'l.facebook.com', a: 'mobile' }));
    egal(d, { 'appareils mobile': 1, 'nouveaux ': 1, 'sources facebook': 1, 'visiteurs ': 1, 'vues /': 1 });
  });
  await essai("une deuxième page du même appareil : une page vue de plus, pas un visiteur", async () => {
    egal(await change(() => envoi({ p: '/inviter' })), { 'vues /inviter': 1 });
  });
  await essai("le même appareil revient un autre jour : visiteur du jour, mais pas nouveau", async () => {
    egal(await change(() => envoi({ p: '/', j: '1', s: '', a: 'ordinateur' })), { 'appareils ordinateur': 1, 'sources direct': 1, 'visiteurs ': 1, 'vues /': 1 });
  });

  partie('Ce qui est gardé');
  await essai("jamais les paramètres d'une adresse (les invitations portent des prénoms)", async () => {
    egal(await change(() => envoi({ p: '/?pour=Marie&de=Paul' })), { 'vues /': 1 });
    egal(outil('sql', "SELECT COUNT(*) AS n FROM ndg_visites WHERE cle LIKE '%Marie%' OR cle LIKE '%pour%'")[0].n, 0, 'trace du prénom');
  });
  await essai('les adresses sont ramenées aux pages du site, le reste devient « autre »', async () => {
    egal(await change(async () => { await envoi({ p: '/inviter.html' }); await envoi({ p: '/index.html' }); await envoi({ p: '/infos-pratiques/' }); }), { 'vues /': 1, 'vues /infos-pratiques': 1, 'vues /inviter': 1 });
    egal(await change(async () => { await envoi({ p: '/wp-admin' }); await envoi({ p: 'x'.repeat(500) }); await envoi({}); }), { 'vues autre': 3 });
  });
  await essai('les sources sont ramenées à un nom simple', async () => {
    const d = await change(async () => {
      for (const s of ['www.google.ca', 'm.facebook.com', 'com.facebook.katana', 'vasesdhonneurchicoutimi.org', 'www.bing.com', '<script>', 'exemple.org']) await envoi({ p: '/', j: '1', s, a: 'mobile' });
    });
    for (const k of ['sources google', 'sources facebook', 'sources bing', "sources site de l'église", 'sources autre', 'sources exemple.org']) vrai(d[k] >= 1, `${k} manquant : ${JSON.stringify(d)}`);
  });
  await essai("au plus 100 sources différentes par jour, les suivantes comptent comme « autre »", async () => {
    const avant = Object.keys(totaux()).filter((k) => k.startsWith('sources ')).length;
    for (let i = avant; i < 100; i++) await envoi({ p: '/', j: '1', s: `site-${i}.exemple.org`, a: 'mobile' });
    egal(await change(() => envoi({ p: '/', j: '1', s: 'encore-un.exemple.org', a: 'mobile' })), { 'appareils mobile': 1, 'sources autre': 1, 'visiteurs ': 1, 'vues /': 1 });
    egal((await change(() => envoi({ p: '/', j: '1', s: 'site-99.exemple.org', a: 'mobile' })))['sources site-99.exemple.org'], 1, 'une source déjà là reste comptée');
  });
  await essai('un type d\'appareil inconnu devient « ordinateur »', async () => {
    egal((await change(() => envoi({ p: '/', j: '1', a: 'frigo' })))['appareils ordinateur'], 1);
  });
  await essai("aucune adresse IP ni rien qui ressemble à un identifiant dans la base", async () => {
    const colonnes = outil('sql', "SELECT column_name AS c FROM information_schema.columns WHERE table_schema = 'ndg_test' AND table_name = 'ndg_visites' ORDER BY ordinal_position").map((l) => l.c ?? l.C ?? l.COLUMN_NAME);
    egal(colonnes, ['jour', 'mesure', 'cle', 'n'], 'colonnes');
    egal(outil('sql', "SELECT COUNT(*) AS n FROM ndg_visites WHERE cle REGEXP '[0-9]+\\\\.[0-9]+\\\\.[0-9]+\\\\.[0-9]+'")[0].n, 0, 'adresse IP');
  });

  partie('Ce qui n\'est jamais compté');
  for (const [nom, agent] of [['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'], ['aperçu Facebook', 'facebookexternalhit/1.1'], ['Chrome sans fenêtre', AGENT.replace('Chrome/', 'HeadlessChrome/')], ['agent vide', '']]) {
    await essai(`robot : ${nom}`, async () => { egal(await change(() => envoi({ p: '/', n: '1', j: '1' }, { agent })), {}); });
  }
  await essai('« Ne pas me suivre » (DNT) et Global Privacy Control', async () => {
    egal(await change(async () => { await envoi({ p: '/', n: '1', j: '1' }, { entetes: { DNT: '1' } }); await envoi({ p: '/', n: '1', j: '1' }, { entetes: { 'Sec-GPC': '1' } }); }), {});
  });
  await essai('un envoi depuis un autre site', async () => {
    egal(await change(() => envoi({ p: '/', n: '1', j: '1' }, { origine: 'https://exemple.com' })), {});
  });
  await essai('une simple lecture (GET)', async () => {
    egal(await change(() => envoi({}, { methode: 'GET' })), {});
  });
  await essai('le code interne reste fermé au web', async () => {
    egal((await fetch(`${ICI}/api/_visites/Compteur.php`)).status, 403);
  });

  partie('La page des chiffres');
  const page = (cle) => fetch(`${ICI}/api/visites.php${cle === undefined ? '' : `?cle=${encodeURIComponent(cle)}`}`);
  await essai('sans clé, ou avec une mauvaise clé : page introuvable', async () => {
    for (const c of [undefined, '', 'nimporte', CLE.slice(0, -1), `${CLE}x`]) egal((await page(c)).status, 404, `clé ${c}`);
  });
  await essai('avec la clé : les chiffres, sans cache ni référencement', async () => {
    const r = await page(CLE);
    egal(r.status, 200);
    vrai(/no-store/.test(r.headers.get('cache-control') ?? ''), 'Cache-Control');
    vrai(/noindex/.test(r.headers.get('x-robots-tag') ?? ''), 'X-Robots-Tag');
    egal(r.headers.get('referrer-policy'), 'no-referrer');
    const html = await r.text();
    const nouveaux = totaux()['nouveaux '];
    for (const t of ['Visiteurs différents', `<p class="chiffre">${nouveaux}</p>`, 'Jour par jour', 'Pages les plus vues', 'Inviter quelqu&#039;un', 'Facebook', 'Téléphone', 'Comment on compte'])
      vrai(html.includes(t), `« ${t} » absent de la page`);
    vrai(!/Warning|Fatal error|Notice|Deprecated/.test(html), 'erreur PHP dans la page');
    vrai(!html.includes(CLE), 'la clé ne doit pas être réécrite dans la page');
  });
  await essai("sans empreinte de clé dans la configuration : la page reste fermée", async () => {
    ecrireEnv({ NDG_VISITES_CLE_SHA256: null });
    try { egal((await page(CLE)).status, 404); } finally { ecrireEnv(); }
  });
  await essai('base injoignable : la page le dit sans rien casser, et l\'envoi répond toujours 204', async () => {
    ecrireEnv({ DB_DSN: `"mysql:host=127.0.0.1;port=${PORT_MYSQL + 1};dbname=ndg_test;charset=utf8mb4"` });
    try {
      const r = await page(CLE);
      egal(r.status, 200);
      vrai((await r.text()).includes('ne peuvent pas être lus'), 'message');
      await envoi({ p: '/', n: '1', j: '1' });
    } finally { ecrireEnv(); }
  });

  partie('Dans un vrai navigateur');
  if (!CHROME || typeof WebSocket === 'undefined' || !existsSync(join(SITE, 'index.html'))) {
    console.log(`  (passé : ${!CHROME ? 'Chrome introuvable' : typeof WebSocket === 'undefined' ? 'lancer avec node --experimental-websocket' : 'faire npm run build avant'})`);
    return;
  }
  const nav = await navigateur();
  try {
    await essai('première visite par un lien d\'invitation : un nouveau visiteur, sans le prénom', async () => {
      egal(await change(() => nav.ouvrir('/?pour=Marie&de=Paul')), { 'appareils ordinateur': 1, 'nouveaux ': 1, 'sources direct': 1, 'visiteurs ': 1, 'vues /': 1 });
      egal(outil('sql', "SELECT COUNT(*) AS n FROM ndg_visites WHERE cle LIKE '%Marie%'")[0].n, 0, 'trace du prénom');
    });
    await essai('le navigateur garde seulement la date du jour', async () => {
      const stocke = await nav.js('JSON.stringify(Object.entries(localStorage))');
      vrai(/^\[\["ndg-visite","\d{4}-\d{2}-\d{2}"\]\]$/.test(stocke), `contenu : ${stocke}`);
      vrai(!(await nav.js('document.cookie')), 'aucun cookie');
    });
    await essai('une autre page, puis la même rechargée : seulement des pages vues', async () => {
      egal(await change(async () => { await nav.ouvrir('/inviter'); await nav.ouvrir('/inviter'); await nav.ouvrir('/infos-pratiques'); }), { 'vues /infos-pratiques': 1, 'vues /inviter': 2 });
    });
    await essai('le lendemain, le même appareil : visiteur du jour, pas nouveau', async () => {
      await nav.js("localStorage.setItem('ndg-visite', '2000-01-01')");
      const d = await change(() => nav.ouvrir('/comment-se-rendre'));
      egal(d, { 'appareils ordinateur': 1, 'sources direct': 1, 'visiteurs ': 1, 'vues /comment-se-rendre': 1 });
    });
    await essai('la page introuvable est comptée comme telle', async () => {
      egal(await change(() => nav.ouvrir('/une-adresse-qui-nexiste-pas')), { 'vues /404': 1 });
    });
    await essai("un appareil qui a ouvert la page des chiffres n'est plus compté", async () => {
      await nav.ouvrir(`/api/visites.php?cle=${encodeURIComponent(CLE)}`);
      vrai(await nav.js("!document.getElementById('equipe').hidden"), 'la phrase « tes propres visites » doit être visible');
      await nav.js("localStorage.setItem('ndg-visite', '2000-01-01')");
      egal(await change(async () => { await nav.ouvrir('/'); await nav.ouvrir('/inviter'); }), {});
    });
  } finally { nav.fermer(); }
}

// ------------------------------------------------------------------ lancement

let code = 0;
try {
  await preparer();
  await essais();
  console.log(`\n${reussis} essai(s) réussi(s), ${rates.length} raté(s)`);
  for (const r of rates) console.log(`  - ${r}`);
  code = rates.length ? 1 : 0;
  if (SERVIR) {
    console.log(`\nPage des chiffres : ${ICI}/api/visites.php?cle=${CLE}\nLe site : ${ICI}/\nTout s'arrête dans 10 minutes.`);
    await pause(10 * 60 * 1000);
  }
} catch (e) {
  console.error(`\nArrêt : ${e.message}`);
  code = 2;
} finally {
  try { outil('arret'); } catch { /* déjà arrêté */ }
  await pause(800);
  for (const p of enfants) if (p.exitCode === null) { try { p.kill(); } catch { /* déjà arrêté */ } }
  await pause(800);
  try { rmSync(RACINE, { recursive: true, force: true }); } catch { /* fichiers encore ouverts : le dossier temporaire sera vidé par le système */ }
}
process.exit(code);
