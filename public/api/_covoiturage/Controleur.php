<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use Evh\Config;
use Evh\Http;
use Evh\Logger;

/**
 * Couche HTTP de /api/covoiturage.php.
 *
 *   GET                       liste publique des trajets
 *   POST action=proposer      nouveau trajet
 *   POST action=rejoindre     réserver des places
 *   POST action=trajet        le conducteur ouvre son lien privé (jeton)
 *   POST action=modifier      ... change l'heure, les places, le retour, le mot
 *   POST action=fermer        ... ferme les réservations
 *   POST action=rouvrir       ... les rouvre
 *   POST action=annuler       ... annule le trajet (les passagers sont prévenus)
 *   POST action=place         le passager ouvre son lien privé (jeton)
 *   POST action=liberer       ... libère sa place (le conducteur est prévenu)
 *
 * Les liens privés passent toujours par POST : jamais dans une adresse, donc
 * jamais dans les journaux du serveur.
 */
final class Controleur
{
    private const TAILLE_MAX = 16384;

    public function __construct(private readonly Config $config)
    {
    }

    public function traiter(): never
    {
        $journal = new Logger($this->config);
        $methode = $_SERVER['REQUEST_METHOD'] ?? '';

        if (!in_array($methode, ['GET', 'HEAD', 'POST'], true)) {
            header('Allow: GET, POST');
            Http::json(405, ['ok' => false, 'code' => 'methode', 'message' => 'Méthode non autorisée.']);
        }

        $action = 'liste';
        if ($methode === 'POST') {
            if (!Http::isAllowedOrigin($this->config)) {
                $journal->info('Covoiturage : origine refusée', ['origin' => mb_substr((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), 0, 120)]);
                Http::json(403, ['ok' => false, 'code' => 'origine', 'message' => "Cette demande n'est pas autorisée."]);
            }
            if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > self::TAILLE_MAX) {
                Http::json(413, ['ok' => false, 'code' => 'trop_gros', 'message' => 'Ta demande est trop longue. Raccourcis ton mot, puis réessaie.']);
            }
            $action = is_string($_POST['action'] ?? null) ? $_POST['action'] : '';

            // Champ piège invisible : seuls les robots le remplissent. Réponse normale, rien n'est enregistré.
            $piege = $_POST['site_web'] ?? '';
            if (in_array($action, ['proposer', 'rejoindre'], true) && (!is_string($piege) || $piege !== '')) {
                $journal->info('Covoiturage : envoi ignoré (champ piège rempli)', ['action' => $action]);
                Http::json(200, ['ok' => true]);
            }
        }

        try {
            $service = Service::depuisConfig($this->config);
            $service->purgerSiEchu();
            $resultat = match ($action) {
                'liste' => $service->liste(),
                'proposer' => $service->proposer($_POST),
                'rejoindre' => $service->rejoindre($_POST),
                'trajet' => $service->voirTrajet($_POST),
                'modifier' => $service->modifierTrajet($_POST),
                'fermer' => $service->reservationsTrajet($_POST, false),
                'rouvrir' => $service->reservationsTrajet($_POST, true),
                'annuler' => $service->annulerTrajet($_POST),
                'place' => $service->voirPlace($_POST),
                'liberer' => $service->libererPlace($_POST),
                default => ['status' => 400, 'body' => ['ok' => false, 'code' => 'action', 'message' => "Cette demande n'est pas reconnue."]],
            };
        } catch (\PDOException $e) {
            $journal->error('Covoiturage : base de données indisponible', ['action' => $action, 'erreur' => mb_substr($e->getMessage(), 0, 300)]);
            Http::json(503, [
                'ok' => false,
                'code' => 'indisponible',
                'message' => "Le covoiturage n'est pas disponible pour le moment. Réessaie dans quelques minutes.",
            ]);
        } catch (\Throwable $e) {
            $journal->error('Covoiturage en échec', ['action' => $action, 'type' => $e::class, 'erreur' => mb_substr($e->getMessage(), 0, 300)]);
            Http::json(500, [
                'ok' => false,
                'code' => 'erreur',
                'message' => "Un problème technique de notre côté a empêché ta demande. Réessaie dans quelques minutes.",
            ]);
        }

        Http::json($resultat['status'], $resultat['body']);
    }
}
