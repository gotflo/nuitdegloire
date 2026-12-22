# Fonctionnement

Comment chaque partie du site marche, et où se trouve son code.

## Vue d'ensemble

- **Astro 5, sortie statique.** Chaque page devient un fichier HTML au moment du build (`build.format: 'file'` : `infos-pratiques.html`). Le `.htaccess` les sert sans l'extension.
- **Pas de framework dans le navigateur.** Quelques petits modules JavaScript dans `src/scripts/`, chargés par les pages qui en ont besoin.
- **Deux scripts serveur**, en PHP : les témoignages (envoi par courriel), et le covoiturage (le seul à garder des données, dans une base MySQL).
- **Le gabarit commun** `src/layouts/Page.astro` pose les métadonnées (titre, description, image de partage, données structurées), les icônes, la phase de la soirée et le filet de sécurité des animations.

## La phase de la soirée

Un petit script dans le `<head>` de chaque page compare l'heure de l'appareil à `event.start` et `event.after`. Il écrit le résultat sur `<html data-phase="...">` **avant l'affichage**, donc sans clignotement. Le CSS montre ensuite le bon texte (voir [contenu.md](contenu.md#les-trois-moments-de-la-soirée)).

Le même script refait le calcul à 21 h et à 4 h (attente plafonnée à une heure), au retour sur l'onglet et quand le compte à rebours arrive à zéro : une page restée ouverte bascule toute seule. Le paramètre `?phase=avant`, `pendant` ou `apres` force une phase pour les essais ; toute autre valeur est ignorée.

## Les animations

- Les blocs marqués `.apparait` montent doucement quand ils entrent à l'écran (`src/scripts/reveal.js`).
- **Filet de sécurité :** si ce script ne s'est pas lancé après 3,5 secondes (réseau coupé, erreur), le `<head>` retire les animations et tout s'affiche.
- Avec le réglage système « réduire les animations », tout s'affiche directement, la lampe ne vacille plus et les deux vidéos de l'accueil restent des images fixes.

Les éléments dessinés sont des composants : `Lampe.astro` (la lampe d'argile allumée), `Tissus.astro` (les couleurs de la tenue en échantillons de tissu), `TraitMain.astro` (traits tracés à la main), `Veille.astro` (sur grand écran, une flamme descend de 21 h à 1 h à mesure qu'on lit la page).

## Le compte à rebours

`Compte.astro` écrit le temps restant comme une phrase (« Encore 21 nuits, 05 h 58 min »). Aucun chiffre n'est figé au build : le petit script placé juste après la phrase les calcule avant le premier affichage, puis juste après chaque changement de seconde, toujours à partir de l'heure de l'appareil (pas de retard qui s'accumule, même après une mise en veille).

- Le dernier jour, la phrase devient « Encore 11 h 05 min » (plus de « 0 nuit »).
- Les chiffres des heures et des minutes ont chacun une case de largeur fixe (la police Gloock n'a pas de chiffres de largeur égale) : la phrase ne bouge pas d'une minute à l'autre.
- Sous 440 pixels de large, la phrase rétrécit avec l'écran pour tenir sur une seule ligne, quelles que soient les valeurs.
- Sans JavaScript, la phrase est cachée : la date et l'heure restent écrites juste en dessous.

## L'agenda

- `src/pages/nuit-de-gloire-chicoutimi.ics.js` produit un fichier `.ics` au build (iPhone, Outlook, la plupart des téléphones).
- `src/data/calendar.js` prépare les liens Google Agenda et Outlook.
- `Agenda.astro` affiche les boutons.

## L'itinéraire et la carte

La carte du centre-ville est dessinée par le site lui-même, sans Google Maps intégré, à partir de données OpenStreetMap :

1. les requêtes Overpass sont dans `scripts/osm/query.txt` et `query-eau.txt` ;
2. `scripts/osm/carte.py` simplifie les rues et les rivières autour de l'église et écrit `src/components/carte-data.json` ;
3. `Carte.astro` trace la carte en SVG.

Les boutons « Itinéraire » ouvrent Google Maps, Apple Plans ou Waze sur l'adresse de l'église.

## L'invitation

Page `/inviter`, code `src/scripts/invitation.js`.

- La personne écrit le prénom de l'invité, le sien et, si elle veut, un mot.
- Le site fabrique un **lien personnel** (`/?pour=Marie&de=Paul`). À l'arrivée, l'accueil affiche un mot écrit à la main au nom de l'invité. Les prénoms sont nettoyés : lettres, espaces, apostrophes et traits d'union seulement, 40 caractères au plus.
- Le lien part par le partage natif du téléphone, WhatsApp, texto, courriel ou Messenger.
- Le site dessine aussi une **image d'invitation** dans le navigateur (canvas) : le logo officiel, le prénom, le mot, la date, l'adresse et l'église. Les textes trop longs rapetissent jusqu'à tenir.
- Le prénom de la personne qui invite est gardé sur son appareil pour la prochaine fois.

## Le visuel J'y serai

Page `/jy-serai`, code `src/scripts/jy-serai.js`.

- La personne choisit une photo, la place dans l'arche (glisser, pincer, curseur ou touches fléchées) et ajoute son prénom si elle veut.
- Deux formats : publication (2160 x 2700) et statut (2160 x 3840, 4K). L'aperçu est dessiné en 1080 de large, puis l'image à garder est redessinée deux fois plus grande (`ECHELLE_IMAGE`). Les mesures sont dans `FORMATS`, en haut du script.
- Tout est dessiné dans le navigateur (canvas) : **la photo n'est jamais envoyée au serveur**.
- **Partager** ouvre le partage natif du téléphone avec l'image et le message (seulement si l'appareil sait partager une image). WhatsApp, Texto, Courriel et Messenger marchent comme sur la page Inviter : ces liens portent le message seul, l'image se joint à la main.
- **Enregistrer** télécharge l'image. Sur iPhone, il ouvre le menu de partage, où « Enregistrer l'image » la range dans Photos. Dans les navigateurs de Facebook, Messenger et Instagram, qui bloquent les téléchargements, l'image s'affiche pour être gardée d'un appui long.
- Le titre suit la soirée : « J'y serai », puis « J'y suis », puis « J'y étais ».

