// Essai complet du covoiturage « Venir ensemble », de bout en bout : le vrai script PHP
// (public/api/covoiturage.php), une vraie base MySQL et un vrai serveur de courriel d'essai
// (Mailpit). Tout se passe dans un dossier temporaire, sur des ports à part : rien ne touche
// au serveur de production, ni aux bases ou aux réglages déjà présents sur l'ordinateur.
//
// Usage :
//   node scripts/test-covoiturage.mjs            tous les essais, puis tout est arrêté et effacé
//   node scripts/test-covoiturage.mjs --garder   garde le dossier d'essai à la fin (journaux, base)
//   node scripts/test-covoiturage.mjs --servir   prépare tout sans lancer les essais, et sert aussi
//                                                dist/ (faire npm run build avant) pour essayer dans
//                                                un navigateur. Ctrl+C pour arrêter.
//
// Il faut PHP 8.1 ou plus (pdo_mysql, mbstring), MySQL 8 (mysqld), Mailpit, et le site principal
// à côté (../evh_site) pour sa bibliothèque PHP (public/api/_lib).
// Variables : PHP_BIN, MYSQL_DIR (dossier qui contient bin/mysqld), MAILPIT_BIN, EVH_SITE,
// NDG_TEST_PORT (premier port utilisé, 8470 par défaut). Sous Windows avec Laragon, PHP, MySQL et
// Mailpit sont trouvés tout seuls.

import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { covoiturage } from '../src/data/covoiturage.js';

const args = new Set(process.argv.slice(2));
const GARDER = args.has('--garder');
const SERVIR = args.has('--servir');
const DEPOT = resolve(import.meta.dirname, '..');
const EVH_SITE = process.env.EVH_SITE ? resolve(process.env.EVH_SITE) : siteVoisin();

/** Le site principal, rangé à côté de ce dépôt (ou d'un dossier parent, pour une copie de travail git). */
function siteVoisin() {
  for (let d = DEPOT; dirname(d) !== d; d = dirname(d)) {
    const candidat = join(dirname(d), 'evh_site');
    if (existsSync(join(candidat, 'public/api/_lib/bootstrap.php'))) return candidat;
  }
  return resolve(DEPOT, '../evh_site');
}
const BASE = Number(process.env.NDG_TEST_PORT || 8470);

// ------------------------------------------------------------------ outils

function laragon(sousDossier, exe) {
  const dossier = join('C:/laragon/bin', sousDossier);
  if (process.platform !== 'win32' || !existsSync(dossier)) return null;
  const versions = readdirSync(dossier).sort().reverse();
  for (const v of versions) {
    const chemin = exe ? join(dossier, v, exe) : join(dossier, v);
    if (existsSync(chemin)) return chemin;
  }
  return null;
}
const exe = process.platform === 'win32' ? '.exe' : '';
const PHP = process.env.PHP_BIN || laragon('php', 'php.exe') || 'php';
const MYSQL_DIR = process.env.MYSQL_DIR || laragon('mysql', null);
const MYSQLD = MYSQL_DIR ? join(MYSQL_DIR, 'bin', `mysqld${exe}`) : 'mysqld';
const MAILPIT = process.env.MAILPIT_BIN || laragon('mailpit', 'mailpit.exe') || 'mailpit';

const PORTS_PHP = [0, 1, 2, 3, 4, 5].map((i) => BASE + i);
const PORT_MYSQL = BASE + 10;
const PORT_SMTP = BASE + 11;
const PORT_MAILPIT = BASE + 12;
const PORT_FERME = BASE + 13; // aucun serveur : pour simuler un SMTP en panne
const API = (port = PORTS_PHP[0]) => `http://127.0.0.1:${port}/api/covoiturage.php`;
const MAILPIT_API = `http://127.0.0.1:${PORT_MAILPIT}/api/v1`;

const RACINE = mkdtempSync(join(tmpdir(), 'ndg-covoit-'));
const PUBLIC_HTML = join(RACINE, 'public_html');
const SITE = join(PUBLIC_HTML, 'nuitdegloire');
const PRIVE = join(RACINE, 'evh_private');
const ENV_FICHIER = join(PRIVE, '.env');
const OUTIL = join(RACINE, 'outil.php');
const enfants = [];

// Variables qui ne doivent pas venir de l'environnement de l'ordinateur : la configuration
// de PHP donne priorité aux vraies variables d'environnement sur le fichier .env.
const envPropre = () => {
  const env = { ...process.env };
  for (const cle of Object.keys(env)) {
    if (/^(DB_|MAIL_|SMTP_|NDG_|APP_ENV|ALLOWED_ORIGINS|EVH_)/i.test(cle)) delete env[cle];
  }
  env.EVH_PRIVATE_DIR = PRIVE;
  return env;
};

function portLibre(port) {
  return new Promise((ok) => {
    const s = createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true)));
    s.listen(port, '127.0.0.1');
  });
}

