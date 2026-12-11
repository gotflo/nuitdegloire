# Identité visuelle

La Nuit de Gloire a sa propre ambiance, celle d'une veillée : la nuit, l'argile, la lumière d'une lampe. Mais c'est bien l'Église Vases d'Honneur Chicoutimi qui invite. Son logo, sa devise, son pasteur et sa salle de la rue Racine sont présents sur chaque page.

## Couleurs

Elles viennent de l'affiche « Couleurs de la Traversée 26-27 » (le code vestimentaire de la saison) et de la nuit du 31 décembre. Toutes sont définies au début de `src/styles/global.css`.

| Nom | Code | Usage |
| --- | --- | --- |
| Nuit | `#29170f` | fond principal, la nuit (un brun très sombre, éclairci en décembre 2026 : c'était `#160c08`) |
| Nuit 2 / Nuit 3 | `#331e14` / `#3e2419` | sections sombres alternées |
| Terracotta | `#c05c33` | la couleur de la saison : argile, lampes, vases de terre |
| Terracotta foncé | `#9a4526` | textes et repères sur fond clair |
| Champagne | `#e6cfa3` | texte sur fond sombre |
| Papier | `#f3e8d4` | sections claires, avec un grain de papier |
| Encre | `#2a1810` | texte sur fond clair |
| Or / Or vif | `#d8b23f` / `#f2cf63` | lumière, boutons principaux, écriture à la main |

Le code vestimentaire affiché aux invités (terracotta `#C05C33`, champagne `#E6CFA3`, or `#E9D576`) est dans `src/data/event.js`.

## Typographies

| Rôle | Police | Pourquoi |
| --- | --- | --- |
| Titres | **Gloock** | une capitale ancienne, solennelle sans être froide |
| Texte | **Newsreader** (variable) | très lisible, chaleureuse, avec de vraies italiques |
| Notes manuscrites | **Waiting for the Sunrise** | des mots écrits à la main, comme sur une carte d'invitation |

Les trois sont servies par le site lui-même (Fontsource), sans appel à Google Fonts. La police manuscrite n'a pas d'apostrophe lisible : le CSS la prend dans Newsreader (`unicode-range`).

## Le logo et ce qui l'accompagne

- **Logo officiel de la Nuit de Gloire** : l'horloge qui approche minuit, les feux d'artifice, « Nuit de Gloire » en argent et en or, le bandeau « 31 décembre », « La Traversée des Églises VH » et « 26-27 ». Le fichier d'origine, à fond transparent, est gardé dans `ressources/logo-nuit-de-gloire-officiel.png` (il n'est pas mis en ligne tel quel). `npm run identite` en tire :
  - le logo complet (`public/img/logo-nuit-de-gloire-640.webp`, `-960`, `-1280`) : le titre de l'accueil, l'aperçu et l'image de l'invitation ;
  - la partie haute seule, l'horloge et « Nuit de Gloire » (`logo-nuit-de-gloire-mot-260.webp`, `-520`) : l'en-tête de toutes les pages, à côté du VH.

  Le logo est fait pour un fond sombre : l'argent de « Nuit de » disparaîtrait sur le papier clair. Il garde sa transparence, parce que le fond du site n'est jamais uni.
