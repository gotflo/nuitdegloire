<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use Evh\Config;
use Evh\Database;
use Evh\Http;
use Evh\Logger;
use Evh\MailMessage;
use Evh\Mailer;
use Evh\RateLimiter;

/**
 * Les actions du covoiturage : liste publique, nouveau trajet, réservation,
 * gestion par le conducteur, place d'un passager, effacement.
 *
 * Chaque action renvoie ['status' => code HTTP, 'body' => réponse JSON].
 * Les messages sont destinés au public : jamais de détail technique.
 * L'enregistrement passe toujours avant les courriels : si un courriel ne part
 * pas, rien n'est perdu et la réponse le dit (courriel_envoye: false).
 */
final class Service
{
    /** Temps minimal passé sur le formulaire avant l'envoi (millisecondes), mesuré par le navigateur. */
    public const DUREE_MIN_PROPOSER = 3000;
    public const DUREE_MIN_REJOINDRE = 2000;

    /** Trajets actifs au plus pour un même courriel. */
    public const TRAJETS_PAR_COURRIEL = 3;

    private const TELEPHONE = '(438) 350-3229';

    private ?Depot $depot = null;

    public function __construct(
        private readonly Reglages $reglages,
        private readonly Courriels $courriels,
        private readonly Mailer $mailer,
        private readonly Logger $journal,
        private readonly RateLimiter $limiteur,
        private readonly string $ip,
    ) {
    }

    public static function depuisConfig(Config $config): self
    {
        $reglages = new Reglages($config);

        return new self(
            $reglages,
            new Courriels($reglages),
            new Mailer($config),
            new Logger($config),
            new RateLimiter($config),
            Http::clientIp(),
        );
    }

    // ------------------------------------------------------------------ public

    public function liste(): array
    {
        $etat = $this->reglages->etat();
        $trajets = $etat === Reglages::OUVERT
            ? array_map([Formats::class, 'trajetPublic'], $this->depot()->trajetsVisibles())
            : [];

        return self::reponse(200, ['ok' => true, 'etat' => $etat, 'trajets' => $trajets]);
    }

    public function proposer(array $entree): array
    {
        if (($refus = $this->horsPeriode()) !== null) {
            return $refus;
        }
        ['data' => $d, 'errors' => $erreurs] = (new Validateur())->proposition($entree);
        if ($erreurs) {
            return $this->invalide($erreurs);
        }
        $envoiId = Jetons::envoi($entree['envoi_id'] ?? null);
        if ($envoiId === null) {
            return $this->expire();
        }
        if (($refus = $this->tropRapide($entree, self::DUREE_MIN_PROPOSER)) !== null) {
            return $refus;
        }
        if (!$this->limiteur->attempt('ndg-covoit-proposer:' . $this->ip, $this->reglages->limite('proposer'), 3600)) {
            return $this->limite();
        }

        $depot = $this->depot();
        $existant = $depot->trajetParEnvoi($envoiId);
        if ($existant !== null) {
            return $this->dejaPropose($existant);
        }
        if ($depot->trajetsActifsDe($d['courriel']) >= self::TRAJETS_PAR_COURRIEL) {
            return $this->invalide(['courriel' => 'Tu as déjà proposé ' . self::TRAJETS_PAR_COURRIEL
                . ' trajets avec ce courriel. Pour en changer un, ouvre le lien privé reçu par courriel.']);
        }

        $jeton = Jetons::nouveau();
        try {
            $id = $depot->creerTrajet($d, $envoiId, Jetons::empreinte($jeton), self::maintenant());
        } catch (\PDOException $e) {
            if (Depot::estDoublon($e) && ($existant = $depot->trajetParEnvoi($envoiId)) !== null) {
                return $this->dejaPropose($existant);
            }
            throw $e;
        }
        $t = $depot->trajet($id) ?? throw new \RuntimeException('Trajet introuvable après enregistrement.');
        $lien = $this->reglages->lienTrajet($jeton);
        $this->journal->info('Covoiturage : trajet proposé', ['trajet' => $id]);

        $envoye = $this->envoyer($this->courriels->conducteurNouveauTrajet($t, $lien), 'conducteur, nouveau trajet', $id);
        if ($this->reglages->equipe()) {
            $this->envoyer($this->courriels->equipeNouveauTrajet($t, $lien), 'équipe, nouveau trajet', $id);
        } else {
            $this->journal->info('Covoiturage : NDG_EMAIL_TO vide, aucune copie à l\'équipe', ['trajet' => $id]);
        }

        return self::reponse(200, [
            'ok' => true,
            'etat' => $this->reglages->etat(),
            'trajet' => Formats::trajetConducteur($t),
            'lien' => $lien,
            'courriel_envoye' => $envoye,
            'courriel_masque' => Formats::courrielMasque((string) $t['courriel']),
        ]);
    }

