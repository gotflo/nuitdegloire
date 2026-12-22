# Nuit de Gloire 26-27, Chicoutimi

Le site de la **Nuit de Gloire** de l'Église Vases d'Honneur Chicoutimi (Assemblée Plénitude d'Amour) : la veillée du **jeudi 31 décembre 2026, dès 21 h, au 70, rue Racine Est**, pour passer de 2026 à 2027 dans la louange et la prière.

- Le site : <https://nuitdegloire.vasesdhonneurchicoutimi.org>
- Le site de l'église : <https://vasesdhonneurchicoutimi.org>

La Nuit de Gloire est le nom que porte cette année la Traversée, la nuit du 31 décembre que vivent toutes les Églises Vases d'Honneur. Le site reprend l'idée du site du siège à Abidjan, mais il est écrit et dessiné pour Chicoutimi : nos mots, notre salle, nos visages.

---

## Sommaire

1. [Les pages](#les-pages)
2. [Ce qui rend le site vivant](#ce-qui-rend-le-site-vivant)
3. [Démarrer en local](#démarrer-en-local)
4. [Les commandes](#les-commandes)
5. [Configuration](#configuration)
6. [Organisation du code](#organisation-du-code)
7. [Modifier le contenu](#modifier-le-contenu)
8. [Mise en ligne](#mise-en-ligne)
9. [Nos principes](#nos-principes)
10. [Documentation détaillée](#documentation-détaillée)
11. [Crédits et droits](#crédits-et-droits)

---

## Les pages

| Page | Adresse | À quoi elle sert |
| --- | --- | --- |
| Accueil | `/` | L'invitation, le compte à rebours, la Traversée, le code vestimentaire, l'église et son pasteur |
| Bon à savoir | `/infos-pratiques` | L'heure, le lieu, la tenue, les enfants, le froid, les questions fréquentes, l'ajout à l'agenda |
| Itinéraire | `/comment-se-rendre` | La carte dessinée du centre-ville, le stationnement, l'autobus, le covoiturage |
| Venir ensemble | `/covoiturage` | Le covoiturage : offrir des places dans sa voiture, ou en réserver une près de chez soi (chacun reçoit les coordonnées de l'autre par courriel) |
| Inviter quelqu'un | `/inviter` | Une invitation au prénom de la personne, à envoyer par lien ou en image |
| J'y serai | `/jy-serai` | La photo de la personne dans le visuel de la soirée, à enregistrer ou à partager |
| Témoignages | `/temoignages` | Un formulaire pour raconter ce que Dieu a fait cette année (envoyé à l'équipe, jamais publié sans accord) |
| Faire un don | `/faire-un-don` | Le don en ligne par PayPal, carte acceptée sans compte, en dollars canadiens |
| Album photo | `/photos` | Le lien vers l'album de la soirée, ajouté après le 31 sans reconstruire le site |
| Un verset pour 2027 | `/mon-verset` | Un verset à recevoir après minuit, à garder pour l'année |
| Confidentialité | `/confidentialite` | Ce que le site garde et ne garde pas : la mesure des visites, le covoiturage, les témoignages (lien en pied de page) |

La page privée `/mon-covoiturage` (non indexée) s'ouvre avec le lien reçu par courriel : le conducteur y gère son trajet, le passager y libère sa place.

Les adresses sont fixes (elles comptent pour le référencement). Les noms affichés dans les menus se changent à un seul endroit : `src/data/pages.js`.

## Ce qui rend le site vivant

- **Il suit la soirée tout seul.** Avant le 31 à 21 h, il invite. Pendant la soirée, il accueille. À partir du 1er janvier à 4 h, il remercie et renvoie vers l'album et les témoignages. Aucune intervention n'est nécessaire.
- **La louange en fond** derrière le logo, en haut de l'accueil : une assemblée qui loue, les mains levées, en boucle et au ralenti, aux couleurs de la soirée.
- **Le compte à rebours** jusqu'à l'ouverture des portes.
- **L'invitation personnelle.** Un lien comme `/?pour=Marie&de=Paul` affiche un mot écrit à la main sur l'accueil. La page Inviter prépare aussi une image à envoyer.
- **Le visuel J'y serai.** Chacun met sa photo dans l'arche de minuit, au format publication ou statut. La photo ne quitte pas son appareil.
- **Le verset pour 2027.** La page s'ouvre à minuit et se recharge seule au bon moment.
- **Une nuit de joie.** Une courte vidéo en fond, faite à partir des photos de nos cultes.
- **La carte dessinée** du centre-ville de Chicoutimi, tirée d'OpenStreetMap.
- **L'agenda.** Un fichier `.ics` et des liens pour Google et Outlook.
- **Le covoiturage.** Les places offertes s'affichent tout de suite, la réservation est garantie même quand deux personnes visent la dernière place, et tout se ferme seul à 21 h le 31. Les données sont effacées le 15 janvier 2027.

## Démarrer en local

Il faut **Node.js 20** ou plus récent.

```bash
git clone https://github.com/gotflo/nuitdegloire.git
cd nuitdegloire
npm install
cp .env.example .env      # puis renseigner l'identifiant PayPal public
npm run dev               # http://localhost:4321
```

Pour voir le site dans un autre moment de la soirée, ajoute `?phase=avant`, `?phase=pendant` ou `?phase=apres` à l'adresse. Pour ouvrir la page du verset avant minuit : `/mon-verset?verset=ouvert`.

## Les commandes

| Commande | Ce qu'elle fait |
| --- | --- |
| `npm run dev` | Lance le site en local, avec rechargement automatique |
| `npm run build` | Construit le site statique dans `dist/` |
| `npm run preview` | Sert le contenu de `dist/` pour une dernière vérification |
| `npm run check-text` | Contrôle les textes : aucun tiret long, emoji, flèche, symbole décoratif ni apostrophe courbe |
| `npm run images` | Prépare les photos du site (WebP, plusieurs tailles) à partir des photos d'origine |
| `npm run affiches` | Prépare les affiches à télécharger, leurs vignettes et l'image de partage |
| `npm run identite` | Refait les fichiers du logo officiel, le logo VH, la photo du pasteur, les icônes et le manifeste |
| `npm run video` | Refait la vidéo d'ambiance « Une nuit de joie » (il faut ffmpeg) |
| `npm run video-louange` | Refait la boucle de louange du haut de l'accueil à partir de son plan d'origine (il faut ffmpeg) |

Pour le covoiturage, `node scripts/test-covoiturage.mjs` lance l'essai complet de bout en bout (PHP, MySQL et Mailpit sur l'ordinateur, rien en ligne). Voir [documentation/covoiturage.md](documentation/covoiturage.md#lessai-automatique).

Pour la mesure des visites, `node --experimental-websocket scripts/test-visites.mjs` fait de même (PHP, MySQL et Chrome sur l'ordinateur). Voir [documentation/visites.md](documentation/visites.md#lessai-automatique).

Les commandes `images`, `affiches` et `video` lisent les originaux dans `_photos-sources/` (photos et affiches), un dossier exclu de git et jamais mis en ligne : il faut l'avoir sur l'ordinateur. `identite` lit le logo officiel dans `ressources/` et la photo du pasteur dans le dossier du site principal (par défaut le dossier voisin `../evh_site`, sinon la variable `EVH_SITE`).

## Configuration

Un seul réglage, dans `.env` (voir `.env.example`) :

| Variable | Rôle |
| --- | --- |
| `PUBLIC_PAYPAL_CLIENT_ID` | Identifiant **public** du compte PayPal Business de l'église, le même que sur le site principal. Vide : la page de don affiche seulement les autres façons de donner. |

Le fichier `.env` n'est jamais versionné. Le serveur a aussi sa propre configuration privée, pour l'envoi des témoignages, le covoiturage et la page des chiffres des visites : voir [la mise en ligne](documentation/mise-en-ligne.md) et [le covoiturage](documentation/covoiturage.md#configuration).

## Organisation du code

```
├── public/                  copié tel quel dans le site
│   ├── .htaccess            adresses sans .html, https, page 404, cache
│   ├── api/temoignage.php   réception des témoignages (envoi par courriel)
│   ├── api/covoiturage.php  covoiturage (logique dans api/_covoiturage/, fermé au web)
│   ├── api/visite.php       mesure des visites, et api/visites.php, la page privée des chiffres
│   ├── data/photos.json     lien de l'album photo, modifiable sans rebuild
│   ├── img/                 photos, logo, image de partage
│   └── video/               louange de l'ouverture et vidéo « Une nuit de joie » (en largeur et en hauteur)
├── ressources/              fichiers d'origine (logo officiel de la soirée), jamais mis en ligne tels quels
├── scripts/                 outils de préparation (images, identité, vidéo, carte, contrôle du texte) et essais du covoiturage et des visites
├── server/                  schéma de la base du covoiturage (à importer une fois)
├── src/
│   ├── components/          en-tête, pied de page, lampe, tissus, carte, compte à rebours...
│   ├── data/                tout le contenu modifiable : soirée, pages, FAQ, accès, versets
│   ├── layouts/Page.astro   gabarit commun : référencement, phase de la soirée, icônes
│   ├── pages/               une page par fichier, plus le sitemap et le fichier d'agenda
│   ├── scripts/             comportements côté navigateur (dons, invitation, verset, covoiturage...)
│   └── styles/              couleurs, typographies, mise en page commune (global.css), covoiturage
└── documentation/           guides détaillés
```

Le site est construit avec [Astro](https://astro.build) en sortie **statique**, avec du CSS et du JavaScript simples, sans framework côté navigateur. Quelques petits scripts PHP seulement : l'envoi des témoignages, le covoiturage, et la mesure des visites (ces deux derniers gardent leurs données dans la base MySQL du site principal).

## Modifier le contenu

Presque tout se change dans `src/data/` :

| Pour changer... | Fichier |
| --- | --- |
| La date, l'heure, l'adresse, le téléphone, les liens, les couleurs de la tenue | `src/data/event.js` |
| Le nom des pages dans les menus | `src/data/pages.js` |
| Les questions fréquentes | `src/data/faq.js` |
| Le stationnement, l'autobus, les horaires de la STS | `src/data/acces.js` |
| La liste des versets | `src/data/versets.js` |
| Les témoignages publiés (avec accord écrit seulement) | `src/data/temoignages.js` |
| Le lien de l'album photo | `public/data/photos.json` |
| Les heures de départ, les retours et les lieux suggérés du covoiturage | `src/data/covoiturage.js` (et `Validateur.php` : voir [covoiturage.md](documentation/covoiturage.md#changer-une-date-une-heure-ou-une-limite)) |

Le guide complet est dans [documentation/contenu.md](documentation/contenu.md).

## Mise en ligne

Le site est hébergé chez Hostinger, dans le dossier `public_html/nuitdegloire` du compte de l'église, servi par le sous-domaine `nuitdegloire.vasesdhonneurchicoutimi.org`.

```bash
npm run check-text
npm run build
# puis envoyer le CONTENU de dist/ dans public_html/nuitdegloire
```

Les étapes détaillées, la configuration du serveur et la liste de vérification sont dans [documentation/mise-en-ligne.md](documentation/mise-en-ligne.md). Ce dépôt ne contient aucune adresse de serveur ni aucun identifiant.

## Nos principes

- **Des mots humains.** On tutoie, on écrit simplement, comme on parle à l'accueil le dimanche. Pas d'emoji, pas de tiret long, pas de flèche : `npm run check-text` le vérifie avant chaque mise en ligne.
- **Rien d'inventé.** Aucun témoignage, aucune citation, aucun chiffre qui ne vienne de l'église. Les versets suivent la Louis Segond.
- **Accessible.** Navigation au clavier, contrastes suffisants, textes alternatifs, et respect du réglage « réduire les animations » : les vidéos restent alors des images fixes, et chacune se met en pause d'un clic.
- **Léger.** Pages statiques, images WebP à la bonne taille, polices réduites aux caractères utiles, vidéos chargées seulement après la page ou quand on arrive dessus, et plus petites sur téléphone.
- **Respect de la vie privée.** Le site ne dépose aucun cookie (seul PayPal intervient, sur la page de don) et n'utilise aucun outil de mesure extérieur. Il compte lui-même ses visites, en totaux par jour, sans adresse IP ni identifiant, et respecte « Ne pas me suivre » ([visites.md](documentation/visites.md)). Le navigateur garde seulement, sur l'appareil, le prénom de la personne qui invite, les versets déjà tirés et la date de la dernière visite comptée. Le covoiturage n'affiche jamais un courriel ou un téléphone en public, et efface tout le 15 janvier 2027.

## Documentation détaillée

- [Modifier le contenu](documentation/contenu.md) : les fichiers à toucher, les phases de la soirée, les règles d'écriture.
- [Fonctionnement](documentation/fonctionnement.md) : comment chaque partie du site marche (dons, témoignages, covoiturage, invitation, verset, vidéo, référencement).
- [Covoiturage](documentation/covoiturage.md) : le parcours de chacun, les données gardées puis effacées, la configuration, la mise en ligne, l'essai automatique.
- [Mesure des visites](documentation/visites.md) : ce qui est compté et ce qui ne l'est pas, la page privée des chiffres et sa clé, l'essai automatique.
- [Identité visuelle](documentation/identite-visuelle.md) : couleurs, typographies, logo, images et vidéo.
- [Mise en ligne](documentation/mise-en-ligne.md) : construire, envoyer, configurer le serveur, vérifier.

## Crédits et droits

- Textes, photos et logo : Église Vases d'Honneur Chicoutimi.
- Les images d'ambiance (les lampes d'argile, l'idée de tenue posée sur la table, les quatre idées de tenues portées et l'espace des enfants) sont générées par IA avec Figma, et le plan de louange du haut de l'accueil avec Veo 3.1. Les personnes qu'on y voit n'existent pas.
- Polices : Gloock, Newsreader et Waiting for the Sunrise, sous licence SIL Open Font License, via [Fontsource](https://fontsource.org).
- Carte : données © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), licence ODbL.
- Versets : Bible Louis Segond 1910.

© 2026 Église Vases d'Honneur Chicoutimi. Tous droits réservés sur les textes, les photos et le logo.