- **Logo VH or** (`public/img/vh-or.png`) : découpé dans le logo officiel de l'église. Il est dans l'en-tête, le menu, le pied de page et la section « Chez nous ».
- **Icônes** : `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, et le manifeste `site.webmanifest`. Elles restent sur le VH doré : réduite à 16 ou 32 pixels, l'horloge du logo officiel n'est plus reconnaissable.
- **Image de partage** (`public/img/partage-nuit-de-gloire-v2.jpg`, 1200 x 630) : le logo officiel au centre, puis la date, l'heure, l'entrée libre, l'église et l'adresse. C'est elle qui s'affiche quand un lien est partagé sur Facebook, Messenger, WhatsApp ou par texto.

Tout se refait avec `npm run identite` (il faut Chrome ou Edge installé).

- **Courriels du covoiturage** : bandeau `public/img/courriel/entete-nuit-de-gloire.jpg` (le logo officiel sur la nuit, avec une lueur dorée) et petit trait `trait.png`, tirés du logo officiel par `npm run courriel-images`. Voir `documentation/covoiturage.md`.

## Photos

Les photos sont celles de nos cultes, prises dans notre salle : jamais de photos de banque d'images. Elles sont préparées par `npm run images` (WebP en 640, 1200 et 1800 pixels de large) à partir des originaux du site principal. Chaque photo a un texte alternatif qui dit ce qu'on voit.

Pour qu'une photo reste nette, elle ne doit jamais être agrandie à l'écran. Deux règles en découlent :

- toujours partir des originaux (6000 pixels, ou 5328 et 4272 pour les photos de décembre 2026), jamais d'une image déjà réduite ou d'une capture ;
- si le cadre n'a pas la forme de la photo (l'arche de l'accueil est en hauteur, la photo en largeur), découper la photo dans l'original avec une `zone` dans `scripts/images.mjs`, au lieu de laisser le navigateur la rogner et l'agrandir.

Les photos de décembre 2026 (série `P114...` et `P115...`) servent à la bande « on loue, on prie, on se réjouit » de la Traversée (`public/img/culte-louange-*.webp`, `culte-priere`, `culte-joie`, tableau `cultes` en haut de `src/pages/index.astro`) et à la vidéo. Leurs originaux, comme les autres, restent dans `_photos-sources` du site principal : on ne les dépose jamais dans `public/`, sinon ils partiraient en ligne à 10 Mo pièce.

Les images d'ambiance font exception. Elles sont générées par IA avec Figma, dans le fichier « Nuit de Gloire 26-27, visuels » :

- la rangée de lampes d'argile allumées (accueil, « Inviter quelqu'un ») : `public/img/lampes-allumees-*.webp` ;
- l'idée de tenue posée sur une table (Bon à savoir, à côté de la liste) : `public/img/tenue-terracotta-champagne-*.webp` ;
- quatre idées de tenues portées, sous « Habillés d'argile et de lumière » sur l'accueil (un couple, trois amies, une famille, deux hommes) : `public/img/tenue-couple-*.webp`, `tenue-amies`, `tenue-famille`, `tenue-freres` ;
- l'espace préparé pour les enfants (accueil, « Une place rien que pour eux ») : `public/img/espace-enfants-*.webp`.

Les personnes de ces images n'existent pas. Le site ne les présente jamais comme des membres de l'église, et n'affiche aucune mention sur la façon dont elles ont été faites. Les légendes et les textes alternatifs sont dans le tableau `idees` en haut de `src/pages/index.astro`.

## La vidéo « Une nuit de joie »

Une boucle de 13 secondes, sans son, faite de six photos de nos cultes : l'assemblée qui chante, des frères et sœurs qui dansent, toute une rangée qui danse, un frère les bras ouverts sur l'estrade (ces quatre photos datent de décembre 2026), puis l'assemblée qui chante et des mains levées. Chaque photo bouge lentement (zoom ou glissement), les plans s'enchaînent en fondu, avec une teinte légèrement chaude qui rejoint le terracotta.

Elle se refait avec `npm run video` (il faut ffmpeg). Les photos utilisées et leurs mouvements sont listés au début de `scripts/video-joie.mjs`. Pour en changer une, modifier la liste et relancer la commande.

## Les éléments dessinés

- **La lampe d'argile** (`Lampe.astro`) : l'image de la soirée, tirée de la parabole des dix vierges (Matthieu 25). Sa flamme vacille doucement.
- **Les tissus** (`Tissus.astro`) : les trois couleurs de la tenue présentées comme des échantillons de tissu épinglés.
- **Les traits à la main** (`TraitMain.astro`) : soulignements et séparateurs qui se dessinent à l'apparition.
- **La règle de la veillée** (`Veille.astro`) : sur grand écran, une petite flamme descend de 21 h à 1 h pendant la lecture.

## Le ton

On écrit comme on accueille quelqu'un à la porte : on tutoie, on fait des phrases simples, on parle de choses concrètes (les manteaux, le froid, le stationnement). Les règles précises sont dans [contenu.md](contenu.md#règles-décriture).