    public function rejoindre(array $entree): array
    {
        if (($refus = $this->horsPeriode()) !== null) {
            return $refus;
        }
        ['data' => $d, 'errors' => $erreurs] = (new Validateur())->reservation($entree);
        if ($erreurs) {
            return $this->invalide($erreurs);
        }
        $envoiId = Jetons::envoi($entree['envoi_id'] ?? null);
        if ($envoiId === null) {
            return $this->expire();
        }
        if (($refus = $this->tropRapide($entree, self::DUREE_MIN_REJOINDRE)) !== null) {
            return $refus;
        }
        if (!$this->limiteur->attempt('ndg-covoit-rejoindre:' . $this->ip, $this->reglages->limite('rejoindre'), 3600)) {
            return $this->limite();
        }

        $depot = $this->depot();
        $existante = $depot->placeParEnvoi($envoiId);
        if ($existante !== null) {
            return $this->dejaReserve($existante);
        }

        $jeton = Jetons::nouveau();
        try {
            $r = $depot->reserver($d['trajet'], $d, $envoiId, Jetons::empreinte($jeton), self::maintenant());
        } catch (\PDOException $e) {
            if (Depot::estDoublon($e) && ($existante = $depot->placeParEnvoi($envoiId)) !== null) {
                return $this->dejaReserve($existante);
            }
            throw $e;
        }

        switch ($r['resultat']) {
            case 'introuvable':
                return $this->refus(404, 'introuvable', "Ce trajet n'existe plus : il a peut-être été annulé. Choisis-en un autre dans la liste.");
            case 'clos':
                return $this->refus(409, 'clos', 'Ce trajet ne prend plus de réservations. Choisis-en un autre dans la liste.', ['libres' => 0]);
            case 'conducteur':
                return $this->invalide(['courriel' => "C'est le courriel du conducteur de ce trajet : on ne peut pas réserver une place dans son propre trajet."]);
            case 'deja':
                return $this->refus(409, 'deja_passager', 'Tu as déjà une place dans ce trajet avec ce courriel. Pour changer le nombre de places, libère ta place avec le lien reçu par courriel, puis réserve de nouveau.', ['libres' => $r['libres']]);
            case 'complet':
                $libres = (int) $r['libres'];
                if ($libres === 0) {
                    return $this->refus(409, 'complet', "Désolé, ce trajet vient d'être complété. Choisis-en un autre dans la liste.", ['libres' => 0]);
                }

                return $this->refus(409, 'complet', 'Il ne reste plus que ' . Formats::places($libres) . ' dans ce trajet.', [
                    'libres' => $libres,
                    'errors' => ['places' => 'Il ne reste plus que ' . Formats::places($libres) . ' : choisis ' . ($libres > 1 ? 'entre 1 et ' . $libres . '.' : '1 place.')],
                ]);
        }

        $t = $depot->trajet($d['trajet']) ?? throw new \RuntimeException('Trajet introuvable après réservation.');
        $p = $depot->place((int) $r['place_id']) ?? throw new \RuntimeException('Place introuvable après réservation.');
        $lien = $this->reglages->lienPlace($jeton);
        $this->journal->info('Covoiturage : place réservée', ['trajet' => (int) $t['id'], 'place' => (int) $p['id'], 'places' => (int) $p['places']]);

        $envoye = $this->envoyer($this->courriels->passagerReservation($t, $p, $lien), 'passager, réservation', (int) $t['id']);
        $conducteurPrevenu = $this->envoyer($this->courriels->conducteurReservation($t, $p), 'conducteur, réservation', (int) $t['id']);

        return self::reponse(200, [
            'ok' => true,
            'etat' => $this->reglages->etat(),
            'trajet' => Formats::trajetPassager($t),
            'conducteur' => Formats::conducteur($t),
            'place' => Formats::passager($p),
            'lien' => $lien,
            'courriel_envoye' => $envoye,
            'conducteur_prevenu' => $conducteurPrevenu,
            'courriel_masque' => Formats::courrielMasque((string) $p['courriel']),
        ]);
    }

