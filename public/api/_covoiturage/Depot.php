<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use PDO;

/**
 * Accès aux tables ndg_covoit_trajets et ndg_covoit_places.
 * Toutes les requêtes sont préparées.
 *
 * Les places se comptent dans places_prises, sur la ligne du trajet. Cette
 * colonne ne change que dans une transaction qui a d'abord verrouillé la ligne
 * (SELECT ... FOR UPDATE) : deux réservations simultanées passent l'une après
 * l'autre, et la dernière place ne peut jamais être donnée deux fois.
 * Ordre des verrous, toujours le même : le trajet, puis ses places.
 */
final class Depot
{
    public const OUVERT = 'ouvert';
    public const CLOS = 'clos';
    public const ANNULE = 'annule';

    public const RESERVEE = 'reservee';
    public const LIBEREE = 'liberee';
    public const ANNULEE = 'annulee';

    private const T = 'ndg_covoit_trajets';
    private const P = 'ndg_covoit_places';

    public function __construct(private readonly PDO $pdo, private readonly int $pauseEssaiMs = 0)
    {
    }

    // ------------------------------------------------------------------ trajets

    /** @param array<string, mixed> $d données validées */
    public function creerTrajet(array $d, string $envoiId, string $empreinte, string $maintenant): int
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO ' . self::T . ' (envoi_id, jeton_hash, prenom, courriel, telephone, secteur, rendez_vous,
                depart, places, places_prises, retour, retour_vers, note, statut, cree_le, modifie_le)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $envoiId, $empreinte, $d['prenom'], $d['courriel'], $d['telephone'], $d['secteur'], $d['rendez_vous'],
            $d['depart'], $d['places'], $d['retour'] ? 1 : 0, $d['retour_vers'], $d['note'], self::OUVERT,
            $maintenant, $maintenant,
        ]);

        return (int) $this->pdo->lastInsertId();
    }

    public function trajet(int $id): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::T . ' WHERE id = ?', [$id]);
    }

    public function trajetParJeton(string $empreinte): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::T . ' WHERE jeton_hash = ?', [$empreinte]);
    }

    public function trajetParEnvoi(string $envoiId): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::T . ' WHERE envoi_id = ?', [$envoiId]);
    }

    /** Trajets affichés dans la liste : ceux qui ont encore de la place d'abord, puis par heure. */
    public function trajetsVisibles(): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT * FROM ' . self::T . "
              WHERE statut IN (?, ?)
              ORDER BY (statut = 'ouvert' AND places_prises < places) DESC, depart, id"
        );
        $stmt->execute([self::OUVERT, self::CLOS]);

        return $stmt->fetchAll();
    }

    /** Trajets encore actifs proposés avec ce courriel (comparaison sans tenir compte des majuscules). */
    public function trajetsActifsDe(string $courriel): int
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM ' . self::T . ' WHERE courriel = ? AND statut <> ?');
        $stmt->execute([$courriel, self::ANNULE]);

        return (int) $stmt->fetchColumn();
    }

    /**
     * Change l'heure, les places, le retour, le rendez-vous et le mot.
     * @return array{resultat: string, avant?: array<string, mixed>, prises?: int}
     *   resultat : ok, introuvable, annule, sous_prises
     */
    public function modifier(int $id, array $d, string $maintenant): array
    {
        return $this->transaction(function () use ($id, $d, $maintenant): array {
            $t = $this->verrouillerTrajet($id);
            if ($t === null) {
                return ['resultat' => 'introuvable'];
            }
            if ($t['statut'] === self::ANNULE) {
                return ['resultat' => 'annule'];
            }
            if ($d['places'] < (int) $t['places_prises']) {
                return ['resultat' => 'sous_prises', 'prises' => (int) $t['places_prises']];
            }
            $this->pdo->prepare(
                'UPDATE ' . self::T . '
                    SET depart = ?, places = ?, retour = ?, retour_vers = ?, rendez_vous = ?, note = ?, modifie_le = ?
                  WHERE id = ?'
            )->execute([
                $d['depart'], $d['places'], $d['retour'] ? 1 : 0, $d['retour_vers'], $d['rendez_vous'], $d['note'],
                $maintenant, $id,
            ]);

            return ['resultat' => 'ok', 'avant' => $t];
        });
    }

    /** Ouvre ou ferme les réservations. Faux si le trajet n'était pas dans l'état attendu. */
    public function changerStatut(int $id, string $de, string $vers, string $maintenant): bool
    {
        $stmt = $this->pdo->prepare('UPDATE ' . self::T . ' SET statut = ?, modifie_le = ? WHERE id = ? AND statut = ?');
        $stmt->execute([$vers, $maintenant, $id, $de]);

        return $stmt->rowCount() === 1;
    }

    /**
     * Annule le trajet et toutes ses réservations.
     * @return list<array<string, mixed>>|null les passagers qui avaient une place, ou null si déjà annulé
     */
    public function annuler(int $id, string $maintenant): ?array
    {
        return $this->transaction(function () use ($id, $maintenant): ?array {
            $t = $this->verrouillerTrajet($id);
            if ($t === null || $t['statut'] === self::ANNULE) {
                return null;
            }
            $stmt = $this->pdo->prepare('SELECT * FROM ' . self::P . ' WHERE trajet_id = ? AND statut = ? ORDER BY id FOR UPDATE');
            $stmt->execute([$id, self::RESERVEE]);
            $passagers = $stmt->fetchAll();

            $this->pdo->prepare('UPDATE ' . self::P . ' SET statut = ?, modifie_le = ? WHERE trajet_id = ? AND statut = ?')
                ->execute([self::ANNULEE, $maintenant, $id, self::RESERVEE]);
            $this->pdo->prepare('UPDATE ' . self::T . ' SET statut = ?, places_prises = 0, modifie_le = ? WHERE id = ?')
                ->execute([self::ANNULE, $maintenant, $id]);

            return $passagers;
        });
    }

    // ------------------------------------------------------------------ places

    /** Passagers du trajet : réservations en cours, ou celles annulées avec le trajet. */
    public function passagers(int $trajetId, string $statut = self::RESERVEE): array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM ' . self::P . ' WHERE trajet_id = ? AND statut = ? ORDER BY id');
        $stmt->execute([$trajetId, $statut]);

        return $stmt->fetchAll();
    }

    public function place(int $id): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::P . ' WHERE id = ?', [$id]);
    }

    public function placeParJeton(string $empreinte): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::P . ' WHERE jeton_hash = ?', [$empreinte]);
    }

    public function placeParEnvoi(string $envoiId): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::P . ' WHERE envoi_id = ?', [$envoiId]);
    }

    /**
     * Réserve des places, d'un seul bloc.
     * @param array<string, mixed> $d données validées (prenom, courriel, telephone, places)
     * @return array{resultat: string, libres?: int, place_id?: int}
     *   resultat : ok, introuvable, clos, complet, deja, conducteur
     */
    public function reserver(int $trajetId, array $d, string $envoiId, string $empreinte, string $maintenant): array
    {
        return $this->transaction(function () use ($trajetId, $d, $envoiId, $empreinte, $maintenant): array {
            $t = $this->verrouillerTrajet($trajetId);
            if ($t === null || $t['statut'] === self::ANNULE) {
                return ['resultat' => 'introuvable'];
            }
            $libres = Formats::libres($t);
            if ($t['statut'] !== self::OUVERT) {
                return ['resultat' => 'clos', 'libres' => 0];
            }
            if (mb_strtolower((string) $t['courriel']) === mb_strtolower((string) $d['courriel'])) {
                return ['resultat' => 'conducteur', 'libres' => $libres];
            }
            $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM ' . self::P . ' WHERE trajet_id = ? AND statut = ? AND courriel = ?');
            $stmt->execute([$trajetId, self::RESERVEE, $d['courriel']]);
            if ((int) $stmt->fetchColumn() > 0) {
                return ['resultat' => 'deja', 'libres' => $libres];
            }
            if ($d['places'] > $libres) {
                return ['resultat' => 'complet', 'libres' => $libres];
            }

            // Essais automatiques seulement : élargit la fenêtre entre la lecture et l'écriture.
            if ($this->pauseEssaiMs > 0) {
                usleep($this->pauseEssaiMs * 1000);
            }

            $this->pdo->prepare(
                'INSERT INTO ' . self::P . ' (trajet_id, envoi_id, jeton_hash, prenom, courriel, telephone, places, statut, cree_le, modifie_le)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                $trajetId, $envoiId, $empreinte, $d['prenom'], $d['courriel'], $d['telephone'], $d['places'],
                self::RESERVEE, $maintenant, $maintenant,
            ]);
            $placeId = (int) $this->pdo->lastInsertId();

            // Deuxième garde : la mise à jour ne passe que s'il reste assez de places.
            $maj = $this->pdo->prepare(
                'UPDATE ' . self::T . ' SET places_prises = places_prises + ?, modifie_le = ?
                  WHERE id = ? AND statut = ? AND places_prises + ? <= places'
            );
            $maj->execute([$d['places'], $maintenant, $trajetId, self::OUVERT, $d['places']]);
            if ($maj->rowCount() !== 1) {
                throw new \RuntimeException('Réservation refusée par la garde des places : trajet ' . $trajetId);
            }

            return ['resultat' => 'ok', 'place_id' => $placeId, 'libres' => $libres - $d['places']];
        });
    }

    /**
     * Libère les places d'un passager.
     * @return array{resultat: string, trajet?: array<string, mixed>}
     *   resultat : ok, deja (déjà libérée ou trajet annulé), introuvable
     */
    public function liberer(int $placeId, string $maintenant): array
    {
        $place = $this->place($placeId);
        if ($place === null) {
            return ['resultat' => 'introuvable'];
        }

        return $this->transaction(function () use ($place, $maintenant): array {
            $t = $this->verrouillerTrajet((int) $place['trajet_id']);
            $stmt = $this->pdo->prepare('SELECT * FROM ' . self::P . ' WHERE id = ? FOR UPDATE');
            $stmt->execute([(int) $place['id']]);
            $p = $stmt->fetch();
            if ($t === null || !$p) {
                return ['resultat' => 'introuvable'];
            }
            if ($p['statut'] !== self::RESERVEE) {
                return ['resultat' => 'deja', 'trajet' => $t];
            }
            $this->pdo->prepare('UPDATE ' . self::P . ' SET statut = ?, modifie_le = ? WHERE id = ?')
                ->execute([self::LIBEREE, $maintenant, (int) $p['id']]);
            $prises = max(0, (int) $t['places_prises'] - (int) $p['places']);
            $this->pdo->prepare('UPDATE ' . self::T . ' SET places_prises = ?, modifie_le = ? WHERE id = ?')
                ->execute([$prises, $maintenant, (int) $t['id']]);
            $t['places_prises'] = $prises;

            return ['resultat' => 'ok', 'trajet' => $t];
        });
    }

    // ------------------------------------------------------------------ effacement

    /** @return array{trajets: int, places: int} */
    public function compter(): array
    {
        return [
            'trajets' => (int) $this->pdo->query('SELECT COUNT(*) FROM ' . self::T)->fetchColumn(),
            'places' => (int) $this->pdo->query('SELECT COUNT(*) FROM ' . self::P)->fetchColumn(),
        ];
    }

    /** Efface toutes les données du covoiturage. @return array{trajets: int, places: int} */
    public function purger(): array
    {
        return $this->transaction(function (): array {
            $places = $this->pdo->exec('DELETE FROM ' . self::P);
            $trajets = $this->pdo->exec('DELETE FROM ' . self::T);

            return ['trajets' => (int) $trajets, 'places' => (int) $places];
        });
    }

    public static function estDoublon(\PDOException $e): bool
    {
        return $e->getCode() === '23000' && (int) ($e->errorInfo[1] ?? 0) === 1062;
    }

    // ------------------------------------------------------------------ outils

    private function verrouillerTrajet(int $id): ?array
    {
        return $this->ligne('SELECT * FROM ' . self::T . ' WHERE id = ? FOR UPDATE', [$id]);
    }

    private function ligne(string $sql, array $params): ?array
    {
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        $ligne = $stmt->fetch();

        return $ligne ?: null;
    }

    /**
     * Exécute $travail dans une transaction. Un interblocage ou une attente de
     * verrou trop longue est retenté deux fois, après une courte pause.
     */
    private function transaction(callable $travail): mixed
    {
        for ($essai = 1; ; $essai++) {
            $this->pdo->beginTransaction();
            try {
                $resultat = $travail();
                $this->pdo->commit();

                return $resultat;
            } catch (\Throwable $e) {
                if ($this->pdo->inTransaction()) {
                    $this->pdo->rollBack();
                }
                if ($essai < 3 && $e instanceof \PDOException && self::estConflit($e)) {
                    usleep(random_int(20, 120) * 1000);
                    continue;
                }
                throw $e;
            }
        }
    }

    private static function estConflit(\PDOException $e): bool
    {
        $code = (int) ($e->errorInfo[1] ?? 0);

        return $code === 1213 || $code === 1205 || $e->getCode() === '40001';
    }
}
