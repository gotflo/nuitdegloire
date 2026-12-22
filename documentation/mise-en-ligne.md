# Mise en ligne

Le site est hébergé chez **Hostinger** (hébergement mutualisé), sur le compte de l'Église Vases d'Honneur Chicoutimi.

| | |
| --- | --- |
| Adresse | `https://nuitdegloire.vasesdhonneurchicoutimi.org` |
| Dossier sur le serveur | `public_html/nuitdegloire` (le sous-domaine pointe dessus) |
| Site principal, même compte | `public_html` (vasesdhonneurchicoutimi.org) |

Les accès au serveur (hPanel, SSH, FTP) ne sont pas dans ce dépôt. Ils sont gérés par l'équipe technique de l'église.

## Le serveur

Le site est statique, à quelques exceptions près : `api/temoignage.php`, qui envoie les témoignages par courriel, `api/covoiturage.php`, le covoiturage, et `api/visite.php` avec `api/visites.php`, la mesure des visites (voir plus bas). Ces scripts ont besoin de deux choses du site principal, déjà présentes sur le compte :

1. **La bibliothèque PHP** du site principal, dans `public_html/api/_lib/` : vérification de l'origine, limite d'envois, envoi de courriels.
2. **La configuration privée** `evh_private/.env`, à côté de `public_html` (jamais dans un dossier public). On y ajoute :

```ini
# Nuit de Gloire : destinataires des témoignages (séparés par des virgules)
NDG_EMAIL_TO=contact@evhca.com
# facultatif : copie cachée
NDG_EMAIL_BCC=
```

Le serveur d'envoi (SMTP) est déjà réglé dans ce fichier pour le site principal, et le site de la Nuit de Gloire l'utilise tel quel. Si `NDG_EMAIL_TO` est vide, le formulaire répond poliment que l'envoi n'est pas encore ouvert et donne l'adresse courriel de l'église.

Il faut PHP 8 ou plus récent. Le serveur actuel tourne en PHP 8.3.

### Le covoiturage

