<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use Evh\Config;

/**
 * Réglages du covoiturage, lus dans evh_private/.env. Chacun a une valeur par
 * défaut : en production, aucune ligne n'est nécessaire à part NDG_EMAIL_TO.
 *
 * Le serveur seul décide de ce qui est ouvert. L'horloge de l'appareil et le
 * paramètre ?phase= de la page ne changent que l'affichage.
 *
 * Les dates par défaut suivent src/data/event.js : début de la soirée le
 * 31 décembre 2026 à 21 h (plus de nouveaux trajets ni de réservations), fin le
 * 1er janvier 2027 à 4 h, puis effacement de toutes les données le 15 janvier 2027.
 */
final class Reglages
{
    public const OUVERT = 'ouvert';
    public const FERME = 'ferme';
    public const TERMINE = 'termine';

    private const FERMETURE = '2026-12-31T21:00:00-05:00';
    private const FIN = '2027-01-01T04:00:00-05:00';
    private const PURGE = '2027-01-15T00:00:00-05:00';
    private const SITE = 'https://nuitdegloire.vasesdhonneurchicoutimi.org';

    /** Limites par adresse IP et par heure (modifiables : NDG_COVOIT_LIMITE_PROPOSER...). */
    private const LIMITES = ['proposer' => 5, 'rejoindre' => 10, 'gerer' => 60];

    public function __construct(public readonly Config $config)
    {
    }

    /** Fin des nouveaux trajets et des réservations : le début de la soirée. */
    public function fermeture(): \DateTimeImmutable
    {
        return $this->date('NDG_COVOIT_FERMETURE', self::FERMETURE);
    }

    /** Fin de la soirée : les liens privés ne servent plus. */
    public function fin(): \DateTimeImmutable
    {
        return $this->date('NDG_COVOIT_FIN', self::FIN);
    }

    /** Effacement de toutes les données personnelles. */
    public function purge(): \DateTimeImmutable
    {
        return $this->date('NDG_COVOIT_PURGE', self::PURGE);
    }

    /** « ouvert » avant la soirée, « ferme » pendant, « termine » après. */
    public function etat(?int $maintenant = null): string
    {
        $t = $maintenant ?? time();
        if ($t < $this->fermeture()->getTimestamp()) {
            return self::OUVERT;
        }

        return $t < $this->fin()->getTimestamp() ? self::FERME : self::TERMINE;
    }

    public function purgeEchue(?int $maintenant = null): bool
    {
        return ($maintenant ?? time()) >= $this->purge()->getTimestamp();
    }

    /** Adresse du site, sans barre finale, pour les liens des courriels (jamais tirée de HTTP_HOST). */
    public function site(): string
    {
        $url = rtrim($this->config->get('NDG_SITE_URL', self::SITE), '/');

        return preg_match('#^https?://[a-z0-9.-]+(:\d{1,5})?$#i', $url) ? $url : self::SITE;
    }

    /** Le lien privé reste dans le fragment (#) : il n'est jamais envoyé au serveur ni dans les journaux. */
    public function lienTrajet(string $jeton): string
    {
        return $this->site() . '/mon-covoiturage#trajet=' . rawurlencode($jeton);
    }

    public function lienPlace(string $jeton): string
    {
        return $this->site() . '/mon-covoiturage#place=' . rawurlencode($jeton);
    }

    public function pageCovoiturage(): string
    {
        return $this->site() . '/covoiturage';
    }

    /** Adresses de l'équipe (les mêmes que pour les témoignages). @return list<string> */
    public function equipe(): array
    {
        return $this->config->list('NDG_EMAIL_TO');
    }

    public function limite(string $action): int
    {
        $defaut = self::LIMITES[$action] ?? 10;

        return max(1, $this->config->int('NDG_COVOIT_LIMITE_' . strtoupper($action), $defaut));
    }

    /**
     * Pause (millisecondes) entre la lecture et l'écriture d'une réservation,
     * pour rendre visibles les accès simultanés dans les essais automatiques.
     * Toujours 0 en production.
     */
    public function pauseEssai(): int
    {
        if ($this->config->isProduction()) {
            return 0;
        }

        return min(2000, max(0, $this->config->int('NDG_COVOIT_PAUSE_ESSAI_MS', 0)));
    }

    private function date(string $cle, string $defaut): \DateTimeImmutable
    {
        $valeur = $this->config->get($cle, $defaut);
        $date = \DateTimeImmutable::createFromFormat(\DateTimeInterface::ATOM, $valeur);
        if ($date === false) {
            error_log('[nuitdegloire] covoiturage : ' . $cle . ' invalide, valeur par défaut utilisée');
            $date = new \DateTimeImmutable($defaut);
        }

        return $date;
    }
}
