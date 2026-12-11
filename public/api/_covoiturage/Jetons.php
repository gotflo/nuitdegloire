<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

/**
 * Liens privés et identifiants d'envoi.
 * Un lien privé contient 32 octets aléatoires ; seule son empreinte SHA-256 est
 * gardée en base. Sans le courriel, personne ne peut le retrouver.
 */
final class Jetons
{
    /** 43 caractères base64url. */
    public static function nouveau(): string
    {
        return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    }

    public static function forme(mixed $jeton): bool
    {
        return is_string($jeton) && preg_match('/^[A-Za-z0-9_-]{43}$/', $jeton) === 1;
    }

    public static function empreinte(string $jeton): string
    {
        return hash('sha256', $jeton);
    }

    /** Identifiant d'envoi créé par le navigateur (UUID), ou null s'il n'a pas la bonne forme. */
    public static function envoi(mixed $valeur): ?string
    {
        if (!is_string($valeur)) {
            return null;
        }
        $valeur = strtolower(trim($valeur));

        return preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $valeur) === 1 ? $valeur : null;
    }
}