## Le verset pour 2027

Page `/mon-verset`, code `src/scripts/verset.js`, versets dans `src/data/versets.js`.

- Avant minuit, la page annonce l'ouverture. Si elle est ouverte dans les 24 heures qui précèdent, elle se recharge seule à minuit.
- Après minuit, la personne écrit son prénom et reçoit un verset tiré au hasard. Son appareil le garde : le même prénom (accents compris ou non) retrouve le même verset.
- Le verset peut être enregistré en image pour le fond d'écran ou le partage.
- `?verset=ouvert` ouvre la page avant l'heure, pour les essais.

## Les dons

Page `/faire-un-don`, code `src/scripts/don.js`.

- Le site utilise **le même compte PayPal Business** que le site principal : même identifiant public (`PUBLIC_PAYPAL_CLIENT_ID`), mêmes rubriques (offrandes, dîmes, projets, mission), plus une rubrique « Offrande de la Nuit de Gloire » en tête.
- Le kit PayPal est chargé seulement sur cette page. La commande est créée et encaissée par PayPal, en dollars canadiens. La rubrique choisie est transmise à PayPal (description et `custom_id`), pour que la trésorerie s'y retrouve.
- Montants proposés, ou montant libre d'au moins 1 $. La carte de crédit est acceptée sans compte PayPal.
- **Aucune donnée de paiement ne passe par nos serveurs.**
- Sans identifiant PayPal, la page affiche seulement les autres façons de donner.

## Les témoignages

Page `/temoignages`, code `src/scripts/temoignage.js` et `public/api/temoignage.php`.

1. La personne écrit son prénom, sa ville (facultatif) et son témoignage, puis dit si elle accepte qu'il soit partagé (avec son prénom, sans son nom, ou pas du tout).
2. Le formulaire est vérifié dans le navigateur, puis envoyé au script PHP.
3. Le script vérifie l'origine de la demande et écarte les robots : un champ caché ne doit pas être rempli, et le formulaire ne doit pas être envoyé en moins de 4 secondes. Cette durée est mesurée par le navigateur, sans comparer les horloges.
4. Il valide les champs (témoignage de 20 à 4 000 caractères), limite à 5 envois par heure et par adresse, puis **envoie le témoignage par courriel à l'équipe**.
5. **Rien n'est publié automatiquement.** Un témoignage n'apparaît sur le site que si l'équipe l'ajoute à `src/data/temoignages.js`, avec l'accord de la personne.

