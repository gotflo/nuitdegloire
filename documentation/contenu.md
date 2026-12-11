# Modifier le contenu

Ce guide explique où changer chaque information du site, et comment vérifier avant de mettre en ligne.

## La règle d'or

Une information ne s'écrit qu'à un seul endroit. Les pages vont la chercher dans `src/data/`. Changer l'heure dans `event.js` la change partout : accueil, Bon à savoir, agenda, référencement Google, image de partage.

Après chaque modification :

```bash
npm run dev          # regarder le résultat
npm run check-text   # contrôler l'écriture
npm run build        # construire, puis mettre en ligne
```

## Où changer quoi

### La soirée : `src/data/event.js`

| Champ | Contenu |
| --- | --- |
| `start` | Début de la soirée, avec le fuseau de Chicoutimi : `2026-12-31T21:00:00-05:00` |
| `after` | Moment où le site passe en mode « après la soirée » : `2027-01-01T04:00:00-05:00` |
| `dateLabel`, `timeLabel`, `doorsLabel`, `entry` | Les formulations affichées |
| `place` | Adresse complète et coordonnées GPS de la salle |
| `phone`, `email`, `links` | Contact, réseaux sociaux, liens de navigation (Google Maps, Apple Plans, Waze) |
| `pastor`, `pastorRole`, `tagline`, `semaine` | L'église : pasteur, devise, horaires de la semaine |
| `dressCode` | Les couleurs de la tenue, avec leur code hexadécimal |

L'heure de fin dans les agendas se règle dans `src/data/calendar.js`, et dans `src/data/seo.js` (`endDate`) pour Google.

### Les noms des pages : `src/data/pages.js`

Chaque page a un `label` (nom dans les menus), une `note` (petite ligne manuscrite) et un `resume` (phrase du sommaire). Ne pas changer `href` : les adresses sont déjà connues de Google et des personnes qui les ont partagées.

### Les questions fréquentes : `src/data/faq.js`

Chaque question a un `q` et une réponse, soit en `texte` simple, soit en `html` quand elle contient un lien. Les réponses servent aussi au référencement (données FAQ pour Google).

### L'accès : `src/data/acces.js`

Stationnement, autobus de la STS (avec les horaires des fêtes), covoiturage. Les horaires de la STS changent chaque année : vérifier les liens en décembre.

### Le covoiturage : `src/data/covoiturage.js`

Les heures de départ proposées, les heures de retour, le nombre de places et les lieux suggérés. Le serveur vérifie les mêmes valeurs dans `public/api/_covoiturage/Validateur.php` : un changement se fait aux deux endroits (voir [covoiturage.md](covoiturage.md#changer-une-date-une-heure-ou-une-limite)). La liste des lieux suggérés, elle, peut changer seule.

### Les versets : `src/data/versets.js`

Texte de la Bible Louis Segond 1910, avec sa référence. Avant d'en ajouter un, vérifier le texte mot pour mot dans une source fiable. Chaque personne reçoit un verset au hasard dans cette liste. Son appareil le garde en mémoire, et le même prénom retrouve le même verset.

### Les témoignages publiés : `src/data/temoignages.js`

La liste est vide au départ. On n'y ajoute un témoignage qu'avec l'**accord écrit** de la personne, sans rien inventer ni reformuler sans son accord :

```js
{ prenom: 'Marie', ville: 'Chicoutimi', texte: '...', mois: 'janvier 2027' }
```

### L'album photo : `public/data/photos.json`

Ce fichier est lu par la page Album photo au moment où on l'ouvre. Il se change **directement sur le serveur**, sans reconstruire le site :

```json
{
  "url": "https://drive.google.com/...",
  "label": "Ouvrir l'album sur Google Drive",
  "note": "Les photos de la soirée, triées par moment."
}
```

Tant que `url` est vide (ou ne commence pas par `https://`), la page explique que l'album arrive après la soirée.

### Les textes des pages

Les textes propres à une page sont dans `src/pages/<page>.astro`. Les blocs communs sont dans `src/components/` : `Entete.astro` (menu), `Pied.astro` (pied de page).

### Les photos

Les originaux sont dans `_photos-sources/photos/` (exclu de git, jamais en ligne). La liste, le recadrage et les tailles sont dans `scripts/images.mjs`. Ensuite : `npm run images`. Les affiches se préparent de la même façon avec `npm run affiches` (voir [identite-visuelle.md](identite-visuelle.md#les-affiches)).

## Les trois moments de la soirée

Le site sait où on en est par rapport à la soirée et l'écrit sur la page : `<html data-phase="avant">`, `pendant` ou `apres`.

| Phase | Quand | Ce qui change |
| --- | --- | --- |
| `avant` | jusqu'au 31 décembre, 21 h | invitation, compte à rebours, bouton « Inviter quelqu'un » |
| `pendant` | du 31 à 21 h au 1er janvier, 4 h | « C'est ce soir », bouton vers l'itinéraire, verset à découvrir après minuit |
| `apres` | à partir du 1er janvier, 4 h | remerciements, bandeau vers l'album, bouton « Album photo », témoignages |

Dans le HTML, quatre classes montrent ou cachent un élément selon la phase :

- `only-avant`, `only-pendant`, `only-apres` : visible seulement pendant cette phase ;
- `hide-apres` : caché après la soirée.

Il ne faut jamais mettre deux classes `only-...` sur le même élément : il ne s'afficherait plus jamais. Pour un élément visible avant et pendant, on utilise `hide-apres`.

Pour prévisualiser une phase : `?phase=pendant` à la fin de l'adresse.

## Règles d'écriture

Le site doit sonner comme une personne de l'église qui parle, pas comme une brochure.

- On tutoie, avec des phrases courtes et concrètes.
- Pas d'emoji, pas de tiret long (cadratin ou demi-cadratin), pas de flèche, pas de symbole décoratif, pas de points de suspension en un seul caractère.
- L'apostrophe est droite (`'`), jamais courbe. Les guillemets sont français : « comme ceci ».
- Les nombres et les heures à la française : `21 h`, `8 h 30`, `1 $`.
- Aucune information inventée : un détail non confirmé par l'équipe (heure de fin, diffusion en direct...) s'écrit « à confirmer » ou ne s'écrit pas.

`npm run check-text` s'arrête en erreur si un caractère interdit se glisse dans `src/`, `public/` ou `dist/`, et indique le fichier et la ligne. On le lance avant chaque mise en ligne.