Il utilise aussi **la base MySQL du site principal** (`DB_DSN`, déjà réglée dans `evh_private/.env`). Une seule fois, avant d'annoncer la page : importer `server/covoiturage-schema.sql` dans phpMyAdmin. Aucune autre ligne de configuration n'est nécessaire. Les étapes, les réglages facultatifs et les vérifications sont dans [covoiturage.md](covoiturage.md#mise-en-ligne).

### La mesure des visites

Elle utilise la même base MySQL ; sa table `ndg_visites` se crée toute seule au premier envoi. Pour ouvrir la page privée des chiffres, ajouter à `evh_private/.env` l'empreinte de sa clé secrète, `NDG_VISITES_CLE_SHA256` (la clé elle-même n'est jamais écrite sur le serveur ni dans ce dépôt). Voir [visites.md](visites.md#configuration).

## Construire

Toujours construire à partir de ce qui est **enregistré dans git**, pour ne jamais mettre en ligne un travail en cours :

```bash
git status                       # rien d'oublié ?
git archive HEAD | tar -x -C ../ndg-build
cd ../ndg-build
cp ../nuitdegloire/.env .env     # identifiant PayPal public
npm ci
npm run build
npm run check-text               # doit afficher « Texte propre »
```

Le résultat est dans `dist/`.

## Envoyer

On envoie **le contenu** de `dist/` dans `public_html/nuitdegloire`, pas le dossier `dist` lui-même.

- **Par SSH**, en une commande depuis `dist/` :

  ```bash
  tar -czf - . | ssh <compte> 'tar -xzf - -C domains/vasesdhonneurchicoutimi.org/public_html/nuitdegloire'
  ```

- **Par le gestionnaire de fichiers** de hPanel : envoyer une archive du contenu de `dist/`, puis l'extraire dans `public_html/nuitdegloire`.

Les anciens fichiers de `_assets/` peuvent rester : leurs noms changent à chaque build, et ils ne gênent pas.

### Le fichier `.htaccess`

Il fait plusieurs choses :
- il sert les pages sans `.html` et redirige `/page.html` vers `/page` ;
- il ramène toute autre adresse vers `https://nuitdegloire.vasesdhonneurchicoutimi.org` ;
- il affiche la page 404 et bloque les fichiers cachés ;
- il compresse les fichiers et règle le cache (les pages sont toujours revalidées, les images et vidéos gardées 30 jours).

Une erreur dans ce fichier rend tout le sous-domaine inaccessible. Avant d'en envoyer une nouvelle version, l'essayer dans un dossier temporaire du serveur.

### Remplacer une image ou une vidéo : changer son nom

L'hébergeur passe les fichiers par un CDN qui garde les images, les vidéos et les polices 30 jours. Un fichier remplacé sous le même nom peut donc rester dans son ancienne version pour certains visiteurs, et Facebook ou WhatsApp gardent aussi l'ancienne image de partage.

La règle : quand on remplace une image ou une vidéo par une nouvelle version, on lui donne un nouveau nom (`-v2`, puis `-v3`...), on met à jour les liens (et le script qui la fabrique), et on retire l'ancien fichier. Exemple : `partage-nuit-de-gloire-v4.jpg`, `nuit-de-gloire-joie-v8-1080.mp4`, `culte-louange-v3-720.webp`. Une photo tirée d'un autre original prend un nom nouveau (`priere-main-coeur`), et un nouveau cadrage du même original prend le numéro suivant (`priere-main-coeur-v2`, la photo montrée entière). Les pages, elles, sont toujours revalidées : pas besoin de les renommer.

### Mettre l'album photo en ligne

Seul `public_html/nuitdegloire/data/photos.json` est à modifier, directement sur le serveur (voir [contenu.md](contenu.md#lalbum-photo--publicdataphotosjson)). Pas de build.

## Vérifier après chaque mise en ligne

| Vérification | Attendu |
| --- | --- |
| Les pages (`/`, `/infos-pratiques`, `/comment-se-rendre`, `/covoiturage`, `/mon-covoiturage`, `/inviter`, `/jy-serai`, `/temoignages`, `/faire-un-don`, `/photos`, `/mon-verset`, `/confidentialite`) | 200 |
| `/infos-pratiques.html` | redirection 301 vers `/infos-pratiques` |
| Une adresse inexistante | page 404 |
| `http://...` | redirection vers `https://` |
| `/nuit-de-gloire-chicoutimi.ics` | fichier d'agenda (`text/calendar`) |
| `/sitemap.xml`, `/robots.txt` | présents |
| Page Faire un don | les boutons PayPal s'affichent |
| `api/temoignage.php` appelé sans données | refus poli (422), aucun courriel envoyé |
| `api/covoiturage.php` | la liste en JSON (200), `"ok":true` |
| `api/_covoiturage/Reglages.php` | refusé (403) |
| `api/visite.php` (simple visite de l'adresse) | 204, sans contenu |
| `api/visites.php` sans clé | page introuvable (404) |
| `api/visites.php?cle=...` avec la clé | les chiffres (200) |
| `api/_visites/Compteur.php` | refusé (403) |
| Accueil | la louange démarre derrière le logo une ou deux secondes après la page, le bouton « Arrêter la vidéo » la met en pause, le texte reste lisible |
| Accueil sur téléphone | la louange est en hauteur, derrière le logo ; la vidéo se lance en arrivant sur « Une nuit de joie » |
| Partage d'un lien sur Messenger ou WhatsApp | l'image de la lampe s'affiche |

Avec `curl`, par exemple :

```bash
for p in / /infos-pratiques /comment-se-rendre /covoiturage /mon-covoiturage /inviter /jy-serai /temoignages /faire-un-don /photos /mon-verset /confidentialite; do
  curl -s -o /dev/null -w "%{http_code} $p\n" "https://nuitdegloire.vasesdhonneurchicoutimi.org$p"
done
```

## Après la soirée

Rien à faire le 1er janvier : le site passe seul en mode « après la soirée ». Il reste à :

1. mettre le lien de l'album dans `data/photos.json` ;
2. lire les témoignages reçus par courriel, et publier ceux dont les personnes ont donné leur accord (`src/data/temoignages.js`, puis build et envoi).

Les données du covoiturage s'effacent seules le 15 janvier 2027 (voir [covoiturage.md](covoiturage.md#les-données-gardées-puis-effacées)).

Sur le site principal, l'annonce de la Nuit de Gloire passe aussi toute seule à l'album le 1er janvier, puis disparaît le 1er février 2027.