Le script réutilise la bibliothèque du site principal (`public_html/api/_lib` : origine, limite d'envois, courriel) et sa configuration privée. Voir [mise-en-ligne.md](mise-en-ligne.md#le-serveur).

## Le covoiturage

Pages `/covoiturage` et `/mon-covoiturage`, code `src/scripts/covoiturage.js`, `src/scripts/mon-covoiturage.js` et `public/api/covoiturage.php` (logique dans `public/api/_covoiturage/`). Tout le détail est dans [covoiturage.md](covoiturage.md).

1. Un conducteur offre des places. Son trajet s'ajoute à la liste publique, qui montre seulement son prénom, son lieu de départ, l'heure, les places libres, le retour et son mot. Il reçoit un courriel avec un **lien privé**, et l'équipe une copie.
2. Un passager filtre la liste par lieu de départ et réserve. La réservation verrouille le trajet dans la base : deux personnes ne peuvent pas prendre la même dernière place. Chacun reçoit par courriel les coordonnées de l'autre.
3. Le lien privé (`/mon-covoiturage#trajet=...` ou `#place=...`) permet au conducteur de voir ses passagers, de changer son trajet, de fermer les réservations ou d'annuler, et au passager de libérer sa place. Les personnes concernées sont prévenues par courriel. Le lien reste après le `#` : il n'est jamais envoyé dans une adresse au serveur, et la base n'en garde que l'empreinte.
4. Le **serveur** décide de ce qui est permis : plus de nouveau trajet ni de réservation à partir du 31 décembre à 21 h, plus rien après le 1er janvier à 4 h. `?phase=` change seulement l'affichage.
5. Les données sont effacées le 15 janvier 2027, par l'API elle-même ou par `api/_covoiturage/cli/purger.php`.

Les robots sont écartés comme pour les témoignages (champ caché, temps minimal), avec en plus une limite par adresse et par heure pour chaque action. Les erreurs s'affichent sous chaque champ, une coupure réseau propose de réessayer sans risque de double envoi, et aucune fenêtre `alert()` n'est utilisée. Le script réutilise la bibliothèque du site principal (base de données, courriels, limites) et sa configuration privée.

## L'album photo

La page `/photos` lit `data/photos.json` à chaque visite (sans cache). Dès qu'une adresse `https://` y est inscrite, le bouton vers l'album apparaît. Le site n'a pas besoin d'être reconstruit.

## La louange de l'ouverture

En haut de l'accueil, derrière le logo. Code `src/scripts/louange.js`, fabrication `scripts/video-louange.mjs` (voir [identite-visuelle.md](identite-visuelle.md#la-louange-de-louverture)).

- L'image fixe s'affiche tout de suite. La vidéo n'est demandée qu'une fois la page chargée, quand le navigateur est libre : elle ne retarde jamais le logo ni le texte.
- Écran en largeur : la version 1920 x 1080 (5,1 Mo). Écran tenu droit (téléphone, tablette en hauteur) : la version 720 x 1280 (2,8 Mo), recadrée pour ce format.
- Elle s'arrête quand l'ouverture sort de l'écran ou que l'onglet passe en arrière-plan, et un bouton permet de la mettre en pause.
- Elle ne démarre pas si l'appareil demande moins d'animations, économise ses données ou a une connexion très lente : l'image fixe reste. Le bouton n'apparaît que si la vidéo joue vraiment.
- Le texte reste lisible sans boîte derrière lui : un voile léger, plus dense sous l'en-tête, une ellipse sombre qui suit le bloc de texte, et un halo doux couleur de nuit autour des lettres. Les personnes et la lumière restent visibles sur les côtés. En bas, le voile rejoint exactement la couleur de la nuit de la section suivante.
- Sur la vidéo, la règle des heures du bord gauche passe à l'or avec un halo ; plus bas, elle reprend son terracotta.

## La vidéo « Une nuit de joie »

Sur l'accueil, entre la Traversée et le code vestimentaire. Code `src/scripts/joie.js`, fabrication `scripts/video-joie.mjs`.

- C'est une boucle de 24 secondes, sans son, faite de douze photos choisies par l'église qui bougent doucement et s'enchaînent en fondu.
- Elle n'est téléchargée qu'à l'approche de la section : la version en largeur sur ordinateur et tablette (1080p, 2,3 Mo), la version en hauteur sur téléphone (1080 x 1920, 1,4 Mo).
- Elle se met en pause quand on n'est plus devant, et un bouton permet de l'arrêter.
- Elle ne démarre pas si l'appareil demande moins d'animations ou économise ses données : l'image fixe reste.

## La mesure des visites

Toutes les pages, code `src/scripts/visite.js`, `public/api/visite.php` et `public/api/_visites/`.

1. À chaque page vue, le navigateur envoie en arrière-plan le chemin de la page (jamais ses paramètres : les invitations portent des prénoms).
2. Il garde seulement la date de son dernier passage compté (`ndg-visite`, stockage local, pas un cookie). Selon cette date, il ajoute « nouvel appareil » ou « premier passage du jour », avec le site d'où l'on arrive et le type d'appareil.
3. Le serveur écarte les robots, « Ne pas me suivre » et les envois d'ailleurs, puis ajoute 1 aux totaux du jour dans la table `ndg_visites`. Aucune adresse IP, aucun identifiant.
4. Les chiffres se lisent sur une page privée, `api/visites.php`, ouverte avec une clé secrète.

Tout le détail, la clé et l'essai automatique : [visites.md](visites.md). La page `/confidentialite` l'explique aux visiteurs.

## Le référencement

- Titre et description propres à chaque page, adresse canonique, image de partage 1200 x 630.
- Données structurées (`src/data/seo.js`) : l'événement (date, lieu, entrée libre, organisateur), le site, le fil d'Ariane, et la FAQ sur Bon à savoir.
- `sitemap.xml` (généré au build) et `robots.txt`. La page 404 n'est pas indexée.
- Le `.htaccess` redirige vers une seule adresse : https, sans `www`, sans `.html`.

## Les icônes et l'image de partage

`scripts/identite.mjs` (`npm run identite`) produit les fichiers du logo officiel (complet et partie haute), le logo VH or, les icônes (`favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`), le manifeste et la photo du pasteur. L'image de partage (`partage-nuit-de-gloire-v4.jpg`) est tirée de l'affiche carrée par `scripts/affiches.mjs` (`npm run affiches`).
