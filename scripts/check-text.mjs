// Contrôle du texte : aucun tiret long, emoji, flèche ou caractère « bizarre » sur le site.
// Usage : npm run check-text (lit src/ et, s'il existe, le site compilé dans dist/).
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const interdits = [
  { nom: 'tiret long ou moyen', re: /[‒-―⸺⸻]/u },
  { nom: 'emoji', re: /(?![©®])\p{Extended_Pictographic}/u },
  { nom: 'flèche', re: /[←-⇿⟰-⟿⤀-⥿⬀-⯿]/u },
  { nom: 'points de suspension en un seul caractère', re: /…/u },
  { nom: 'symbole décoratif', re: /[☀-➿✨❦]/u },
  { nom: 'apostrophe typographique (garder l\'apostrophe droite partout)', re: /’/u },
];
// © et ° restent permis ; les apostrophes typographiques sont signalées pour garder un texte uniforme.

const ignorer = new Set(['carte-data.json']);
async function fichiers(dossier, exts) {
  const out = [];
  for (const e of await readdir(dossier, { withFileTypes: true })) {
    const p = join(dossier, e.name);
    if (e.isDirectory()) out.push(...(await fichiers(p, exts)));
    else if (exts.includes(extname(e.name)) && !ignorer.has(e.name)) out.push(p);
  }
  return out;
}

const visible = (html) => html
  .replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>/g, '<x>') // les données structurées sont lues par Google : on les garde
  .replace(/<script\b(?![^>]*ld\+json)[\s\S]*?<\/script>/g, ' ')
  .replace(/<style\b[\s\S]*?<\/style>/g, ' ');

let fautes = 0;
async function verifier(liste, transformer = (t) => t) {
  for (const f of liste) {
    const lignes = transformer(await readFile(f, 'utf8')).split('\n');
    lignes.forEach((ligne, i) => {
      for (const r of interdits) {
        const m = ligne.match(r.re);
        if (m) {
          fautes++;
          const pos = Math.max(0, m.index - 40);
          console.log(`${f}:${i + 1}  ${r.nom}  ...${ligne.slice(pos, m.index + 40).trim()}...`);
        }
      }
    });
  }
}

await verifier(await fichiers('src', ['.astro', '.js', '.ts', '.css', '.json', '.md']));
await verifier(await fichiers('public', ['.json', '.php', '.webmanifest', '.txt']));
if (existsSync('dist')) await verifier(await fichiers('dist', ['.html', '.xml', '.ics']), visible);

if (fautes) {
  console.log(`\n${fautes} caractère(s) à corriger.`);
  process.exit(1);
}
console.log('Texte propre : aucun tiret long, emoji, flèche ni symbole décoratif.');