    // ------------------------------------------------------------------ conducteur

    public function voirTrajet(array $entree): array
    {
        [$t, $refus] = $this->trajetDuLien($entree);

        return $refus ?? self::reponse(200, $this->vueConducteur($t));
    }

    public function modifierTrajet(array $entree): array
    {
        [$t, $refus] = $this->trajetDuLien($entree);
        if ($refus !== null) {
            return $refus;
        }
        if (($refus = $this->horsPeriode('Depuis le début de la soirée, le trajet ne peut plus être modifié. Tu peux encore l\'annuler si besoin.')) !== null) {
            return $refus;
        }
        if ($t['statut'] === Depot::ANNULE) {
            return $this->refus(409, 'annule', 'Ce trajet est annulé : il ne peut plus être modifié.');
        }
        ['data' => $d, 'errors' => $erreurs] = (new Validateur())->modification($entree);
        if ($erreurs) {
            return $this->invalide($erreurs);
        }

        $r = $this->depot()->modifier((int) $t['id'], $d, self::maintenant());
        if ($r['resultat'] === 'sous_prises') {
            $prises = (int) $r['prises'];

            return $this->invalide(['places' => 'Tu as déjà ' . Formats::places($prises) . ($prises > 1 ? ' réservées' : ' réservée')
                . ' : choisis au moins ' . $prises . '.']);
        }
        if ($r['resultat'] !== 'ok') {
            return $this->refus(409, 'annule', 'Ce trajet est annulé : il ne peut plus être modifié.');
        }

        $apres = $this->depot()->trajet((int) $t['id']) ?? $t;
        $changes = self::changements($r['avant'], $apres);
        [$prevenus, $echecs] = [0, 0];
        if ($changes) {
            foreach ($this->depot()->passagers((int) $t['id']) as $p) {
                $this->envoyer($this->courriels->passagerModification($apres, $p, $changes), 'passager, changement', (int) $t['id'])
                    ? $prevenus++ : $echecs++;
            }
        }
        $this->journal->info('Covoiturage : trajet modifié', ['trajet' => (int) $t['id'], 'prevenus' => $prevenus, 'echecs' => $echecs]);

        return self::reponse(200, $this->vueConducteur($apres, ['prevenus' => $prevenus, 'echecs' => $echecs, 'changements' => $changes]));
    }

