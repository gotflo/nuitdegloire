# Le covoiturage « Venir ensemble »

Page publique `/covoiturage`, page privée `/mon-covoiturage`. Les conducteurs offrent des places, les autres en réservent une près de chez eux, et chacun reçoit par courriel les coordonnées de l'autre.

C'est la seule partie du site qui garde des données : une base MySQL, effacée le 15 janvier 2027.

## Sommaire

1. [Ce que voit chaque personne](#ce-que-voit-chaque-personne)
2. [Les trois moments](#les-trois-moments)
3. [Les données gardées, puis effacées](#les-données-gardées-puis-effacées)
4. [Sécurité et protection contre les abus](#sécurité-et-protection-contre-les-abus)
5. [Le code](#le-code)
6. [Configuration](#configuration)
7. [Mise en ligne](#mise-en-ligne)
8. [L'essai automatique](#lessai-automatique)
9. [Changer une date, une heure ou une limite](#changer-une-date-une-heure-ou-une-limite)

## Ce que voit chaque personne

### Le conducteur

1. Il remplit « Offrir des places » : prénom, courriel, téléphone (facultatif), lieu de départ (avec suggestions, ou un autre lieu), point de rendez-vous (facultatif), heure de départ le 31 décembre, nombre de places (1 à 8), retour après la soirée (oui ou non, et vers quelle heure), un petit mot (facultatif).
2. Le trajet s'ajoute tout de suite à la liste. Le formulaire laisse place à un message de confirmation qui donne aussi son **lien privé**.
3. Il reçoit un courriel avec le résumé et ce lien. L'équipe (`NDG_EMAIL_TO`) en reçoit une copie.
4. À chaque réservation, il reçoit un courriel avec le prénom, le courriel et le téléphone du passager. Répondre à ce courriel écrit au passager.
5. Avec son lien privé (`/mon-covoiturage#trajet=...`), il peut :
   - voir ses passagers et leurs coordonnées ;
   - changer l'heure, le point de rendez-vous, le nombre de places (jamais sous le nombre de places déjà réservées), le retour et son mot. Ses passagers reçoivent un courriel qui dit ce qui a changé ;
   - fermer les réservations (le trajet s'affiche « Complet »), puis les rouvrir ;
   - annuler le trajet, après une confirmation. Ses passagers reçoivent un courriel.

Une même adresse courriel peut avoir 3 trajets actifs au plus.

### Le passager

1. Dans la liste, il filtre par lieu de départ (recherche libre, sans tenir compte des accents, ou boutons par lieu) et choisit un trajet.
2. Il donne son prénom, son courriel, son téléphone (facultatif) et le nombre de places voulues.
3. Il reçoit un courriel avec les coordonnées du conducteur, le point de rendez-vous et son **lien privé**. Le conducteur reçoit les siennes. Le message de confirmation à l'écran dit la même chose.
4. Avec son lien privé (`/mon-covoiturage#place=...`), il revoit le trajet et les coordonnées du conducteur, et peut libérer sa place. Le conducteur reçoit un courriel, et la place revient dans la liste.

Une personne ne peut pas réserver deux fois dans le même trajet avec le même courriel, ni dans son propre trajet.

### Ce qui est public, et ce qui ne l'est pas

| Information | Visible par |
| --- | --- |
| Prénom du conducteur, lieu de départ, heure, places libres, retour, petit mot | tout le monde (la liste) |
| Point de rendez-vous | les passagers du trajet |
| Courriel et téléphone du conducteur | les passagers du trajet (courriel et lien privé) |
| Prénom, courriel et téléphone d'un passager | le conducteur du trajet |
| Tout | l'équipe, par la copie de chaque nouveau trajet (`NDG_EMAIL_TO`) et dans la base |

## Les trois moments

Le **serveur** décide seul de ce qui est permis, selon sa propre horloge. Le navigateur affiche ce que le serveur répond. Le paramètre `?phase=avant`, `?phase=pendant` ou `?phase=apres` change seulement l'affichage, pour les essais.

| Moment | Quand (heure de Chicoutimi) | Ce qui est permis |
| --- | --- | --- |
| Ouvert | jusqu'au 31 décembre 2026 à 21 h | tout |
| Fermé | du 31 décembre à 21 h au 1er janvier à 4 h | plus de nouveau trajet ni de réservation, la liste est cachée. Les liens privés marchent encore : voir ses passagers ou son conducteur, libérer sa place, annuler un trajet |
| Terminé | à partir du 1er janvier 2027 à 4 h | plus rien. La page remercie, les liens privés répondent que le covoiturage est terminé |

Si quelqu'un a gardé la page ouverte, la première réponse du serveur bascule l'affichage dans le bon moment, même au milieu d'une réservation.

## Les données gardées, puis effacées

Deux tables MySQL, dans la base du site principal (`server/covoiturage-schema.sql`) :

- `ndg_covoit_trajets` : prénom, courriel, téléphone, lieu de départ, point de rendez-vous, heure, places, retour, mot, état, dates ;
- `ndg_covoit_places` : prénom, courriel, téléphone, nombre de places, état, dates.

Les liens privés ne sont **jamais** gardés : seulement leur empreinte SHA-256. Un lien perdu ne peut pas être renvoyé, il faut écrire à l'équipe. Les liens passent après le `#` de l'adresse : le navigateur ne les envoie jamais au serveur dans l'adresse, donc ils n'apparaissent dans aucun journal.

**Effacement** le 15 janvier 2027 (`NDG_COVOIT_PURGE`) :

- automatiquement, au premier appel de l'API après cette date (n'importe quelle visite de la page suffit) ;
- ou par la ligne de commande, par exemple dans une tâche Cron quotidienne de hPanel :

```bash
php /home/<compte>/domains/vasesdhonneurchicoutimi.org/public_html/nuitdegloire/api/_covoiturage/cli/purger.php
```

| Option | Effet |
| --- | --- |
| (aucune) | efface tout si la date est passée, sinon ne touche à rien |
| `--maintenant` | efface tout de suite, même avant la date |
| `--compter` | affiche seulement le nombre de trajets et de réservations en base |

Après l'effacement, les tables vides peuvent rester, ou être supprimées dans phpMyAdmin. Les courriels déjà envoyés (à l'équipe, aux conducteurs et aux passagers) restent dans les boîtes de réception : ils ne dépendent pas du site.

Le journal du site principal (`evh_private/logs/`) note les erreurs et les refus. Il désigne les trajets par leur numéro, jamais par le prénom, le téléphone ou le lien privé. Le message d'un courriel qui n'a pas pu partir peut citer l'adresse en cause.

## Sécurité et protection contre les abus

- **Origine vérifiée** pour toute demande d'écriture (`Http::isAllowedOrigin` de la bibliothèque du site principal).
- **Robots** : un champ caché (`site_web`) qui ne doit pas être rempli (la réponse est normale, rien n'est enregistré), et un temps minimal passé sur le formulaire (`ouvert` : 3 secondes pour offrir, 2 pour réserver), mesuré par le navigateur.
- **Limites par adresse IP et par heure** : 5 trajets offerts, 10 réservations, 60 consultations ou changements avec un lien privé. Au-delà, un message poli renvoie au téléphone de l'église.
- **Double envoi** : chaque formulaire porte un identifiant (`envoi_id`). Un deuxième envoi du même formulaire (double clic, réseau qui reprend) ne crée rien de plus.
- **Réservation sûre** : la ligne du trajet est verrouillée pendant la réservation (`SELECT ... FOR UPDATE`), puis la mise à jour vérifie encore qu'il reste assez de places. Deux personnes qui réservent la dernière place en même temps : une seule l'obtient, l'autre lit « Ce trajet vient d'être complété ». L'essai automatique le vérifie avec plusieurs demandes simultanées.
- **Validation stricte** des deux côtés (mêmes règles dans `src/scripts/covoit-outils.js` et `Validateur.php`), requêtes préparées partout, messages d'erreur génériques (jamais le détail technique).
- **Affichage** : le navigateur écrit les textes des visiteurs avec `textContent`, jamais en HTML. Les courriels échappent tout.
- **Code fermé au web** : le dossier `api/_covoiturage/` a son propre `.htaccess` (refus de tout accès), et le script d'effacement refuse de tourner ailleurs qu'en ligne de commande.
- Les liens des courriels viennent de `NDG_SITE_URL`, jamais de l'adresse demandée par le navigateur.

## La mise en page des courriels

Tous les courriels passent par `Courriels::gabarit()` : le logo officiel sur la nuit en bandeau, une carte couleur papier pour le message (titre, petit trait à la main, le trajet ligne par ligne, le bouton), puis le pied de la Traversée : le VH, le verset d'Ésaïe 43:2 comme sur l'accueil, la date, le lieu et l'adresse du site. Tableaux et styles en ligne, pour Gmail, Outlook et les applications mobiles ; chaque courriel garde sa version texte.

Les images sont servies par le site : `public/img/courriel/entete-nuit-de-gloire.jpg` (bandeau, 1200 x 600 pour un affichage en 600 x 300), `public/img/courriel/trait.png` et `public/img/vh-or.png`. Elles se refont avec `npm run courriel-images` ; si elles changent, leur donner un nouveau nom (le CDN de l'hébergeur garde les images 30 jours). Bloquées par la messagerie, elles laissent place à leur texte de remplacement sur un fond sombre : le courriel reste lisible.

Pour les voir : `node scripts/test-covoiturage.mjs --servir`, proposer un trajet sur le site local, puis ouvrir Mailpit.

## Le code

| Fichier | Rôle |
| --- | --- |
| `src/pages/covoiturage.astro` | la page : liste, filtre, fenêtre de réservation, formulaire du conducteur |
| `src/pages/mon-covoiturage.astro` | la page privée (non indexée) du conducteur ou du passager |
| `src/scripts/covoiturage.js` | liste, filtre, réservation, formulaire du conducteur |
| `src/scripts/mon-covoiturage.js` | page privée : lecture du lien, changements, annulation, libération |
| `src/scripts/covoit-outils.js` | appels à l'API, validation, erreurs par champ, messages, copie du lien |
| `src/styles/covoiturage.css` | styles des deux pages |
| `src/data/covoiturage.js` | heures proposées, retours, lieux suggérés, limites de longueur |
| `public/api/covoiturage.php` | point d'entrée de l'API |
| `public/api/_covoiturage/` | `Controleur` (demande, origine, champ piège), `Service` (règles), `Depot` (base de données), `Validateur`, `Courriels`, `Jetons` (liens privés), `Reglages` (dates et limites), `Formats`, `cli/purger.php` |
| `server/covoiturage-schema.sql` | les deux tables |
| `scripts/test-covoiturage.mjs` | l'essai automatique de bout en bout |

### L'API

Une seule adresse, `api/covoiturage.php`. `GET` renvoie la liste publique. Toutes les autres demandes sont des `POST` avec un champ `action` :

| Action | Pour |
| --- | --- |
| `proposer` | offrir un trajet |
| `rejoindre` | réserver une ou plusieurs places |
| `trajet`, `modifier`, `fermer`, `rouvrir`, `annuler` | le conducteur, avec son lien privé (`jeton`) |
| `place`, `liberer` | le passager, avec son lien privé (`jeton`) |

Chaque réponse est du JSON avec `ok`. Un refus porte un `code` (`invalide`, `complet`, `ferme`, `termine`, `limite`, `lien_invalide`...) et un `message` prêt à afficher, et pour un formulaire, une erreur par champ (`errors`).

Les courriels partent par la bibliothèque du site principal (même expéditeur, `MAIL_FROM`), au nom « Nuit de Gloire Chicoutimi ». Si un courriel ne part pas, la réservation reste faite : l'écran le dit et donne le lien privé ou les coordonnées directement.

## Configuration

Tout est dans la configuration privée du serveur, `evh_private/.env`, à côté de `public_html`. Le covoiturage réutilise celle du site principal :

| Clé | Rôle | Valeur par défaut |
| --- | --- | --- |
| `DB_DSN`, `DB_USER`, `DB_PASSWORD` | la base MySQL du site principal (déjà réglée) | aucune |
| `MAIL_FROM`, `SMTP_*` | l'envoi des courriels (déjà réglé) | voir le site principal |
| `APP_ENV` | `production` sur le serveur | `production` |
| `NDG_EMAIL_TO` | l'équipe : copie de chaque nouveau trajet (la même clé que pour les témoignages) | aucune copie si vide |
| `NDG_SITE_URL` | l'adresse du site, pour les liens des courriels | `https://nuitdegloire.vasesdhonneurchicoutimi.org` |
| `NDG_COVOIT_FERMETURE` | fin des nouveaux trajets et des réservations | `2026-12-31T21:00:00-05:00` |
| `NDG_COVOIT_FIN` | fin de la soirée : les liens privés ne servent plus | `2027-01-01T04:00:00-05:00` |
| `NDG_COVOIT_PURGE` | effacement de toutes les données | `2027-01-15T00:00:00-05:00` |
| `NDG_COVOIT_LIMITE_PROPOSER` | trajets offerts par adresse IP et par heure | `5` |
| `NDG_COVOIT_LIMITE_REJOINDRE` | réservations par adresse IP et par heure | `10` |
| `NDG_COVOIT_LIMITE_GERER` | consultations ou changements par lien privé, par adresse IP et par heure | `60` |
| `NDG_COVOIT_PAUSE_ESSAI_MS` | essais seulement : pause pendant une réservation, pour tester les accès simultanés. Sans effet quand `APP_ENV=production` | `0` |

Les dates s'écrivent au format `AAAA-MM-JJTHH:MM:SS-05:00`. Une date mal écrite est ignorée (valeur par défaut, et une ligne dans le journal PHP). En production, aucune ligne `NDG_COVOIT_*` n'est nécessaire.

## Mise en ligne

À faire une seule fois, avant d'annoncer la page :

1. **Créer les tables.** Dans hPanel, ouvrir phpMyAdmin sur la base du site principal (celle de `DB_DSN`), onglet **Importer**, choisir `server/covoiturage-schema.sql`, puis **Exécuter**. Le fichier peut être réimporté sans risque. Il ne touche à aucune autre table.
2. **Vérifier la configuration.** `NDG_EMAIL_TO` est déjà là pour les témoignages. Rien d'autre à ajouter.
3. **Construire et envoyer** comme d'habitude ([mise-en-ligne.md](mise-en-ligne.md)) : `dist/` contient `api/covoiturage.php` et le dossier `api/_covoiturage/` avec son `.htaccess`. Vérifier que ce `.htaccess` est bien arrivé (le gestionnaire de fichiers cache parfois les fichiers qui commencent par un point).
4. **Facultatif : tâche Cron** quotidienne dans hPanel (Avancé, Tâches Cron) avec la commande de la section [effacement](#les-données-gardées-puis-effacées). Sans elle, l'API efface tout d'elle-même au premier appel après le 15 janvier.
5. **Vérifier** :

```bash
# la liste : 200 et {"ok":true,"etat":"ouvert","trajets":[]}
curl -s -w "\n%{http_code}\n" https://nuitdegloire.vasesdhonneurchicoutimi.org/api/covoiturage.php
# le code interne est fermé : 403
curl -s -o /dev/null -w "%{http_code}\n" https://nuitdegloire.vasesdhonneurchicoutimi.org/api/_covoiturage/Reglages.php
# une demande d'une autre origine est refusée : 403
curl -s -o /dev/null -w "%{http_code}\n" -H "Origin: https://exemple.com" -d "action=proposer" https://nuitdegloire.vasesdhonneurchicoutimi.org/api/covoiturage.php
```

Puis un essai réel : offrir un trajet avec une adresse de l'équipe, le réserver avec une autre, vérifier les quatre courriels (conducteur, équipe, passager, conducteur prévenu), annuler le trajet avec le lien privé, et le vérifier dans la liste. Pour effacer cet essai : `cli/purger.php --maintenant` (cela efface **tout** : à faire seulement avant que la page soit annoncée), ou supprimer les lignes dans phpMyAdmin.

Si la liste répond `503 indisponible`, la base ne répond pas ou les tables manquent : voir le journal `evh_private/logs/`.

## L'essai automatique

`scripts/test-covoiturage.mjs` lance le vrai script PHP avec une vraie base MySQL et un vrai serveur de courriel d'essai (Mailpit), dans un dossier temporaire et sur des ports à part (8470 à 8483). Il ne touche ni au serveur de production ni aux bases déjà présentes sur l'ordinateur, et arrête tout à la fin.

```bash
node scripts/test-covoiturage.mjs            # tous les essais (environ 90), puis tout est arrêté et effacé
node scripts/test-covoiturage.mjs --garder   # garde le dossier d'essai (journaux, base) à la fin
npm run build && node scripts/test-covoiturage.mjs --servir
                                             # sert le site et l'API sur http://127.0.0.1:8470/covoiturage
                                             # et les courriels reçus sur http://127.0.0.1:8482 (Ctrl+C pour arrêter)
```

Il faut PHP 8.1 ou plus (`pdo_mysql`, `mbstring`), MySQL 8 (`mysqld`), Mailpit, et le site principal à côté (`../evh_site`) pour sa bibliothèque PHP. Sous Windows avec Laragon, tout est trouvé seul. Sinon : `PHP_BIN`, `MYSQL_DIR` (le dossier qui contient `bin/mysqld`), `MAILPIT_BIN`, `EVH_SITE`, et `NDG_TEST_PORT` pour changer le premier port.

Ce qui est vérifié : chaque champ et chaque refus, les robots, l'origine, les limites, le double envoi, les réservations simultanées (la dernière place disputée par plusieurs personnes, sans jamais dépasser le nombre de places), chaque courriel et son contenu, les liens privés, les trois moments, l'effacement (API et ligne de commande), et la concordance des heures et des limites entre `src/data/covoiturage.js` et le PHP.

## Changer une date, une heure ou une limite

Les mêmes valeurs vivent à deux endroits, qui doivent rester d'accord (l'essai automatique compare les heures et les limites) :

| Quoi | Navigateur | Serveur |
| --- | --- | --- |
| Heures de départ, retours, places, longueurs | `src/data/covoiturage.js` | `public/api/_covoiturage/Validateur.php` |
| Dates de fermeture, de fin, d'effacement | `src/data/covoiturage.js` (textes) et `src/data/event.js` | `Reglages.php`, ou `NDG_COVOIT_*` dans `evh_private/.env` |
| Adresse, heure d'accueil, téléphone dans les courriels | `src/data/event.js` | `Courriels.php`, `Service.php` |
