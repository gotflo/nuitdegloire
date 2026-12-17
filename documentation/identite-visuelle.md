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
- **Logos à plat** (`ressources/logos/logo-nuit-de-gloire-plat-blanc.png`, `-couleur`, `-noir`, `-or`) : le logo officiel sans relief, en une seule couleur, à fond transparent. Le site ne s'en sert pas pour l'instant ; ils sont là pour les impressions, les fonds clairs ou un usage en une couleur. Le logo brillant reçu avec eux est identique, octet pour octet, à `ressources/logo-nuit-de-gloire-officiel.png`.

Tout cela se refait avec `npm run identite`.

## Les affiches

Les affiches officielles de la soirée (feux d'artifice, horloge et la tenue terracotta, champagne et or). Trois sont en ligne, une par usage :

| Affiche | Original (dans `_photos-sources/affiches/`) | En ligne (`public/img/affiches/`) |
| --- | --- | --- |
| En portrait, avec l'heure (à partir de 21 h), l'Apôtre Mohammed Sanogo et le pasteur Abraham Andebi, pour un groupe de discussion | `affiche-portrait.jpg`, 1007 x 1600, reçue par WhatsApp le 14 décembre 2026 | `affiche-portrait.jpg`, vignettes `-360` et `-720` |
| Verticale, pour un statut | `affiche-9x16.png`, 941 x 1672 | `affiche-verticale.jpg`, vignettes `-420` et `-941` |
| Carrée « Save the date », pour une publication | `affiche-carre.png`, 1254 x 1254 | `affiche-carree.jpg`, vignettes `-480` et `-960` |

Deux autres affiches reçues ne sont pas en ligne :

- l'horizontale (`affiche-16x9.png`, 1672 x 941) dit « Dressing code » là où les autres disent « Dress code » ;
- la carrée avec l'adresse de l'église (`affiche-chicoutimi.png`) porte le titre « Nuit de Gloine ».

Si une version corrigée arrive, l'ajouter au tableau `affiches` de `scripts/affiches.mjs` et de `src/pages/inviter.astro`, sous un nom nouveau, et revoir la grille de la section. Elle est faite pour ces trois affiches : sur une rangée, la largeur de chaque colonne suit la forme de son affiche, pour qu'elles aient toutes la même hauteur ; sur téléphone, les deux affiches en hauteur côte à côte et la carrée dessous.

`npm run affiches` en tire :

- le fichier à télécharger, en JPEG pleine taille (environ 650 Ko, dix fois moins que le PNG, sans différence visible). L'affiche en portrait, arrivée déjà en JPEG, est copiée telle quelle : la compresser une seconde fois la rendrait moins nette ;
- deux vignettes WebP pour la section « Une affiche à partager » de la page Inviter quelqu'un (`/inviter#affiches`, tableau `affiches` en haut de `src/pages/inviter.astro`). Leurs largeurs suivent la place réelle de chaque affiche dans la grille, écrans haute définition compris. L'accueil y renvoie depuis « Une lampe en allume une autre » ;
- l'**image de partage** (`public/img/partage-nuit-de-gloire-v4.jpg`, 1200 x 630) : l'affiche carrée « Save the date » entière au centre, sur la même affiche floutée et assombrie pour remplir les côtés. C'est elle qui s'affiche quand un lien est partagé sur Facebook, Messenger, WhatsApp ou par texto.

Les originaux ne sont jamais déposés dans `public/` ni dans git. Si une affiche change, la remplacer dans `_photos-sources/affiches/`, changer son nom en ligne (règle du CDN, voir [mise-en-ligne.md](mise-en-ligne.md#remplacer-une-image-ou-une-vidéo--changer-son-nom)) et relancer la commande.

- **Courriels du covoiturage** : bandeau `public/img/courriel/entete-nuit-de-gloire.jpg` (le logo officiel sur la nuit, avec une lueur dorée) et petit trait `trait.png`, tirés du logo officiel par `npm run courriel-images`. Voir `documentation/covoiturage.md`.

## Photos

Les photos sont celles de nos cultes : jamais de photos de banque d'images. Les originaux (3888 x 2592, série `IMG_...`) sont rangés dans `_photos-sources/photos/` de ce dossier. Ce dossier est exclu de git et n'est jamais mis en ligne : on ne dépose jamais un original dans `public/`, sinon il partirait en ligne à plusieurs Mo pièce. Les photos sont préparées par `npm run images` (WebP, plusieurs tailles selon le cadre). Chaque photo a un texte alternatif qui dit ce qu'on voit.

Pour qu'une photo reste nette, elle ne doit jamais être agrandie à l'écran. Deux règles en découlent :

- toujours partir des originaux, jamais d'une image déjà réduite ou d'une capture ;
- si le cadre n'a pas la forme de la photo (un cadre en hauteur pour une photo en largeur), découper la photo dans l'original avec une `zone` dans `scripts/images.mjs`, au lieu de laisser le navigateur la rogner et l'agrandir.

Où sont les photos :

| Cadre | Fichiers | Original |
| --- | --- | --- |
| « Une famille qui veille » (accueil, photo entière en 3:2), « la main sur le cœur, pour dire merci à Dieu » | `priere-main-coeur-v2-640/1152.webp` | `wa-0.jpg` |
| « on loue » (bande de la Traversée, 4:3) | `culte-louange-v3-480/720.webp` | `22.jpg` |
| « on prie » | `culte-priere-v4-480/720.webp` | `wa-7.jpg` |
| « on se réjouit » | `culte-joie-v3-480/720.webp` | `26.jpg` |
| « les accolades, comme en famille » (sous le fil de la soirée, 16:9) | `retrouvailles-accolade-640/960.webp` | `20.jpg` |
| « et les photos entre amies » (à côté, 4:5) | `retrouvailles-amies-480/648.webp` | `17.jpg` |
| « et la joie qui fait danser » (4:3) | `retrouvailles-danse-480/720.webp` | `wa-10.jpg` |
| « l'agapè, autour de la même table » (4:3) | `retrouvailles-agape-480/720.webp` | `wa-4.jpg` |
| « tout le monde sur la photo » (32:15, pour finir) | `retrouvailles-groupe-640/1152.webp` | `wa-1.jpg` |
| Album photo, « chacun garde son souvenir » (32:15) | `album-danse-telephones-640/1152.webp` | `wa-9.jpg` |
| Témoignages, « la tête inclinée, le cœur reconnaissant » (16:9) | `temoignage-tete-inclinee-640/960.webp` | `25.jpg` |
| Faire un don, « la louange que ton don fait vivre » (32:15) | `don-salle-louange-640/1152.webp` | `wa-3.jpg` |

Le tableau `cultes` en haut de `src/pages/index.astro` porte les légendes et les textes alternatifs de la bande.

Le décor de la salle sur ces photos est bleu et blanc, avec parfois des projecteurs violets. `scripts/images.mjs` les réchauffe légèrement (un peu plus de rouge, un peu moins de bleu) pour qu'elles s'accordent au terracotta et à l'or, puis le site ajoute son propre filtre (`.photo img`). Les photos choisies par l'église (numérotées et `wa-`) gardent leurs couleurs d'origine.

À la demande de l'église, la vidéo « Une nuit de joie » reprend les photos choisies (la louange, la prière, la danse, l'accolade, l'agapè, le groupe), en mouvement. Chaque photo reçue sert au moins une fois sur le site ; le prédicateur en violet apparaît sur deux photos, une seule est gardée (dans la vidéo).

Les photos numérotées (`1.jpg` à `36.jpg`) portent, incrustée en bas, la bande d'affiche d'autres soirées (« Contemplation & Célébration 04 JAN », « La Nuit de la Traversée 2025 »). Seules celles choisies par l'église servent (`17`, `20`, `22`, `25`, `26`, et les images reçues par WhatsApp rangées sous les noms `wa-0.jpg` à `wa-10.jpg`) : `scripts/images.mjs` n'en garde que le haut, au-dessus de la bande et de ses paillettes. Une seule exception, à la demande de l'église : la photo de la main sur le cœur (`wa-0.jpg`) est montrée entière, avec sa bande, sans recadrage ni voile sombre en bas. Ce sont de petits fichiers (1152 x 768, ou 648 x 971) : ils sont gardés à leur pleine taille avec une compression douce, et le site les affiche à une taille qui reste nette sur les écrans très nets (bande de trois photos, cinq photos de taille modeste sous le fil). Si les originaux de l'appareil photo arrivent, il suffit de les ranger dans `_photos-sources/photos/`, de changer `src` et `zone` dans le script, d'ajouter des largeurs et de renommer les fichiers (numéro de version suivant).

Les images d'ambiance font exception. Elles sont générées par IA avec Figma, dans le fichier « Nuit de Gloire 26-27, visuels » :

- la rangée de lampes d'argile allumées (accueil, « Inviter quelqu'un ») : `public/img/lampes-allumees-*.webp` ;
- l'idée de tenue posée sur une table (Bon à savoir, à côté de la liste) : `public/img/tenue-terracotta-champagne-*.webp` ;
- quatre idées de tenues portées, sous « Habillés d'argile et de lumière » sur l'accueil (un couple, trois amies, une famille, deux hommes) : `public/img/tenue-couple-*.webp`, `tenue-amies`, `tenue-famille`, `tenue-freres` ;
- l'espace préparé pour les enfants (accueil, « Une place rien que pour eux ») : `public/img/espace-enfants-*.webp`.

Les personnes de ces images n'existent pas. Le site ne les présente jamais comme des membres de l'église, et n'affiche aucune mention sur la façon dont elles ont été faites. Les légendes et les textes alternatifs sont dans le tableau `idees` en haut de `src/pages/index.astro`.

## La louange de l'ouverture

En haut de l'accueil, derrière le logo officiel : une assemblée en tenues or, champagne et terracotta, les mains levées vers les lumières, au ralenti. Une boucle de 14 secondes, sans son.

Le plan d'origine (8 secondes, 1920 x 1080) a été généré avec Veo 3.1 : l'église n'avait pas encore d'extrait filmé. Les personnes qu'on y voit n'existent pas, et le site ne les présente jamais comme des membres de l'église. Il est rangé dans `_photos-sources/videos/louange-01.mp4`, hors de git. Le jour où l'église aura de vrais extraits filmés aux cultes, ils prendront sa place.

`scripts/video-louange.mjs` en fait la boucle :

- **La boucle** : le plan est joué à l'endroit puis à l'envers, la caméra avance puis recule, et la fin rejoint le début sans saut. La première seconde, où un bras passe vite devant la caméra, est laissée de côté. La boucle commence sur les visages qui chantent, qui servent aussi d'image fixe.
- **L'étalonnage « nuit »** : plus sombre et plus profond que le plan d'origine, les oranges un peu moins saturés, les hautes lumières sur le champagne, les noirs vers le brun de la nuit du site, les ombres chaudes pour garder aux peaux leur couleur. Essayé contre l'or chaud d'origine et un virage terracotta et champagne : c'est lui qui garde le texte le plus lisible et le logo le plus net.
- **Un léger débruitage** retire le grain du plan, qui pèse lourd sans se voir derrière le voile.
- **Le texte reste lisible** (dans `src/pages/index.astro`) sans boîte derrière lui : un voile léger, une ellipse sombre qui suit le bloc de texte, un halo doux couleur de nuit autour des lettres, le sur-titre en or vif et le bouton secondaire en verre. Chaque texte passe le contraste AA, même à l'instant le plus clair de la boucle.

Deux versions, chacune avec son image fixe :

- en largeur, 1920 x 1080, pour les écrans en largeur : `public/video/nuit-de-gloire-louange-v1-1080.mp4` (5,1 Mo), image fixe `public/img/louange-poster-v1.webp` (101 Ko) ;
- en hauteur, 720 x 1280, pour les écrans tenus droits (téléphones, tablettes en hauteur) : `public/video/nuit-de-gloire-louange-v1-portrait.mp4` (2,8 Mo), image fixe `public/img/louange-poster-portrait-v1.webp` (54 Ko). Elle est recadrée dans le plan en largeur, sur les mains levées puis sur la femme qui chante.

Elle se refait avec `npm run video-louange` (il faut ffmpeg, environ 15 secondes). Pour changer l'étalonnage, modifier `TEINTE` au début du script, puis refaire la vidéo sous un nouveau numéro de version (`-v2`), et changer les noms dans `src/pages/index.astro`.

## La vidéo « Une nuit de joie »

Une boucle de 24 secondes, sans son, faite de douze photos choisies par l'église : un chantre qui chante à pleine voix, l'assemblée qui danse, un chantre qui lève les mains, le prédicateur et le chœur, une sœur qui prie les bras ouverts, des jeunes qui dansent, le chœur qui danse sur l'estrade, trois frères qui dansent, l'accolade, l'agapè, trois amies devant les ballons, tout le groupe sur la photo. La vidéo ne se charge qu'à l'arrivée sur sa section. Ce sont de petits fichiers : chaque plan est pris au-dessus de la bande d'affiche puis agrandi avec soin (zoom du mouvement limité à 8 %, légère netteté). Avec les originaux de l'appareil photo, il suffira de changer les fichiers et les zones dans le script. Chaque photo bouge lentement (zoom ou glissement), les plans s'enchaînent en fondu, avec une teinte légèrement chaude qui rejoint le terracotta. La fin se fond dans le début : la boucle tourne sans passage au noir.

Deux versions :

- en largeur, 1920 x 1080, pour les ordinateurs et les tablettes : `public/video/nuit-de-gloire-joie-v8-1080.mp4`, image fixe `public/img/joie-poster-v8.webp` ;
- en hauteur, 1080 x 1920, pour les téléphones (écran de 700 pixels de large ou moins) : `public/video/nuit-de-gloire-joie-v8-portrait.mp4`, image fixe `public/img/joie-poster-portrait-v8.webp`. Sur un écran en hauteur, la version en largeur ne montrerait que son tiers central, agrandi ; chaque photo a donc aussi son cadrage en hauteur, centré sur les visages.

Sur téléphone, le voile sous le titre est plus dense pour que le texte reste lisible sur les plans clairs.

Elle se refait avec `npm run video` (il faut ffmpeg). Les photos utilisées et leurs mouvements sont listés au début de `scripts/video-joie.mjs`. Pour en changer une, modifier la liste et relancer la commande.

## Les éléments dessinés

- **La lampe d'argile** (`Lampe.astro`) : l'image de la soirée, tirée de la parabole des dix vierges (Matthieu 25). Sa flamme vacille doucement.
- **Les tissus** (`Tissus.astro`) : les trois couleurs de la tenue présentées comme des échantillons de tissu épinglés.
- **Les traits à la main** (`TraitMain.astro`) : soulignements et séparateurs qui se dessinent à l'apparition.
- **La règle de la veillée** (`Veille.astro`) : sur grand écran, une petite flamme descend de 21 h à 1 h pendant la lecture.

## Le ton

On écrit comme on accueille quelqu'un à la porte : on tutoie, on fait des phrases simples, on parle de choses concrètes (les manteaux, le froid, le stationnement). Les règles précises sont dans [contenu.md](contenu.md#règles-décriture).