    /** Ferme (ou rouvre) les réservations du trajet. */
    public function reservationsTrajet(array $entree, bool $ouvrir): array
    {
        [$t, $refus] = $this->trajetDuLien($entree);
        if ($refus !== null) {
            return $refus;
        }
        if (($refus = $this->horsPeriode('Depuis le début de la soirée, les réservations sont fermées pour tous les trajets.')) !== null) {
            return $refus;
        }
        if ($t['statut'] === Depot::ANNULE) {
            return $this->refus(409, 'annule', 'Ce trajet est annulé.');
        }
        [$de, $vers] = $ouvrir ? [Depot::CLOS, Depot::OUVERT] : [Depot::OUVERT, Depot::CLOS];
        // Déjà dans l'état demandé (double clic, deux onglets) : la réponse est la même.
        $this->depot()->changerStatut((int) $t['id'], $de, $vers, self::maintenant());
        $apres = $this->depot()->trajet((int) $t['id']) ?? $t;

        return self::reponse(200, $this->vueConducteur($apres));
    }

    public function annulerTrajet(array $entree): array
    {
        [$t, $refus] = $this->trajetDuLien($entree);
        if ($refus !== null) {
            return $refus;
        }
        if ($t['statut'] === Depot::ANNULE) {
            return self::reponse(200, $this->vueConducteur($t, ['deja' => true]));
        }

        $passagers = $this->depot()->annuler((int) $t['id'], self::maintenant());
        $apres = $this->depot()->trajet((int) $t['id']) ?? $t;
        if ($passagers === null) {
            return self::reponse(200, $this->vueConducteur($apres, ['deja' => true]));
        }

        [$prevenus, $echecs] = [0, 0];
        foreach ($passagers as $p) {
            $this->envoyer($this->courriels->passagerAnnulation($apres, $p), 'passager, annulation', (int) $t['id'])
                ? $prevenus++ : $echecs++;
        }
        $this->envoyer($this->courriels->conducteurAnnulation($apres, $prevenus), 'conducteur, annulation', (int) $t['id']);
        $this->journal->info('Covoiturage : trajet annulé', ['trajet' => (int) $t['id'], 'prevenus' => $prevenus, 'echecs' => $echecs]);

        return self::reponse(200, $this->vueConducteur($apres, ['prevenus' => $prevenus, 'echecs' => $echecs]));
    }

    // ------------------------------------------------------------------ passager

    public function voirPlace(array $entree): array
    {
        [$p, $t, $refus] = $this->placeDuLien($entree);

        return $refus ?? self::reponse(200, $this->vuePassager($p, $t));
    }

    public function libererPlace(array $entree): array
    {
        [$p, $t, $refus] = $this->placeDuLien($entree);
        if ($refus !== null) {
            return $refus;
        }
        if ($t['statut'] === Depot::ANNULE || $p['statut'] !== Depot::RESERVEE) {
            return self::reponse(200, $this->vuePassager($p, $t, ['deja' => true]));
        }

        $r = $this->depot()->liberer((int) $p['id'], self::maintenant());
        $p = $this->depot()->place((int) $p['id']) ?? $p;
        $t = $r['trajet'] ?? $this->depot()->trajet((int) $p['trajet_id']) ?? $t;
        if ($r['resultat'] !== 'ok') {
            return self::reponse(200, $this->vuePassager($p, $t, ['deja' => true]));
        }

        $prevenu = $this->envoyer($this->courriels->conducteurLiberation($t, $p), 'conducteur, place libérée', (int) $t['id']);
        $this->journal->info('Covoiturage : place libérée', ['trajet' => (int) $t['id'], 'place' => (int) $p['id']]);

        return self::reponse(200, $this->vuePassager($p, $t, ['conducteur_prevenu' => $prevenu]));
    }

    // ------------------------------------------------------------------ effacement

    /** Après la date d'effacement, chaque appel de l'API efface ce qui resterait. */
    public function purgerSiEchu(): void
    {
        if (!$this->reglages->purgeEchue()) {
            return;
        }
        $n = $this->depot()->purger();
        if ($n['trajets'] > 0 || $n['places'] > 0) {
            $this->journal->info('Covoiturage : données effacées (date d\'effacement passée)', $n);
        }
    }

    // ------------------------------------------------------------------ outils

    private function depot(): Depot
    {
        return $this->depot ??= new Depot(Database::connect($this->reglages->config), $this->reglages->pauseEssai());
    }