function lancer(cmd, argv, nom) {
  const p = spawn(cmd, argv, { env: envPropre(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let sortie = '';
  p.stdout.on('data', (d) => { sortie = (sortie + d).slice(-4000); });
  p.stderr.on('data', (d) => { sortie = (sortie + d).slice(-4000); });
  p.on('error', (e) => { sortie += `\n${e.message}`; });
  enfants.push({ p, nom, sortie: () => sortie });
  return p;
}

function php(...argv) {
  const r = spawnSync(PHP, [OUTIL, ...argv], { env: envPropre(), encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`outil.php ${argv[0]} : ${r.stderr || r.stdout}`);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

function cli(...argv) {
  const script = join(SITE, 'api/_covoiturage/cli/purger.php');
  return spawnSync(PHP, [script, ...argv], { env: envPropre(), encoding: 'utf8', windowsHide: true });
}

async function attendre(condition, delai, quoi) {
  const fin = Date.now() + delai;
  for (;;) {
    try { if (await condition()) return; } catch { /* pas encore prêt */ }
    if (Date.now() > fin) throw new Error(`${quoi} ne répond pas`);
    await pause(200);
  }
}

function arreter() {
  for (const { p } of enfants) {
    if (p.exitCode === null) { try { p.kill(); } catch { /* déjà arrêté */ } }
  }
}

// ------------------------------------------------------------------ configuration d'essai

const FUTUR = '2099-12-31T21:00:00-05:00';
const FUTUR_FIN = '2100-01-01T04:00:00-05:00';
const FUTUR_PURGE = '2100-01-15T00:00:00-05:00';
const PASSE = '2001-01-01T00:00:00-05:00';
const DATES_OUVERT = { NDG_COVOIT_FERMETURE: FUTUR, NDG_COVOIT_FIN: FUTUR_FIN, NDG_COVOIT_PURGE: FUTUR_PURGE };

function ecrireEnv(plus = {}) {
  const valeurs = {
    APP_ENV: 'test',
    DB_DSN: `"mysql:host=127.0.0.1;port=${PORT_MYSQL};dbname=ndg_test;charset=utf8mb4"`,
    DB_USER: 'root',
    DB_PASSWORD: '',
    MAIL_DRIVER: 'smtp',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(PORT_SMTP),
    SMTP_SECURE: 'none',
    SMTP_USER: '',
    SMTP_PASSWORD: '',
    MAIL_FROM: 'covoiturage@exemple.test',
    NDG_EMAIL_TO: 'equipe@exemple.test',
    NDG_SITE_URL: `http://127.0.0.1:${PORTS_PHP[0]}`,
    NDG_COVOIT_LIMITE_PROPOSER: '1000',
    NDG_COVOIT_LIMITE_REJOINDRE: '1000',
    NDG_COVOIT_LIMITE_GERER: '1000',
    ...DATES_OUVERT,
    ...plus,
  };
  const lignes = Object.entries(valeurs).filter(([, v]) => v !== null).map(([k, v]) => `${k}=${v}`);
  writeFileSync(ENV_FICHIER, `${lignes.join('\n')}\n`);
}

function viderLimites() {
  rmSync(join(PRIVE, 'cache', 'ratelimit'), { recursive: true, force: true });
}

// ------------------------------------------------------------------ préparation

async function preparer() {
  for (const [chemin, quoi] of [[join(EVH_SITE, 'public/api/_lib/bootstrap.php'), 'la bibliothèque du site principal (EVH_SITE)']]) {
    if (!existsSync(chemin)) throw new Error(`Introuvable : ${quoi}, cherchée dans ${chemin}`);
  }
  for (const port of [...PORTS_PHP, PORT_MYSQL, PORT_SMTP, PORT_MAILPIT, PORT_FERME]) {
    if (!(await portLibre(port))) throw new Error(`Le port ${port} est déjà pris. Choisis un autre premier port avec NDG_TEST_PORT.`);
  }

  // La même organisation que sur le serveur : public_html/api/_lib, public_html/nuitdegloire, evh_private.
  mkdirSync(join(PUBLIC_HTML, 'api'), { recursive: true });
  cpSync(join(EVH_SITE, 'public/api/_lib'), join(PUBLIC_HTML, 'api/_lib'), { recursive: true });
  if (SERVIR) {
    if (!existsSync(join(DEPOT, 'dist/index.html'))) throw new Error('Lance npm run build avant --servir.');
    cpSync(join(DEPOT, 'dist'), SITE, { recursive: true });
  }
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
if (is_file($racine . rtrim($chemin, '/') . '.html')) { $_SERVER['SCRIPT_NAME'] = rtrim($chemin, '/') . '.html'; header('Content-Type: text/html; charset=utf-8'); readfile($racine . rtrim($chemin, '/') . '.html'); return true; }
http_response_code(404); if (is_file($racine . '/404.html')) { readfile($racine . '/404.html'); } return true;
`);

  // Petit outil PHP pour la base : créer, appliquer le schéma, lire des valeurs de contrôle.
  writeFileSync(OUTIL, `<?php
declare(strict_types=1);
$config = require ${JSON.stringify(join(SITE, 'api/_covoiturage/amorce.php'))};
$commande = $argv[1] ?? '';
if ($commande === 'base') {
  $pdo = new PDO('mysql:host=127.0.0.1;port=${PORT_MYSQL};charset=utf8mb4', 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
  $pdo->exec('CREATE DATABASE IF NOT EXISTS ndg_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  echo json_encode(true); exit;
}
if ($commande === 'arret') {
  $pdo = new PDO('mysql:host=127.0.0.1;port=${PORT_MYSQL}', 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
  $pdo->exec('SHUTDOWN'); echo json_encode(true); exit;
}
if ($commande === 'listes') {
  echo json_encode(['departs' => Ndg\\Covoiturage\\Validateur::departs(), 'retours' => array_keys(Ndg\\Covoiturage\\Validateur::RETOURS)]); exit;
}
$pdo = Evh\\Database::connect($config);
if ($commande === 'schema') { $pdo->exec((string) file_get_contents($argv[2])); echo json_encode(true); exit; }
if ($commande === 'sql') { $s = $pdo->prepare($argv[2]); $s->execute(array_slice($argv, 3)); echo json_encode($s->fetchAll(PDO::FETCH_ASSOC)); exit; }
fwrite(STDERR, 'commande inconnue'); exit(1);
`);

  // MySQL : une base neuve, dans le dossier d'essai, sans lire aucun fichier de réglages.
  const donnees = join(RACINE, 'mysql-data');
  const init = spawnSync(MYSQLD, ['--no-defaults', '--initialize-insecure', `--datadir=${donnees}`, ...(MYSQL_DIR ? [`--basedir=${MYSQL_DIR}`] : [])], { encoding: 'utf8', windowsHide: true });
  if (init.status !== 0) throw new Error(`mysqld --initialize-insecure a échoué : ${init.stderr || init.error?.message}`);
  lancer(MYSQLD, [
    '--no-defaults', `--datadir=${donnees}`, ...(MYSQL_DIR ? [`--basedir=${MYSQL_DIR}`] : []),
    `--port=${PORT_MYSQL}`, '--bind-address=127.0.0.1', '--mysqlx=OFF', '--skip-log-bin',
    `--log-error=${join(RACINE, 'mysql.err')}`, '--innodb-buffer-pool-size=32M',
  ], 'mysqld');
  await attendre(() => { php('base'); return true; }, 60000, 'MySQL');
  php('schema', join(DEPOT, 'server/covoiturage-schema.sql'));

  lancer(MAILPIT, ['--smtp', `127.0.0.1:${PORT_SMTP}`, '--listen', `127.0.0.1:${PORT_MAILPIT}`, '--database', join(RACINE, 'mailpit.db')], 'mailpit');
  await attendre(async () => (await fetch(`${MAILPIT_API}/messages`)).ok, 20000, 'Mailpit');

  for (const port of PORTS_PHP) lancer(PHP, ['-S', `127.0.0.1:${port}`, '-t', SITE, join(RACINE, 'routeur.php')], `php ${port}`);
  await attendre(async () => (await Promise.all(PORTS_PHP.map((p) => fetch(API(p))))).every((r) => r.status === 200), 20000, 'PHP');
}

// ------------------------------------------------------------------ requêtes

async function api(champs = null, { port = PORTS_PHP[0], origine, methode, multipart = false } = {}) {
  const init = { method: methode ?? (champs ? 'POST' : 'GET'), headers: {} };
  if (champs) {
    if (multipart) {
      const f = new FormData();
      for (const [k, v] of Object.entries(champs)) f.append(k, v);
      init.body = f;
    } else {
      init.body = new URLSearchParams(Array.isArray(champs) ? champs : Object.entries(champs));
    }
    init.headers.Origin = origine ?? `http://127.0.0.1:${port}`;
  }
  const r = await fetch(API(port), init);
  const texte = await r.text();
  let json;
  try { json = JSON.parse(texte); } catch { throw new Error(`réponse non JSON (${r.status}) : ${texte.slice(0, 300)}`); }
  return { status: r.status, json, texte, entetes: r.headers };
}

let numero = 0;
const unique = () => `${Date.now().toString(36)}${(numero++).toString(36)}`;

const proposition = (plus = {}) => ({
  action: 'proposer',
  envoi_id: randomUUID(),
  ouvert: '6000',
  site_web: '',
  prenom: 'Paul',
  courriel: `paul.${unique()}@exemple.test`,
  telephone: '418 555 0101',
  secteur: 'Jonquière',
  rendez_vous: 'Devant le "coin" Racine & Talbot',
  depart: '20:15',
  places: '3',
  retour: 'oui',
  retour_vers: '01:00',
  note: "On part de l'église d'Arvida, il fait chaud dans l'auto.",
  ...plus,
});

const reservation = (trajet, plus = {}) => ({
  action: 'rejoindre',
  envoi_id: randomUUID(),
  ouvert: '4000',
  site_web: '',
  trajet: String(trajet),
  prenom: 'Marie',
  courriel: `marie.${unique()}@exemple.test`,
  telephone: '581 555 0199',
  places: '1',
  ...plus,
});

async function proposer(plus = {}) {
  const champs = proposition(plus);
  const r = await api(champs);
  if (r.status !== 200 || !r.json.lien) throw new Error(`proposer : ${r.status} ${r.texte.slice(0, 300)}`);
  return { ...r.json, jeton: r.json.lien.split('#trajet=')[1], champs };
}

async function rejoindre(trajet, plus = {}) {
  const champs = reservation(trajet, plus);
  const r = await api(champs);
  if (r.status !== 200 || !r.json.lien) throw new Error(`rejoindre : ${r.status} ${r.texte.slice(0, 300)}`);
  return { ...r.json, jeton: r.json.lien.split('#place=')[1], champs };
}

const listeTrajets = async () => (await api()).json.trajets;
const trouver = async (id) => (await listeTrajets()).find((t) => t.id === id);

// ------------------------------------------------------------------ courriels (Mailpit)

async function viderCourriels() {
  await fetch(`${MAILPIT_API}/messages`, { method: 'DELETE' });
}
async function courriels(attendus = 0, delai = 4000) {
  const fin = Date.now() + delai;
  for (;;) {
    const d = await (await fetch(`${MAILPIT_API}/messages?limit=500`)).json();
    if (d.messages.length >= attendus || Date.now() > fin) return d.messages;
    await pause(100);
  }
}
const lire = async (id) => (await fetch(`${MAILPIT_API}/message/${id}`)).json();
const a = (m, adresse) => m.To.some((t) => t.Address.toLowerCase() === adresse.toLowerCase());

// ------------------------------------------------------------------ petit lanceur d'essais

let reussis = 0;
const echecs = [];
let section = '';
function partie(nom) { section = nom; console.log(`\n${nom}`); }
async function essai(nom, fn) {
  try {
    await fn();
    reussis++;
    console.log(`  ok      ${nom}`);
  } catch (e) {
    echecs.push(`${section} / ${nom} : ${e.message}`);
    console.log(`  ÉCHEC   ${nom}\n          ${String(e.message).split('\n').join('\n          ')}`);
  }
}
function egal(obtenu, attendu, quoi = '') {
  const o = JSON.stringify(obtenu);
  const at = JSON.stringify(attendu);
  if (o !== at) throw new Error(`${quoi ? `${quoi} : ` : ''}attendu ${at}, obtenu ${o}`);
}
function vrai(condition, quoi) {
  if (!condition) throw new Error(quoi);
}
function statut(r, attendu, code) {
  if (r.status !== attendu || (code && r.json.code !== code)) {
    throw new Error(`attendu ${attendu}${code ? ` (${code})` : ''}, obtenu ${r.status} : ${r.texte.slice(0, 400)}`);
  }
}

// ------------------------------------------------------------------ les essais

async function essais() {
  partie('Base de données');
  await essai('le schéma s\'applique deux fois de suite sans erreur', async () => {
    php('schema', join(DEPOT, 'server/covoiturage-schema.sql'));
    php('schema', join(DEPOT, 'server/covoiturage-schema.sql'));
    const tables = php('sql', "SELECT TABLE_NAME AS t, ENGINE AS e, TABLE_COLLATION AS c FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'ndg_test' ORDER BY TABLE_NAME");
    egal(tables, [
      { t: 'ndg_covoit_places', e: 'InnoDB', c: 'utf8mb4_unicode_ci' },
      { t: 'ndg_covoit_trajets', e: 'InnoDB', c: 'utf8mb4_unicode_ci' },
    ]);
  });
  await essai('les heures et les retours du navigateur sont ceux du serveur', async () => {
    const l = php('listes');
    egal(l.departs, covoiturage.departs, 'heures de départ');
    egal(l.retours, covoiturage.retours.map((r) => r.valeur), 'retours');
  });
  await essai('le dossier interne a son .htaccess qui refuse tout', async () => {
    const h = readFileSync(join(DEPOT, 'public/api/_covoiturage/.htaccess'), 'utf8');
    vrai(/Require all denied/.test(h) && /Deny from all/.test(h), '.htaccess incomplet');
  });

  partie('Liste publique et refus de base');
  await essai('liste vide au départ, jamais en cache', async () => {
    const r = await api();
    statut(r, 200);
    egal(r.json, { ok: true, etat: 'ouvert', trajets: [] });
    vrai(/no-store/.test(r.entetes.get('cache-control') ?? ''), 'Cache-Control no-store attendu');
    vrai(/application\/json/.test(r.entetes.get('content-type') ?? ''), 'JSON attendu');
  });
  await essai('méthode PUT refusée (405)', async () => statut(await api(null, { methode: 'PUT' }), 405, 'methode'));
  await essai('action inconnue refusée (400)', async () => statut(await api({ action: 'pirater' }), 400, 'action'));
  await essai('envoi depuis un autre site refusé (403), rien n\'est créé', async () => {
    statut(await api(proposition(), { origine: 'https://pirate.exemple' }), 403, 'origine');
    egal((await listeTrajets()).length, 0);
  });
  await essai('demande trop grosse refusée (413)', async () => {
    statut(await api(proposition({ note: 'x'.repeat(20000) })), 413, 'trop_gros');
  });

  partie('Proposer un trajet : validation');
  await essai('formulaire vide : une erreur par champ obligatoire', async () => {
    const r = await api({ action: 'proposer', envoi_id: randomUUID(), ouvert: '6000', site_web: '' });
    statut(r, 422, 'invalide');
    egal(Object.keys(r.json.errors).sort(), ['courriel', 'depart', 'places', 'prenom', 'retour', 'secteur']);
  });
  const mauvais = [
    ['prenom', { prenom: 'Paul2' }],
    ['prenom', { prenom: 'P'.repeat(41) }],
    ['prenom', [['prenom[]', 'Paul']]],
    ['courriel', { courriel: 'paul@' }],
    ['courriel', { courriel: 'paul@exemple' }],
    ['telephone', { telephone: '123' }],
    ['secteur', { secteur: 'J' }],
    ['secteur', { secteur: 'Jonquière <b>' }],
    ['secteur', { secteur: 'Jonquière 418-555-0101' }],
    ['secteur', { secteur: 'S'.repeat(61) }],
    ['rendez_vous', { rendez_vous: 'R'.repeat(121) }],
    ['depart', { depart: '23:00' }],
    ['depart', { depart: '20:10' }],
    ['depart', { depart: '15:45' }],
    ['places', { places: '0' }],
    ['places', { places: '9' }],
    ['places', { places: 'trois' }],
    ['retour', { retour: 'peut-etre' }],
    ['retour_vers', { retour: 'oui', retour_vers: '' }],
    ['retour_vers', { retour: 'oui', retour_vers: '05:00' }],
    ['note', { note: 'N'.repeat(201) }],
    ['note', { note: 'Appelle-moi au 418 555-0101' }],
    ['note', { note: 'Écris à paul@exemple.test' }],
    ['note', { note: 'Infos sur www.exemple.com' }],
    ['note', { note: '<script>alert(1)</script>' }],
  ];
  for (const [champ, valeurs] of mauvais) {
    const description = Array.isArray(valeurs) ? `${valeurs[0][0]} envoyé comme tableau` : `${champ} = ${JSON.stringify(Object.values(valeurs).join(' / ')).slice(0, 40)}`;
    await essai(`refus de ${description}`, async () => {
      const champs = Array.isArray(valeurs)
        ? [...Object.entries(proposition()).filter(([k]) => k !== 'prenom'), ...valeurs]
        : proposition(valeurs);
      const r = await api(champs);
      statut(r, 422, 'invalide');
      vrai(r.json.errors?.[champ], `erreur attendue sur ${champ}, reçu ${JSON.stringify(r.json.errors)}`);
      egal(Object.keys(r.json.errors), [champ], 'une seule erreur');
    });
  }
  await essai('les heures limites 16 h et 22 h 30 sont acceptées, sans retour aussi', async () => {
    const r1 = await api(proposition({ depart: covoiturage.departs[0], retour: 'non', retour_vers: '', courriel: `limite.${unique()}@exemple.test` }));
    const r2 = await api(proposition({ depart: covoiturage.departs.at(-1), places: '8', courriel: `limite.${unique()}@exemple.test` }));
    statut(r1, 200);
    statut(r2, 200);
    egal([r1.json.trajet.retour, r1.json.trajet.retour_vers, r2.json.trajet.places], [false, null, 8]);
    for (const r of [r1, r2]) await api({ action: 'annuler', jeton: r.json.lien.split('#trajet=')[1] });
    await viderCourriels();
  });
  await essai('identifiant d\'envoi manquant : formulaire expiré', async () => {
    statut(await api(proposition({ envoi_id: '' })), 422, 'expire');
  });
  await essai('envoyé trop vite (moins de 3 secondes) : refus poli', async () => {
    statut(await api(proposition({ ouvert: '800' })), 422, 'trop_vite');
    statut(await api(proposition({ ouvert: '' })), 422, 'trop_vite');
    egal((await listeTrajets()).length, 0);
  });

  partie('Champ piège (robots)');
  await essai('rempli : réponse normale, rien enregistré, aucun courriel', async () => {
    await viderCourriels();
    const r = await api(proposition({ site_web: 'https://spam.exemple' }));
    egal([r.status, r.json], [200, { ok: true }]);
    const j = await api(reservation(1, { site_web: 'x' }));
    egal([j.status, j.json], [200, { ok: true }]);
    egal((await listeTrajets()).length, 0);
    egal((await courriels(0, 600)).length, 0, 'courriels');
  });

  partie('Proposer un trajet');
  await viderCourriels();
  const paul = await proposer({ prenom: 'Paul', courriel: 'paul@exemple.test' });
  await essai('réponse : trajet, lien privé, courriel masqué', async () => {
    vrai(new RegExp(`^http://127\\.0\\.0\\.1:${PORTS_PHP[0]}/mon-covoiturage#trajet=[A-Za-z0-9_-]{43}$`).test(paul.lien), `lien : ${paul.lien}`);
    egal([paul.courriel_envoye, paul.courriel_masque, paul.trajet.libres, paul.trajet.places, paul.trajet.prises], [true, 'pa***@exemple.test', 3, 3, 0]);
  });
  await essai('le lien privé n\'est pas gardé en base, seulement son empreinte', async () => {
    const empreinte = createHash('sha256').update(paul.jeton).digest('hex');
    egal(php('sql', 'SELECT COUNT(*) AS n FROM ndg_covoit_trajets WHERE jeton_hash = ?', empreinte), [{ n: 1 }]);
    const lignes = JSON.stringify(php('sql', 'SELECT * FROM ndg_covoit_trajets'));
    vrai(!lignes.includes(paul.jeton), 'le lien en clair ne doit jamais être en base');
  });
  await essai('courriel au conducteur : résumé, lien privé, valeurs échappées', async () => {
    const liste = await courriels(2);
    egal(liste.length, 2, 'deux courriels (conducteur et équipe)');
    const m = liste.find((x) => a(x, 'paul@exemple.test'));
    vrai(m, 'courriel au conducteur absent');
    egal(m.Subject, 'Ton trajet pour la Nuit de Gloire est en ligne');
    const d = await lire(m.ID);
    vrai(d.HTML.includes(paul.lien.replace(/&/g, '&amp;')) && d.Text.includes(paul.lien), 'lien privé absent');
    vrai(d.HTML.includes('Devant le &quot;coin&quot; Racine &amp; Talbot'), 'valeurs non échappées dans le HTML');
    vrai(!d.HTML.includes('"coin" Racine & Talbot'), 'valeur brute dans le HTML');
    vrai(d.Text.includes('20 h 15') && d.Text.includes('Oui, vers 1 h'), 'heure ou retour absents');
  });
  await essai('copie à l\'équipe : coordonnées, lien privé, réponse au conducteur', async () => {
    const m = (await courriels(2)).find((x) => a(x, 'equipe@exemple.test'));
    vrai(m, 'copie à l\'équipe absente');
    egal(m.Subject, 'Covoiturage : nouveau trajet de Paul (Jonquière)');
    const d = await lire(m.ID);
    vrai(d.Text.includes(paul.lien) && d.Text.includes('+1 (418) 555-0101') && d.Text.includes('paul@exemple.test'), 'contenu incomplet');
    egal(d.ReplyTo?.[0]?.Address, 'paul@exemple.test', 'Répondre à');
  });
  await essai('double envoi (même identifiant) : un seul trajet, aucun nouveau courriel', async () => {
    await viderCourriels();
    const r = await api(paul.champs);
    statut(r, 200);
    egal([r.json.deja, r.json.lien, r.json.trajet.id], [true, undefined, paul.trajet.id]);
    egal((await listeTrajets()).length, 1);
    egal((await courriels(0, 600)).length, 0);
  });
  await essai('envoi en multipart (comme le navigateur) et apostrophe typographique', async () => {
    const r = await api(proposition({ prenom: 'D\u2019Arcy', courriel: `darcy.${unique()}@exemple.test`, secteur: 'Saint-Honoré' }), { multipart: true });
    statut(r, 200);
    egal([r.json.trajet.prenom, r.json.trajet.secteur], ["D'Arcy", 'Saint-Honoré']);
    await api({ action: 'annuler', jeton: r.json.lien.split('#trajet=')[1] });
    await viderCourriels();
  });

  partie('Liste publique : aucune coordonnée');
  await essai('seulement prénom, secteur, heure, places, retour, mot', async () => {
    const r = await api();
    egal(r.json.trajets.length, 1);
    egal(Object.keys(r.json.trajets[0]).sort(), ['complet', 'depart', 'id', 'libres', 'note', 'places', 'prenom', 'retour', 'retour_vers', 'secteur']);
    for (const interdit of ['paul@exemple.test', '555', 'Racine & Talbot', 'courriel', 'telephone', 'rendez', 'jeton', paul.jeton]) {
      vrai(!r.texte.includes(interdit), `la liste publique contient « ${interdit} »`);
    }
    egal(r.json.trajets[0], {
      id: paul.trajet.id, prenom: 'Paul', secteur: 'Jonquière', depart: '20:15', places: 3, libres: 3, complet: false,
      retour: true, retour_vers: '01:00', note: "On part de l'église d'Arvida, il fait chaud dans l'auto.",
    });
  });

  partie('Réserver une place');
  await essai('formulaire vide : erreurs par champ', async () => {
    const r = await api({ action: 'rejoindre', envoi_id: randomUUID(), ouvert: '4000', site_web: '' });
    statut(r, 422, 'invalide');
    egal(Object.keys(r.json.errors).sort(), ['courriel', 'places', 'prenom', 'trajet']);
  });
  await essai('trajet inconnu : 404', async () => statut(await api(reservation(999999)), 404, 'introuvable'));
  await essai('le conducteur ne peut pas réserver dans son propre trajet', async () => {
    const r = await api(reservation(paul.trajet.id, { courriel: 'PAUL@exemple.test' }));
    statut(r, 422, 'invalide');
    vrai(r.json.errors.courriel, 'erreur sur le courriel attendue');
  });
  await essai('plus de places que libres : refus avec le nombre restant', async () => {
    const r = await api(reservation(paul.trajet.id, { places: '4' }));
    statut(r, 409, 'complet');
    egal([r.json.libres, !!r.json.errors.places], [3, true]);
  });
  await essai('envoyé trop vite : refus poli', async () => statut(await api(reservation(paul.trajet.id, { ouvert: '500' })), 422, 'trop_vite'));
  await viderCourriels();
  const marie = await rejoindre(paul.trajet.id, { prenom: 'Marie', courriel: 'marie@exemple.test', places: '2' });
  await essai('réservation : place, conducteur et ses coordonnées, lien privé', async () => {
    vrai(/#place=[A-Za-z0-9_-]{43}$/.test(marie.lien), `lien : ${marie.lien}`);
    egal(marie.conducteur, { prenom: 'Paul', courriel: 'paul@exemple.test', telephone: '+1 (418) 555-0101' });
    egal([marie.place.places, marie.trajet.libres, marie.trajet.rendez_vous, marie.courriel_envoye, marie.conducteur_prevenu],
      [2, 1, 'Devant le "coin" Racine & Talbot', true, true]);
  });
  await essai('courriel au passager : trajet, conducteur, lien pour libérer sa place', async () => {
    const m = (await courriels(2)).find((x) => a(x, 'marie@exemple.test'));
    vrai(m, 'courriel au passager absent');
    egal(m.Subject, 'Ta place avec Paul pour la Nuit de Gloire');
    const d = await lire(m.ID);
    vrai(d.Text.includes(marie.lien) && d.Text.includes('paul@exemple.test') && d.Text.includes('+1 (418) 555-0101'), 'contenu incomplet');
    vrai(d.Text.includes('2 places sont réservées'), 'nombre de places absent');
    egal(d.ReplyTo?.[0]?.Address, 'paul@exemple.test', 'Répondre à');
  });
  await essai('courriel au conducteur : prénom, coordonnées et places du passager', async () => {
    const m = (await courriels(2)).find((x) => a(x, 'paul@exemple.test'));
    vrai(m, 'courriel au conducteur absent');
    egal(m.Subject, 'Marie a réservé 2 places dans ton trajet');
    const d = await lire(m.ID);
    vrai(d.Text.includes('marie@exemple.test') && d.Text.includes('+1 (581) 555-0199') && d.Text.includes('Il te reste 1 place sur 3'), 'contenu incomplet');
    egal(d.ReplyTo?.[0]?.Address, 'marie@exemple.test', 'Répondre à');
  });
  await essai('la liste montre les places restantes', async () => egal((await trouver(paul.trajet.id)).libres, 1));
  await essai('même courriel une deuxième fois (majuscules comprises) : refus', async () => {
    statut(await api(reservation(paul.trajet.id, { courriel: 'MARIE@exemple.test' })), 409, 'deja_passager');
  });
  await essai('double envoi (même identifiant) : une seule réservation, aucun courriel', async () => {
    await viderCourriels();
    const r = await api(marie.champs);
    statut(r, 200);
    egal([r.json.deja, r.json.lien, r.json.conducteur.prenom], [true, undefined, 'Paul']);
    egal((await trouver(paul.trajet.id)).libres, 1);
    egal((await courriels(0, 600)).length, 0);
  });

  partie('Accès simultanés : jamais de surréservation');
  ecrireEnv({ NDG_COVOIT_PAUSE_ESSAI_MS: '150' });
  await essai('24 demandes en même temps pour les 3 dernières places : exactement 3 réservées', async () => {
    const t = await proposer({ places: '3' });
    const reponses = await Promise.all(Array.from({ length: 24 }, (_, i) =>
      api(reservation(t.trajet.id, { courriel: `course.${i}.${unique()}@exemple.test` }), { port: PORTS_PHP[i % PORTS_PHP.length] })));
    const codes = reponses.map((r) => (r.status === 200 ? 'ok' : r.json.code));
    egal(codes.filter((c) => c === 'ok').length, 3, `réservations réussies (${codes.join(', ')})`);
    egal(codes.filter((c) => c === 'complet').length, 21, 'refus « complet »');
    const vue = await api({ action: 'trajet', jeton: t.jeton });
    egal([vue.json.trajet.prises, vue.json.passagers.length, (await trouver(t.trajet.id)).complet], [3, 3, true]);
  });
  await essai('12 demandes de 2 places pour 5 places : 2 réussies, 1 place reste', async () => {
    const t = await proposer({ places: '5' });
    const reponses = await Promise.all(Array.from({ length: 12 }, (_, i) =>
      api(reservation(t.trajet.id, { places: '2', courriel: `duo.${i}.${unique()}@exemple.test` }), { port: PORTS_PHP[i % PORTS_PHP.length] })));
    egal(reponses.filter((r) => r.status === 200).length, 2);
    vrai(reponses.every((r) => r.status === 200 || r.json.code === 'complet'), 'seuls des refus « complet » sont attendus');
    egal((await trouver(t.trajet.id)).libres, 1);
    await rejoindre(t.trajet.id, { places: '1' });
    egal((await trouver(t.trajet.id)).complet, true);
  });
  await essai('demandes mélangées (3 places et 1 place) : jamais plus que l\'offre', async () => {
    const t = await proposer({ places: '4' });
    const reponses = await Promise.all(Array.from({ length: 12 }, (_, i) =>
      api(reservation(t.trajet.id, { places: i % 2 ? '1' : '3', courriel: `mix.${i}.${unique()}@exemple.test` }), { port: PORTS_PHP[i % PORTS_PHP.length] })));
    vrai(reponses.every((r) => r.status === 200 || r.json.code === 'complet'), `réponses : ${reponses.map((r) => r.status).join(',')}`);
    const prises = reponses.filter((r) => r.status === 200).reduce((s, r) => s + r.json.place.places, 0);
    vrai(prises <= 4 && prises >= 3, `places prises : ${prises}`);
    egal((await api({ action: 'trajet', jeton: t.jeton })).json.trajet.prises, prises);
  });
  await essai('en base, places_prises est toujours la somme des réservations', async () => {
    const ecarts = php('sql', `SELECT t.id, t.places, t.places_prises, COALESCE(SUM(p.places), 0) AS somme
      FROM ndg_covoit_trajets t LEFT JOIN ndg_covoit_places p ON p.trajet_id = t.id AND p.statut = 'reservee'
      GROUP BY t.id, t.places, t.places_prises HAVING t.places_prises <> COALESCE(SUM(p.places), 0) OR t.places_prises > t.places`);
    egal(ecarts, []);
  });
  ecrireEnv();
  await viderCourriels();

  partie('Lien privé du conducteur');
  await essai('voir son trajet et ses passagers avec leurs coordonnées', async () => {
    const r = await api({ action: 'trajet', jeton: paul.jeton });
    statut(r, 200);
    egal([r.json.role, r.json.modifiable, r.json.annulable, r.json.trajet.prises, r.json.trajet.rendez_vous], ['conducteur', true, true, 2, 'Devant le "coin" Racine & Talbot']);
    egal(r.json.passagers, [{ prenom: 'Marie', courriel: 'marie@exemple.test', telephone: '+1 (581) 555-0199', places: 2, statut: 'reservee' }]);
  });
  await essai('lien faux, mal formé ou absent : 404 sans détail', async () => {
    statut(await api({ action: 'trajet', jeton: randomBytes(32).toString('base64url') }), 404, 'lien_invalide');
    statut(await api({ action: 'trajet', jeton: 'abc' }), 404, 'lien_invalide');
    statut(await api({ action: 'trajet' }), 404, 'lien_invalide');
    statut(await api({ action: 'trajet', jeton: marie.jeton }), 404, 'lien_invalide');
  });
  const modif = (plus) => ({ action: 'modifier', jeton: paul.jeton, depart: '20:15', places: '3', retour: 'oui', retour_vers: '01:00', rendez_vous: 'Devant le "coin" Racine & Talbot', note: 'Nouveau mot', ...plus });
  await essai('impossible de descendre sous les places déjà réservées', async () => {
    const r = await api(modif({ places: '1' }));
    statut(r, 422, 'invalide');
    vrai(/2 places réservées/.test(r.json.errors.places), r.json.errors.places);
  });
  await essai('changement du mot seulement : enregistré, aucun passager dérangé', async () => {
    const r = await api(modif({ note: 'On chante dans l\'auto' }));
    statut(r, 200);
    egal([r.json.trajet.note, r.json.prevenus, r.json.changements], ["On chante dans l'auto", 0, []]);
    egal((await courriels(0, 600)).length, 0);
  });
  await essai('changement de l\'heure et du rendez-vous : les passagers sont prévenus', async () => {
    const r = await api(modif({ depart: '19:45', rendez_vous: 'Stationnement du dépanneur', places: '4' }));
    statut(r, 200);
    egal([r.json.trajet.depart, r.json.trajet.places, r.json.trajet.libres, r.json.prevenus], ['19:45', 4, 2, 1]);
    egal(r.json.changements, ["l'heure de départ", 'le point de rendez-vous']);
    const m = (await courriels(1)).find((x) => a(x, 'marie@exemple.test'));
    vrai(m && m.Subject === 'Changement dans le trajet de Paul', 'courriel de changement absent');
    vrai((await lire(m.ID)).Text.includes('19 h 45'), 'nouvelle heure absente du courriel');
  });
  await essai('changement invalide : erreurs par champ', async () => {
    const r = await api(modif({ depart: '23:00', note: 'appelle 4185550101' }));
    statut(r, 422, 'invalide');
    egal(Object.keys(r.json.errors).sort(), ['depart', 'note']);
  });
  await essai('fermer les réservations : affiché « complet », réservation refusée', async () => {
    const r = await api({ action: 'fermer', jeton: paul.jeton });
    statut(r, 200);
    egal(r.json.trajet.statut, 'clos');
    statut(await api({ action: 'fermer', jeton: paul.jeton }), 200);
    egal((await trouver(paul.trajet.id)).complet, true);
    statut(await api(reservation(paul.trajet.id)), 409, 'clos');
  });
  await essai('rouvrir les réservations : de nouveau ouvert', async () => {
    const r = await api({ action: 'rouvrir', jeton: paul.jeton });
    egal([r.status, r.json.trajet.statut], [200, 'ouvert']);
    egal((await trouver(paul.trajet.id)).complet, false);
  });
  await viderCourriels();

  partie('Lien privé du passager');
  await essai('voir sa place, le trajet et le conducteur', async () => {
    const r = await api({ action: 'place', jeton: marie.jeton });
    statut(r, 200);
    egal([r.json.role, r.json.liberable, r.json.place.places, r.json.trajet.depart, r.json.conducteur.courriel], ['passager', true, 2, '19:45', 'paul@exemple.test']);
  });
  await essai('libérer sa place : places rendues, conducteur prévenu', async () => {
    const avant = (await trouver(paul.trajet.id)).libres;
    const r = await api({ action: 'liberer', jeton: marie.jeton });
    statut(r, 200);
    egal([r.json.place.statut, r.json.liberable, r.json.conducteur_prevenu], ['liberee', false, true]);
    egal((await trouver(paul.trajet.id)).libres, avant + 2);
    const m = (await courriels(1)).find((x) => a(x, 'paul@exemple.test'));
    vrai(m && m.Subject === 'Marie a libéré sa place', 'courriel au conducteur absent');
    vrai((await lire(m.ID)).Text.includes('Ses 2 places sont de nouveau libres'), 'contenu du courriel');
  });
  await essai('libérer une deuxième fois : même réponse, aucun courriel de plus', async () => {
    await viderCourriels();
    const r = await api({ action: 'liberer', jeton: marie.jeton });
    egal([r.status, r.json.deja], [200, true]);
    egal((await courriels(0, 600)).length, 0);
  });

  partie('Annuler un trajet');
  const zoe = await rejoindre(paul.trajet.id, { prenom: 'Zoé', courriel: 'zoe@exemple.test', places: '1' });
  const leo = await rejoindre(paul.trajet.id, { prenom: 'Léo', courriel: 'leo@exemple.test', places: '2' });
  await viderCourriels();
  await essai('annuler : chaque passager et le conducteur sont prévenus', async () => {
    const r = await api({ action: 'annuler', jeton: paul.jeton });
    statut(r, 200);
    egal([r.json.prevenus, r.json.echecs, r.json.trajet.statut, r.json.annulable, r.json.modifiable], [2, 0, 'annule', false, false]);
    const liste = await courriels(3);
    egal(liste.length, 3);
    for (const qui of ['zoe@exemple.test', 'leo@exemple.test']) {
      vrai(liste.some((m) => a(m, qui) && m.Subject === 'Le trajet de Paul est annulé'), `courriel à ${qui}`);
    }
    vrai(liste.some((m) => a(m, 'paul@exemple.test') && m.Subject === 'Ton trajet est annulé'), 'confirmation au conducteur');
  });
  await essai('le trajet annulé disparaît de la liste et ne prend plus personne', async () => {
    egal(await trouver(paul.trajet.id), undefined);
    statut(await api(reservation(paul.trajet.id)), 404, 'introuvable');
    statut(await api(modif({})), 409, 'annule');
    statut(await api({ action: 'rouvrir', jeton: paul.jeton }), 409, 'annule');
  });
  await essai('après l\'annulation : le conducteur voit qui a été prévenu', async () => {
    const r = await api({ action: 'trajet', jeton: paul.jeton });
    egal([r.json.trajet.statut, r.json.passagers.map((p) => p.prenom)], ['annule', ['Zoé', 'Léo']]);
    egal((await api({ action: 'annuler', jeton: paul.jeton })).json.deja, true);
  });
  await essai('le passager voit l\'annulation, sans bouton pour libérer', async () => {
    const r = await api({ action: 'place', jeton: zoe.jeton });
    egal([r.json.trajet.statut, r.json.place.statut, r.json.liberable], ['annule', 'annulee', false]);
    egal((await api({ action: 'liberer', jeton: leo.jeton })).json.deja, true);
  });

  partie('Limites par connexion');
  viderLimites();
  ecrireEnv({ NDG_COVOIT_LIMITE_PROPOSER: '2', NDG_COVOIT_LIMITE_REJOINDRE: '2', NDG_COVOIT_LIMITE_GERER: '3' });
  await essai('les erreurs de saisie ne comptent pas dans la limite', async () => {
    for (let i = 0; i < 4; i++) statut(await api(proposition({ courriel: 'faux' })), 422, 'invalide');
  });
  let limite;
  await essai('proposer : 2 par heure, la troisième demande est refusée (429)', async () => {
    limite = await proposer();
    await proposer();
    statut(await api(proposition()), 429, 'limite');
  });
  await essai('réserver : 2 par heure, la troisième demande est refusée (429)', async () => {
    await rejoindre(limite.trajet.id);
    await rejoindre(limite.trajet.id);
    statut(await api(reservation(limite.trajet.id)), 429, 'limite');
  });
  await essai('liens privés : 3 par heure, le quatrième appel est refusé (429)', async () => {
    for (let i = 0; i < 3; i++) statut(await api({ action: 'trajet', jeton: limite.jeton }), 200);
    statut(await api({ action: 'trajet', jeton: limite.jeton }), 429, 'limite');
  });
  viderLimites();
  ecrireEnv();

  partie('Trois trajets au plus par courriel');
  await essai('le quatrième trajet actif du même courriel est refusé, possible après une annulation', async () => {
    const courriel = `famille.${unique()}@exemple.test`;
    const premiers = [await proposer({ courriel }), await proposer({ courriel }), await proposer({ courriel: courriel.toUpperCase() })];
    const r = await api(proposition({ courriel }));
    statut(r, 422, 'invalide');
    vrai(r.json.errors.courriel, 'erreur sur le courriel attendue');
    await api({ action: 'annuler', jeton: premiers[0].jeton });
    await proposer({ courriel });
  });

  partie('Courriel en panne ou équipe absente');
  await essai('SMTP en panne : le trajet est enregistré et le lien est donné quand même', async () => {
    ecrireEnv({ SMTP_PORT: String(PORT_FERME) });
    const t = await proposer();
    egal([t.courriel_envoye, typeof t.lien], [false, 'string']);
    vrai(await trouver(t.trajet.id), 'trajet absent de la liste');
    const p = await rejoindre(t.trajet.id);
    egal([p.courriel_envoye, p.conducteur_prevenu, p.trajet.libres], [false, false, 2]);
    ecrireEnv();
  });
  await essai('NDG_EMAIL_TO vide : seul le conducteur reçoit un courriel', async () => {
    await viderCourriels();
    ecrireEnv({ NDG_EMAIL_TO: '' });
    const t = await proposer();
    const liste = await courriels(1);
    await pause(400);
    egal((await courriels(1)).length, 1);
    vrai(a(liste[0], t.champs.courriel), 'le courriel doit aller au conducteur');
    ecrireEnv();
  });
  await essai('le journal ne contient aucune adresse courriel', async () => {
    const dossier = join(PRIVE, 'logs');
    const texte = readdirSync(dossier).filter((f) => f.endsWith('.log')).map((f) => readFileSync(join(dossier, f), 'utf8')).join('\n');
    vrai(texte.includes('Covoiturage'), 'journal vide');
    vrai(!/[^\s"@]+@[^\s"@]+\.test/.test(texte), 'une adresse courriel est écrite dans le journal');
  });

  partie('Les moments de la soirée (le serveur décide, jamais le navigateur)');
  const encours = await proposer();
  const passager = await rejoindre(encours.trajet.id);
  const autre = await rejoindre(encours.trajet.id);
  await essai('pendant la soirée : liste fermée, plus de nouveaux trajets ni de réservations', async () => {
    ecrireEnv({ NDG_COVOIT_FERMETURE: PASSE, NDG_COVOIT_FIN: FUTUR_FIN });
    egal((await api()).json, { ok: true, etat: 'ferme', trajets: [] });
    const r = await api(proposition());
    statut(r, 409, 'ferme');
    vrai(/1er janvier à 0 h/.test(r.json.message), r.json.message);
    statut(await api(reservation(encours.trajet.id)), 409, 'ferme');
  });
  await essai('pendant la soirée : le conducteur voit ses passagers mais ne modifie plus', async () => {
    const r = await api({ action: 'trajet', jeton: encours.jeton });
    egal([r.status, r.json.etat, r.json.modifiable, r.json.annulable, r.json.passagers.length], [200, 'ferme', false, true, 2]);
    statut(await api({ action: 'modifier', jeton: encours.jeton, depart: '20:00', places: '3', retour: 'non' }), 409, 'ferme');
    statut(await api({ action: 'fermer', jeton: encours.jeton }), 409, 'ferme');
  });
  await essai('pendant la soirée : un passager peut encore libérer sa place, un trajet peut être annulé', async () => {
    egal((await api({ action: 'liberer', jeton: passager.jeton })).json.place.statut, 'liberee');
    egal((await api({ action: 'annuler', jeton: encours.jeton })).json.trajet.statut, 'annule');
  });
  await essai('après la soirée : tout est terminé, les liens privés ne servent plus', async () => {
    ecrireEnv({ NDG_COVOIT_FERMETURE: PASSE, NDG_COVOIT_FIN: PASSE });
    egal((await api()).json, { ok: true, etat: 'termine', trajets: [] });
    statut(await api(proposition()), 410, 'termine');
    statut(await api(reservation(encours.trajet.id)), 410, 'termine');
    statut(await api({ action: 'trajet', jeton: encours.jeton }), 410, 'termine');
    statut(await api({ action: 'place', jeton: autre.jeton }), 410, 'termine');
  });
  await essai('sans réglage, les vraies dates s\'appliquent (21 h le 31 décembre 2026)', async () => {
    ecrireEnv({ NDG_COVOIT_FERMETURE: null, NDG_COVOIT_FIN: null, NDG_COVOIT_PURGE: null });
    const maintenant = Date.now();
    const attendu = maintenant < Date.parse('2026-12-31T21:00:00-05:00') ? 'ouvert' : maintenant < Date.parse('2027-01-01T04:00:00-05:00') ? 'ferme' : 'termine';
    egal((await api()).json.etat, attendu);
  });
  ecrireEnv();

  partie('Effacement des données');
  await essai('en ligne de commande, rien n\'est effacé avant la date', async () => {
    const r = cli();
    egal(r.status, 0, r.stderr);
    vrai(/Rien n'est effacé avant le 15 janvier 2100/.test(r.stdout), r.stdout);
    vrai(/En base : [1-9]\d* trajet\(s\), [1-9]\d* place\(s\)/.test(cli('--compter').stdout), 'données attendues en base');
  });
  await essai('option inconnue : refus', async () => egal(cli('--tout').status, 2));
  await essai('date passée : l\'API efface tout d\'elle-même au premier appel', async () => {
    ecrireEnv({ NDG_COVOIT_PURGE: PASSE });
    statut(await api(), 200);
    egal(cli('--compter').stdout.trim(), 'En base : 0 trajet(s), 0 place(s) réservée(s).');
    statut(await api({ action: 'place', jeton: autre.jeton }), 404, 'lien_invalide');
    ecrireEnv();
  });
  await essai('--maintenant efface tout de suite', async () => {
    const t = await proposer();
    await rejoindre(t.trajet.id);
    const r = cli('--maintenant');
    egal(r.status, 0, r.stderr);
    egal(r.stdout.trim(), 'Effacé : 1 trajet(s), 1 place(s) réservée(s).');
    egal(cli('--compter').stdout.trim(), 'En base : 0 trajet(s), 0 place(s) réservée(s).');
    egal(await listeTrajets(), []);
  });
  await essai('la ligne de commande refuse de tourner par le web', async () => {
    const r = await fetch(`http://127.0.0.1:${PORTS_PHP[0]}/api/_covoiturage/cli/purger.php`);
    egal(r.status, 403);
  });
}

// ------------------------------------------------------------------ déroulement

let code = 0;
process.on('SIGINT', () => { arreter(); process.exit(130); });
process.on('SIGTERM', () => { arreter(); process.exit(143); });
// Quoi qu'il arrive (erreur imprévue, sortie coupée par | head), MySQL, Mailpit et PHP s'arrêtent avec l'essai.
process.on('exit', arreter);
process.stdout.on('error', () => {});
process.stderr.on('error', () => {});
try {
  console.log(`Dossier d'essai : ${RACINE}`);
  console.log(`PHP : ${PHP}\nMySQL : ${MYSQLD}\nMailpit : ${MAILPIT}`);
  await preparer();
  if (SERVIR) {
    console.log(`\nSite et API : http://127.0.0.1:${PORTS_PHP[0]}/covoiturage`);
    console.log(`Courriels reçus (Mailpit) : http://127.0.0.1:${PORT_MAILPIT}`);
    console.log(`Configuration : ${ENV_FICHIER}\nCtrl+C pour tout arrêter.`);
    await new Promise(() => {});
  }
  await essais();
  console.log(`\n${reussis} essai(s) réussi(s), ${echecs.length} en échec.`);
  if (echecs.length) {
    console.log(`\nÀ corriger :\n- ${echecs.join('\n- ')}`);
    code = 1;
  }
} catch (e) {
  console.error(`\nArrêt : ${e.message}`);
  for (const { nom, sortie } of enfants.slice(0, 3)) if (sortie().trim()) console.error(`--- ${nom}\n${sortie().trim().slice(-800)}`);
  code = 1;
} finally {
  try { php('arret'); } catch { /* MySQL déjà arrêté */ }
  await pause(1500);
  arreter();
  await pause(500);
  if (GARDER || code) {
    console.log(`\nDossier d'essai gardé : ${RACINE}`);
  } else {
    rmSync(RACINE, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
  }
}
process.exit(code);
