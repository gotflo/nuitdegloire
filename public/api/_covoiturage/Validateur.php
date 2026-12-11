<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use Evh\Phone;

/**
 * Validation serveur des formulaires du covoiturage.
 * Seuls les champs listés ici sont lus : tout champ inattendu est ignoré.
 * Mêmes règles et mêmes listes que src/data/covoiturage.js côté navigateur.
 * Les clés des erreurs sont les noms des champs du formulaire.
 */
final class Validateur
{
    public const PRENOM_MAX = 40;
    public const COURRIEL_MAX = 254;
    public const SECTEUR_MAX = 60;
    public const RENDEZ_VOUS_MAX = 120;
    public const NOTE_MAX = 200;
    public const PLACES_MAX = 8;

    /** Heures de départ proposées le 31 décembre : de 16 h à 22 h 30, aux quarts d'heure. */
    public const DEPART_PREMIER = '16:00';
    public const DEPART_DERNIER = '22:30';

    /** Heure approximative du retour, après la soirée. */
    public const RETOURS = [
        'fin' => 'à la fin de la soirée',
        '00:30' => 'vers 0 h 30',
        '01:00' => 'vers 1 h',
        '01:30' => 'vers 1 h 30',
        '02:00' => 'vers 2 h',
        '03:00' => 'vers 3 h',
    ];

    /** @var array<string, string> */
    private array $erreurs = [];

    /** @var array<string, mixed> */
    private array $donnees = [];

    /** @return list<string> « 16:00 », « 16:15 »... « 22:30 » */
    public static function departs(): array
    {
        $liste = [];
        [$h, $m] = array_map('intval', explode(':', self::DEPART_PREMIER));
        $minutes = $h * 60 + $m;
        [$hf, $mf] = array_map('intval', explode(':', self::DEPART_DERNIER));
        for (; $minutes <= $hf * 60 + $mf; $minutes += 15) {
            $liste[] = sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
        }

        return $liste;
    }

    /**
     * Nouveau trajet.
     * @return array{data: array<string, mixed>, errors: array<string, string>}
     */
    public function proposition(array $entree): array
    {
        $this->debut();
        $this->prenom($entree);
        $this->courriel($entree);
        $this->telephone($entree);
        $this->secteur($entree);
        $this->details($entree);

        return $this->resultat();
    }

    /**
     * Changements du conducteur : heure, places, retour, rendez-vous, mot.
     * @return array{data: array<string, mixed>, errors: array<string, string>}
     */
    public function modification(array $entree): array
    {
        $this->debut();
        $this->details($entree);

        return $this->resultat();
    }

    /**
     * Réservation d'une ou plusieurs places.
     * @return array{data: array<string, mixed>, errors: array<string, string>}
     */
    public function reservation(array $entree): array
    {
        $this->debut();
        $trajet = $this->texte($entree, 'trajet');
        $this->donnees['trajet'] = preg_match('/^[1-9]\d{0,8}$/', $trajet) ? (int) $trajet : 0;
        if ($this->donnees['trajet'] === 0) {
            $this->erreurs['trajet'] = "Ce trajet n'existe plus. Choisis-en un autre dans la liste.";
        }
        $this->prenom($entree);
        $this->courriel($entree);
        $this->telephone($entree);
        $this->places($entree, 'Choisis combien de places tu réserves.');

        return $this->resultat();
    }

    /** Valeur texte nettoyée ; un tableau envoyé à la place d'un texte devient vide. */
    public function texte(array $entree, string $champ): string
    {
        $valeur = $entree[$champ] ?? '';
        if (!is_string($valeur)) {
            return '';
        }
        if (class_exists(\Normalizer::class)) {
            $valeur = \Normalizer::normalize($valeur, \Normalizer::FORM_C) ?: $valeur;
        }
        // Apostrophes typographiques ramenées à l'apostrophe droite.
        $valeur = str_replace(["\u{2019}", "\u{2018}", "\u{02BC}", "\u{00B4}"], "'", $valeur);
        // Caractères de contrôle et invisibles retirés, espaces regroupés.
        $valeur = preg_replace('/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/u', ' ', $valeur) ?? '';

        return trim(preg_replace('/\s+/u', ' ', $valeur) ?? '');
    }

    private function debut(): void
    {
        $this->erreurs = [];
        $this->donnees = [];
    }

    /** @return array{data: array<string, mixed>, errors: array<string, string>} */
    private function resultat(): array
    {
        return ['data' => $this->donnees, 'errors' => $this->erreurs];
    }

    private function prenom(array $entree): void
    {
        $valeur = $this->texte($entree, 'prenom');
        $this->donnees['prenom'] = $valeur;
        if ($valeur === '') {
            $this->erreurs['prenom'] = 'Indique ton prénom.';
        } elseif (mb_strlen($valeur) > self::PRENOM_MAX) {
            $this->erreurs['prenom'] = 'Ton prénom est trop long (' . self::PRENOM_MAX . ' caractères au plus).';
        } elseif (!preg_match("/^[\\p{L}\\p{M}]+(?:[ '.\\-]+[\\p{L}\\p{M}]+)*\\.?$/u", $valeur)) {
            $this->erreurs['prenom'] = "Écris seulement ton prénom, avec des lettres, des espaces, des traits d'union ou des apostrophes.";
        }
    }

    private function courriel(array $entree): void
    {
        $valeur = $this->texte($entree, 'courriel');
        $this->donnees['courriel'] = $valeur;
        if ($valeur === '') {
            $this->erreurs['courriel'] = 'Indique ton courriel.';
        } elseif (
            mb_strlen($valeur) > self::COURRIEL_MAX
            || filter_var($valeur, FILTER_VALIDATE_EMAIL) === false
            || !preg_match('/@[^@]+\.[a-z]{2,}$/i', $valeur)
        ) {
            $this->erreurs['courriel'] = 'Ce courriel ne semble pas valide. Vérifie-le, par exemple marie@exemple.com.';
        }
    }