    /** @return array{0: ?array, 1: ?array} le trajet, ou la réponse de refus */
    private function trajetDuLien(array $entree): array
    {
        if ($this->reglages->etat() === Reglages::TERMINE) {
            return [null, $this->termine()];
        }
        if (!$this->limiteur->attempt('ndg-covoit-gerer:' . $this->ip, $this->reglages->limite('gerer'), 3600)) {
            return [null, $this->limite()];
        }
        $jeton = $entree['jeton'] ?? null;
        $t = Jetons::forme($jeton) ? $this->depot()->trajetParJeton(Jetons::empreinte($jeton)) : null;

        return $t === null ? [null, $this->lienInvalide()] : [$t, null];
    }

    /** @return array{0: ?array, 1: ?array, 2: ?array} la place, son trajet, ou la réponse de refus */
    private function placeDuLien(array $entree): array
    {
        if ($this->reglages->etat() === Reglages::TERMINE) {
            return [null, null, $this->termine()];
        }
        if (!$this->limiteur->attempt('ndg-covoit-gerer:' . $this->ip, $this->reglages->limite('gerer'), 3600)) {
            return [null, null, $this->limite()];
        }
        $jeton = $entree['jeton'] ?? null;
        $p = Jetons::forme($jeton) ? $this->depot()->placeParJeton(Jetons::empreinte($jeton)) : null;
        $t = $p !== null ? $this->depot()->trajet((int) $p['trajet_id']) : null;

        return $p === null || $t === null ? [null, null, $this->lienInvalide()] : [$p, $t, null];
    }

    private function vueConducteur(array $t, array $plus = []): array
    {
        $etat = $this->reglages->etat();
        $annule = $t['statut'] === Depot::ANNULE;
        $passagers = $this->depot()->passagers((int) $t['id'], $annule ? Depot::ANNULEE : Depot::RESERVEE);

        return [
            'ok' => true,
            'etat' => $etat,
            'role' => 'conducteur',
            'trajet' => Formats::trajetConducteur($t),
            'passagers' => array_map([Formats::class, 'passager'], $passagers),
            'modifiable' => $etat === Reglages::OUVERT && !$annule,
            'annulable' => $etat !== Reglages::TERMINE && !$annule,
        ] + $plus;
    }

    private function vuePassager(array $p, array $t, array $plus = []): array
    {
        $etat = $this->reglages->etat();

        return [
            'ok' => true,
            'etat' => $etat,
            'role' => 'passager',
            'place' => Formats::passager($p),
            'trajet' => Formats::trajetPassager($t),
            'conducteur' => Formats::conducteur($t),
            'liberable' => $etat !== Reglages::TERMINE && $p['statut'] === Depot::RESERVEE && $t['statut'] !== Depot::ANNULE,
        ] + $plus;
    }

    private function dejaPropose(array $t): array
    {
        return self::reponse(200, [
            'ok' => true,
            'deja' => true,
            'etat' => $this->reglages->etat(),
            'trajet' => Formats::trajetConducteur($t),
            'courriel_masque' => Formats::courrielMasque((string) $t['courriel']),
        ]);
    }

    private function dejaReserve(array $p): array
    {
        $t = $this->depot()->trajet((int) $p['trajet_id']);
        if ($t === null) {
            return $this->refus(404, 'introuvable', "Ce trajet n'existe plus.");
        }

        return self::reponse(200, [
            'ok' => true,
            'deja' => true,
            'etat' => $this->reglages->etat(),
            'trajet' => Formats::trajetPassager($t),
            'conducteur' => Formats::conducteur($t),
            'place' => Formats::passager($p),
            'courriel_masque' => Formats::courrielMasque((string) $p['courriel']),
        ]);
    }

