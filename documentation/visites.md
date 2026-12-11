# La mesure des visites

Le site compte lui-même ses visites, sur le serveur de l'église : sans cookie, sans Google Analytics, sans service extérieur, et sans rien garder qui permette de reconnaître une personne. Les chiffres se lisent sur une page privée, ouverte avec une clé secrète.

## Ce qui est compté

À chaque page vue, le navigateur envoie un petit message à `api/visite.php` :

| Envoyé | Quand | Exemple |
| --- | --- | --- |
| la page (son chemin seulement) | à chaque page | `/inviter` |
| « nouvel appareil » | la toute première visite de cet appareil | oui |
| « premier passage du jour » | la première page de la journée | oui |
| le site d'où l'on arrive (son nom seulement) | la première page de la journée | `l.facebook.com`, devenu « facebook » |
| le type d'appareil | la première page de la journée | téléphone, tablette ou ordinateur |

Le serveur ajoute 1 aux totaux du jour, dans une seule table, `ndg_visites` :

| Mesure | Ce qu'elle compte |
| --- | --- |
| `vues` | les pages vues, par page |
| `visiteurs` | les appareils venus ce jour-là, chacun une seule fois |
| `nouveaux` | les appareils venus pour la première fois |
| `sources` | d'où arrivent les visiteurs du jour (Facebook, Google, accès direct...) |
| `appareils` | le type d'appareil des visiteurs du jour |

Le jour est celui de Chicoutimi (fuseau `America/Toronto`), le même dans le navigateur et sur le serveur.

## Un appareil n'est compté qu'une fois

Le navigateur garde une seule valeur, `ndg-visite` (dans le stockage local du site, pas un cookie) : la date de son dernier passage compté, par exemple `2026-12-11`.

- Pas de valeur : c'est un nouvel appareil. Il compte comme visiteur différent, et comme visiteur du jour.
- Une date plus ancienne : il revient un autre jour. Il compte comme visiteur du jour, pas comme nouveau.
- La date du jour : il est déjà compté aujourd'hui. Seule la page vue s'ajoute.

Cette date ne quitte jamais l'appareil : seuls les « oui » de nouvel appareil et de premier passage du jour sont envoyés. Si le stockage est refusé (certains modes privés), seule la page vue est comptée, jamais un visiteur de plus.

Les chiffres restent donc approximatifs : une personne qui vient sur son téléphone puis sur son ordinateur compte deux fois, tout comme la navigation privée ou un navigateur dont on a effacé les données.

## Ce qui n'est jamais gardé

- **Aucune adresse IP**, aucun identifiant d'appareil, aucun nom.
- **Jamais l'adresse complète d'une page.** Les liens d'invitation portent des prénoms (`/?pour=Marie&de=Paul`) : seul le chemin de la page est envoyé, et le serveur ramène tout chemin inconnu à « autre ».
- **Du site d'origine, seulement son nom** (`www.google.ca`, jamais la recherche faite). Les grands sites sont regroupés : Facebook, Instagram, WhatsApp, Messenger, Google, Bing, YouTube, X, TikTok, et le site de l'église.

La table ne peut pas grossir sans limite : les pages et les appareils sont des listes fixes, et au-delà de 100 sources différentes dans une même journée, une source nouvelle compte comme « autre ».

## Ce qui n'est jamais compté

