# Identité visuelle

La Nuit de Gloire a sa propre ambiance, celle d'une veillée : la nuit, l'argile, la lumière d'une lampe. Mais c'est bien l'Église Vases d'Honneur Chicoutimi qui invite. Son logo, sa devise, son pasteur et sa salle de la rue Racine sont présents sur chaque page.

## Couleurs

Elles viennent de l'affiche « Couleurs de la Traversée 26-27 » (le code vestimentaire de la saison) et de la nuit du 31 décembre. Toutes sont définies au début de `src/styles/global.css`.

| Nom | Code | Usage |
| --- | --- | --- |
| Nuit | `#160c08` | fond principal, la nuit |
| Nuit 2 / Nuit 3 | `#1f120c` / `#2b1911` | sections sombres alternées |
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

- **Logo VH or** (`public/img/vh-or.png`) : découpé dans le logo officiel de l'église. Il est dans l'en-tête, le menu, le pied de page et la section « Chez nous ».
- **Icônes** : `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, et le manifeste `site.webmanifest`.
- **Image de partage** (`public/img/partage-nuit-de-gloire.jpg`, 1200 x 630) : la lampe allumée, le titre, la date, l'adresse et Matthieu 25:6. C'est elle qui s'affiche quand un lien est partagé sur Facebook, Messenger, WhatsApp ou par texto.

Tout se refait avec `npm run identite` (il faut Chrome ou Edge installé).

## Photos

Les photos sont celles de nos cultes, prises dans notre salle : jamais de photos de banque d'images. Elles sont préparées par `npm run images` (WebP en 640, 1200 et 1800 pixels de large) à partir des originaux du site principal. Chaque photo a un texte alternatif qui dit ce qu'on voit.

Deux images d'ambiance font exception : la rangée de lampes d'argile allumées (accueil, « Inviter quelqu'un ») et l'idée de tenue terracotta et champagne (Bon à savoir, à côté de la liste). Elles sont générées par IA avec Figma, dans le fichier « Nuit de Gloire 26-27, visuels ». Elles ne montrent volontairement aucun visage, pour ne jamais faire passer une personne inventée pour un membre de l'église. Fichiers : `public/img/lampes-allumees-*.webp` et `public/img/tenue-terracotta-champagne-*.webp`.

## La vidéo « Une nuit de joie »

Une boucle de 11 secondes, sans son, faite de cinq photos de nos cultes : des mains levées, des sourires, l'équipe de louange, une fête des femmes, un moment d'adoration. Chaque photo bouge lentement (zoom ou glissement), les plans s'enchaînent en fondu, avec une teinte légèrement chaude qui rejoint le terracotta.

Elle se refait avec `npm run video` (il faut ffmpeg). Les photos utilisées et leurs mouvements sont listés au début de `scripts/video-joie.mjs`. Pour en changer une, modifier la liste et relancer la commande.

## Les éléments dessinés

- **La lampe d'argile** (`Lampe.astro`) : l'image de la soirée, tirée de la parabole des dix vierges (Matthieu 25). Sa flamme vacille doucement.
- **Les tissus** (`Tissus.astro`) : les trois couleurs de la tenue présentées comme des échantillons de tissu épinglés.
- **Les traits à la main** (`TraitMain.astro`) : soulignements et séparateurs qui se dessinent à l'apparition.
- **La règle de la veillée** (`Veille.astro`) : sur grand écran, une petite flamme descend de 21 h à 1 h pendant la lecture.

## Le ton

On écrit comme on accueille quelqu'un à la porte : on tutoie, on fait des phrases simples, on parle de choses concrètes (les manteaux, le froid, le stationnement). Les règles précises sont dans [contenu.md](contenu.md#règles-décriture).