    /** Ce qui intéresse les passagers quand le conducteur modifie son trajet. @return list<string> */
    private static function changements(array $avant, array $apres): array
    {
        $changes = [];
        if ($avant['depart'] !== $apres['depart']) {
            $changes[] = "l'heure de départ";
        }
        if ((string) ($avant['rendez_vous'] ?? '') !== (string) ($apres['rendez_vous'] ?? '')) {
            $changes[] = 'le point de rendez-vous';
        }
        if ((int) $avant['retour'] !== (int) $apres['retour'] || (string) ($avant['retour_vers'] ?? '') !== (string) ($apres['retour_vers'] ?? '')) {
            $changes[] = 'le retour';
        }

        return $changes;
    }

    private function envoyer(MailMessage $message, string $quoi, int $trajetId): bool
    {
        if (!$message->to) {
            return false;
        }
        try {
            $this->mailer->send($message);

            return true;
        } catch (\Throwable $e) {
            // Le message d'erreur peut citer une adresse : on la retire avant de l'écrire au journal.
            $erreur = preg_replace('/[^\s@<>"\'(),;:]+@[^\s@<>"\'(),;:]+/', '[adresse]', $e->getMessage()) ?? '';
            $this->journal->error('Covoiturage : courriel non envoyé (' . $quoi . ')', ['trajet' => $trajetId, 'erreur' => mb_substr($erreur, 0, 300)]);

            return false;
        }
    }

    /** null si l'on peut encore proposer et réserver, sinon la réponse de refus. */
    private function horsPeriode(?string $message = null): ?array
    {
        $etat = $this->reglages->etat();
        if ($etat === Reglages::OUVERT) {
            return null;
        }
        if ($etat === Reglages::TERMINE) {
            return $this->termine();
        }

        return $this->refus(409, 'ferme', $message ?? 'Le covoiturage est fermé depuis le ' . Formats::dateHeure($this->reglages->fermeture())
            . ', au début de la soirée : on ne peut plus proposer de trajet ni réserver de place.');
    }

    private function tropRapide(array $entree, int $minimum): ?array
    {
        $ouvert = $entree['ouvert'] ?? '';
        $duree = is_string($ouvert) && preg_match('/^\d{1,9}$/', $ouvert) ? (int) $ouvert : 0;
        if ($duree >= $minimum) {
            return null;
        }

        return $this->refus(422, 'trop_vite', 'Tu as été très rapide ! Vérifie tes informations, puis envoie de nouveau.');
    }

    private function invalide(array $erreurs): array
    {
        $n = count($erreurs);

        return $this->refus(422, 'invalide', $n > 1 ? $n . ' informations sont à corriger.' : 'Une information est à corriger.', ['errors' => $erreurs]);
    }

    private function expire(): array
    {
        return $this->refus(422, 'expire', 'Le formulaire a expiré. Recharge la page, puis réessaie.');
    }

    private function limite(): array
    {
        return $this->refus(429, 'limite', 'Tu as fait beaucoup de demandes en peu de temps. Réessaie dans une heure, ou appelle-nous au ' . self::TELEPHONE . '.');
    }

    private function termine(): array
    {
        return $this->refus(410, 'termine', 'La Nuit de Gloire est passée : le covoiturage est terminé. Toutes les données seront effacées le '
            . Formats::date($this->reglages->purge()) . '.');
    }

    private function lienInvalide(): array
    {
        return $this->refus(404, 'lien_invalide', 'Ce lien ne fonctionne pas. Vérifie que tu as ouvert en entier le lien reçu par courriel. Le trajet a peut-être aussi été effacé.');
    }

    private function refus(int $status, string $code, string $message, array $plus = []): array
    {
        return self::reponse($status, ['ok' => false, 'code' => $code, 'message' => $message, 'etat' => $this->reglages->etat()] + $plus);
    }

    private static function reponse(int $status, array $body): array
    {
        return ['status' => $status, 'body' => $body];
    }

    private static function maintenant(): string
    {
        return date('Y-m-d H:i:s');
    }
}