- Les robots, les aperçus de liens (Facebook, WhatsApp...), les navigateurs pilotés par un programme (`navigator.webdriver`, Chrome sans fenêtre).
- Les personnes qui ont activé « Ne pas me suivre » (Do Not Track) ou Global Privacy Control : rien n'est envoyé, et le serveur l'ignore s'il le reçoit quand même.
- Les envois qui ne viennent pas du site lui-même (vérification de l'origine).
- Le site en construction sur l'ordinateur (`npm run dev`) : le script n'envoie rien hors de la vraie adresse du site.
- **Les appareils de l'équipe** : un téléphone ou un ordinateur qui a ouvert la page des chiffres garde la valeur `ndg-visite-equipe` et n'est plus compté (la page le dit en bas). Pour qu'il le soit de nouveau, vider les données du site dans son navigateur.

Le comptage ne ralentit jamais la page : l'envoi part en arrière-plan (`navigator.sendBeacon`), et `api/visite.php` répond toujours 204 sans contenu, même en cas d'erreur. Une page préchargée par le navigateur n'est comptée que si elle est vraiment ouverte.

## Lire les chiffres

La page privée `https://nuitdegloire.vasesdhonneurchicoutimi.org/api/visites.php?cle=...` montre :

- les visiteurs différents depuis le début ;
- les visiteurs d'aujourd'hui, dont les nouveaux ;
- les nouveaux visiteurs des 7 derniers jours ;
- les pages vues ;
- un tableau jour par jour (60 derniers jours) ;
- les pages les plus vues, d'où viennent les visiteurs, avec quel appareil.

Sans la bonne clé, la page répond « introuvable », exactement comme une adresse qui n'existe pas. Elle n'est jamais mise en cache, jamais indexée, et ne transmet pas son adresse aux liens qu'elle contient. Le lien complet, avec la clé, n'est écrit nulle part dans ce dépôt : il se garde dans un gestionnaire de mots de passe ou un favori, et ne se partage qu'aux personnes de l'équipe qui doivent voir les chiffres.

## Configuration

Une ligne dans `evh_private/.env`, sur le serveur :

```ini
# Nuit de Gloire : empreinte SHA-256 de la clé de la page des chiffres des visites
NDG_VISITES_CLE_SHA256=...
```

Le serveur ne garde que l'empreinte de la clé, jamais la clé elle-même. Sans cette ligne, la page des chiffres reste fermée, mais le comptage marche.

La table `ndg_visites` se crée toute seule au premier envoi, dans la base MySQL du site principal (`DB_DSN`, déjà réglée). Rien à importer.

### Changer la clé

Si le lien a circulé trop largement, on en fait un nouveau : l'ancien cesse aussitôt de marcher.

1. Tirer une clé au hasard et calculer son empreinte, sur l'ordinateur :

   ```bash
   node -e "const c=require('crypto').randomBytes(24).toString('base64url');console.log('cle :',c);console.log('empreinte :',require('crypto').createHash('sha256').update(c).digest('hex'))"
   ```

2. Mettre l'empreinte dans `evh_private/.env` (ligne `NDG_VISITES_CLE_SHA256`), à la place de l'ancienne.
3. Le nouveau lien est `https://nuitdegloire.vasesdhonneurchicoutimi.org/api/visites.php?cle=` suivi de la clé.

La clé doit faire au moins 24 caractères.

## Remettre les chiffres à zéro

Dans phpMyAdmin, vider la table `ndg_visites` (`TRUNCATE TABLE ndg_visites;`). Les appareils déjà venus ne seront plus comptés comme nouveaux, puisqu'ils gardent leur date : pour un vrai nouveau départ, changer aussi le nom de la valeur gardée par le navigateur (`CLE` dans `src/scripts/visite.js`).

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `src/scripts/visite.js` | l'envoi depuis le navigateur, chargé par toutes les pages (`src/layouts/Page.astro`) |
| `src/layouts/Page.astro` | met le chemin de chaque page dans `<html data-page>` (la page 404 devient `/404`) |
| `public/api/visite.php` | reçoit les envois et ajoute aux totaux |
| `public/api/visites.php` | la page privée des chiffres |
| `public/api/_visites/Compteur.php` | la table, les listes de pages et de sources, les robots (dossier fermé au web) |
| `src/pages/confidentialite.astro` | la page Confidentialité, qui explique tout cela aux visiteurs |

Une page ajoutée au site doit aussi être ajoutée à la liste `PAGES` de `Compteur.php`, sinon elle compte comme « autre ».

## L'essai automatique

```bash
npm run build
node --experimental-websocket scripts/test-visites.mjs
```

(Node 22 ou plus : sans `--experimental-websocket`.) L'essai monte, dans un dossier temporaire et sur des ports à part, la même organisation que le serveur : la bibliothèque PHP du site principal (`../evh_site`, ou la variable `EVH_SITE`), une base MySQL neuve et le site construit. Il vérifie le comptage, ce qui est gardé et ce qui ne l'est pas, les robots, « Ne pas me suivre », la page des chiffres avec et sans clé, puis, si Chrome est installé, un vrai parcours dans le navigateur (lien d'invitation, retour le lendemain, page introuvable).

Avec `--servir`, il garde tout ouvert 10 minutes après les essais et donne l'adresse de la page des chiffres, pour la regarder dans un navigateur. Il faut PHP 8.1 ou plus (`pdo_mysql`) et MySQL 8 ; sous Windows avec Laragon, ils sont trouvés tout seuls (sinon `PHP_BIN`, `MYSQL_DIR`, `CHROME_BIN`, `NDG_TEST_PORT`).
