<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use Evh\Phone;

/**
 * Mise en forme commune aux réponses de l'API et aux courriels.
 * Ce qui part dans la liste publique passe par trajetPublic() : jamais de
 * courriel, de téléphone, de point de rendez-vous ni d'empreinte de lien.
 */
final class Formats
{
    /** « 20:15 » devient « 20 h 15 », « 21:00 » devient « 21 h ». */
    public static function heure(string $hhmm): string
    {
        if (!preg_match('/^(\d{2}):(\d{2})$/', $hhmm, $m)) {
            return $hhmm;
        }
        $h = (int) $m[1];

        return $m[2] === '00' ? $h . ' h' : $h . ' h ' . $m[2];
    }

    /** « 15 janvier 2027 », dans le fuseau de l'église. */
    public static function date(\DateTimeImmutable $d): string
    {
        $d = $d->setTimezone(new \DateTimeZone('America/Toronto'));

        return self::jourMois($d) . ' ' . $d->format('Y');
    }

    /** « 31 décembre à 21 h ». */
    public static function dateHeure(\DateTimeImmutable $d): string
    {
        $d = $d->setTimezone(new \DateTimeZone('America/Toronto'));

        return self::jourMois($d) . ' à ' . self::heure($d->format('H:i'));
    }

    private static function jourMois(\DateTimeImmutable $d): string
    {
        $mois = [1 => 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
        $jour = (int) $d->format('j');

        return ($jour === 1 ? '1er' : (string) $jour) . ' ' . $mois[(int) $d->format('n')];
    }

    public static function retour(bool $retour, ?string $vers): string
    {
        if (!$retour) {
            return "Non, l'aller seulement";
        }

        return 'Oui, ' . (Validateur::RETOURS[$vers ?? ''] ?? 'à la fin de la soirée');
    }

    public static function places(int $n): string
    {
        return $n . ($n > 1 ? ' places' : ' place');
    }

    /** « +1 (418) 555-0123 », ou null. */
    public static function telephone(?string $e164): ?string
    {
        return $e164 === null || $e164 === '' ? null : Phone::format($e164);
    }

    /** « ma***@exemple.com » : pour rappeler où part le courriel sans le réafficher en entier. */
    public static function courrielMasque(string $courriel): string
    {
        $position = strrpos($courriel, '@');
        if ($position === false) {
            return '***';
        }
        $local = substr($courriel, 0, $position);
        $debut = mb_substr($local, 0, min(2, max(1, mb_strlen($local) - 1)));

        return $debut . '***' . substr($courriel, $position);
    }

    public static function libres(array $trajet): int
    {
        return max(0, (int) $trajet['places'] - (int) $trajet['places_prises']);
    }

    /** Ce que tout le monde voit dans la liste. */
    public static function trajetPublic(array $t): array
    {
        $libres = self::libres($t);

        return [
            'id' => (int) $t['id'],
            'prenom' => (string) $t['prenom'],
            'secteur' => (string) $t['secteur'],
            'depart' => (string) $t['depart'],
            'places' => (int) $t['places'],
            'libres' => $libres,
            'complet' => $t['statut'] !== Depot::OUVERT || $libres === 0,
            'retour' => (bool) $t['retour'],
            'retour_vers' => $t['retour'] ? $t['retour_vers'] : null,
            'note' => (string) ($t['note'] ?? ''),
        ];
    }

    /** Ce que voient les passagers d'un trajet : la liste publique, plus le point de rendez-vous. */
    public static function trajetPassager(array $t): array
    {
        return self::trajetPublic($t) + [
            'rendez_vous' => (string) ($t['rendez_vous'] ?? ''),
            'statut' => (string) $t['statut'],
        ];
    }

    /** Ce que voit le conducteur de son propre trajet. */
    public static function trajetConducteur(array $t): array
    {
        return self::trajetPassager($t) + [
            'prises' => (int) $t['places_prises'],
            'courriel' => (string) $t['courriel'],
            'telephone' => self::telephone($t['telephone'] ?? null),
        ];
    }

    public static function conducteur(array $t): array
    {
        return [
            'prenom' => (string) $t['prenom'],
            'courriel' => (string) $t['courriel'],
            'telephone' => self::telephone($t['telephone'] ?? null),
        ];
    }

    public static function passager(array $p): array
    {
        return [
            'prenom' => (string) $p['prenom'],
            'courriel' => (string) $p['courriel'],
            'telephone' => self::telephone($p['telephone'] ?? null),
            'places' => (int) $p['places'],
            'statut' => (string) $p['statut'],
        ];
    }
}