    private function telephone(array $entree): void
    {
        $valeur = $this->texte($entree, 'telephone');
        if ($valeur === '') {
            $this->donnees['telephone'] = null;
            return;
        }
        $normalise = mb_strlen($valeur) <= 30 ? Phone::normalize($valeur) : null;
        $this->donnees['telephone'] = $normalise;
        if ($normalise === null) {
            $this->erreurs['telephone'] = "Ce numéro ne semble pas valide. Écris les 10 chiffres, avec l'indicatif régional (par exemple 418).";
        }
    }

    private function secteur(array $entree): void
    {
        $valeur = $this->texte($entree, 'secteur');
        $this->donnees['secteur'] = $valeur;
        if ($valeur === '') {
            $this->erreurs['secteur'] = "Indique d'où tu pars : une ville ou un quartier.";
        } elseif (mb_strlen($valeur) < 2) {
            $this->erreurs['secteur'] = 'Écris le nom en entier, par exemple Jonquière.';
        } elseif (mb_strlen($valeur) > self::SECTEUR_MAX) {
            $this->erreurs['secteur'] = 'Trop long : ' . self::SECTEUR_MAX . ' caractères au plus. Le nom de la ville ou du quartier suffit.';
        } elseif (self::caracteresRefuses($valeur)) {
            $this->erreurs['secteur'] = 'Certains caractères ne sont pas acceptés (< > { } \\).';
        } elseif (self::coordonnees($valeur) || self::lien($valeur)) {
            $this->erreurs['secteur'] = "Écris seulement la ville ou le quartier : ce nom est visible par tous.";
        }
    }

    /** Heure, places, retour, rendez-vous et mot : communs au nouveau trajet et aux changements. */
    private function details(array $entree): void
    {
        $rendezVous = $this->texte($entree, 'rendez_vous');
        $this->donnees['rendez_vous'] = $rendezVous === '' ? null : $rendezVous;
        if (mb_strlen($rendezVous) > self::RENDEZ_VOUS_MAX) {
            $this->erreurs['rendez_vous'] = 'Trop long : ' . self::RENDEZ_VOUS_MAX . ' caractères au plus.';
        } elseif (self::caracteresRefuses($rendezVous)) {
            $this->erreurs['rendez_vous'] = 'Certains caractères ne sont pas acceptés (< > { } \\).';
        }

        $depart = $this->texte($entree, 'depart');
        $this->donnees['depart'] = $depart;
        if (!in_array($depart, self::departs(), true)) {
            $this->erreurs['depart'] = 'Choisis ton heure de départ.';
        }

        $this->places($entree, 'Choisis combien de places tu offres.');

        $retour = $this->texte($entree, 'retour');
        $vers = $this->texte($entree, 'retour_vers');
        if ($retour === 'oui') {
            $this->donnees['retour'] = true;
            $this->donnees['retour_vers'] = $vers;
            if (!array_key_exists($vers, self::RETOURS)) {
                $this->erreurs['retour_vers'] = 'Choisis vers quelle heure tu repars.';
            }
        } elseif ($retour === 'non') {
            $this->donnees['retour'] = false;
            $this->donnees['retour_vers'] = null;
        } else {
            $this->donnees['retour'] = false;
            $this->donnees['retour_vers'] = null;
            $this->erreurs['retour'] = 'Dis-nous si tu peux aussi ramener des gens après la soirée.';
        }

        $note = $this->texte($entree, 'note');
        $this->donnees['note'] = $note === '' ? null : $note;
        if (mb_strlen($note) > self::NOTE_MAX) {
            $this->erreurs['note'] = 'Ton mot est trop long (' . self::NOTE_MAX . ' caractères au plus).';
        } elseif (self::caracteresRefuses($note)) {
            $this->erreurs['note'] = 'Certains caractères ne sont pas acceptés (< > { } \\).';
        } elseif (self::coordonnees($note)) {
            $this->erreurs['note'] = "Ce mot est visible par tous : n'y écris ni numéro de téléphone ni courriel. Tes passagers recevront tes coordonnées en privé.";
        } elseif (self::lien($note)) {
            $this->erreurs['note'] = 'Les liens vers un site ne sont pas acceptés dans ce mot.';
        }
    }

    private function places(array $entree, string $messageVide): void
    {
        $valeur = $this->texte($entree, 'places');
        $nombre = preg_match('/^\d{1,2}$/', $valeur) ? (int) $valeur : 0;
        $this->donnees['places'] = $nombre;
        if ($valeur === '') {
            $this->erreurs['places'] = $messageVide;
        } elseif ($nombre < 1 || $nombre > self::PLACES_MAX) {
            $this->erreurs['places'] = 'Choisis entre 1 et ' . self::PLACES_MAX . ' places.';
        }
    }

    private static function caracteresRefuses(string $valeur): bool
    {
        return preg_match('/[<>{}\\\\]/', $valeur) === 1;
    }

    /** Un courriel ou un numéro de téléphone (7 chiffres ou plus, avec ou sans séparateurs). */
    private static function coordonnees(string $valeur): bool
    {
        return preg_match('/[^\s@]+@[^\s@]+\.[a-z]{2,}/iu', $valeur) === 1
            || preg_match('/(?:\d[\s().\-]*){7,}/', $valeur) === 1;
    }

    private static function lien(string $valeur): bool
    {
        return preg_match('#https?://|www\.|\b[a-z0-9-]{2,}\.(?:com|ca|org|net|info|biz|io|xyz|ru|fr)\b#i', $valeur) === 1;
    }
}
