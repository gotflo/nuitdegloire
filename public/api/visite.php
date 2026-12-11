<?php
declare(strict_types=1);

// Mesure des visites : reçoit un petit envoi du navigateur à chaque page vue
// (src/scripts/visite.js) et ajoute 1 aux totaux du jour. Sans cookie, sans identifiant,
// sans adresse IP enregistrée. Voir _visites/Compteur.php et documentation/visites.md.
//
// Répond toujours 204, sans contenu, même quand rien n'est compté ou en cas d'erreur :
// la page n'attend jamais cette réponse.

ini_set('display_errors', '0');
http_response_code(204);
header('Cache-Control: no-store');

use Evh\Database;
use Evh\Http;
use Ndg\Visites\Compteur;

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    exit;
}
$bootstrap = dirname(__DIR__, 2) . '/api/_lib/bootstrap.php';
if (!is_file($bootstrap)) {
    exit;
}
$config = require $bootstrap;
require __DIR__ . '/_visites/Compteur.php';

// Robots, aperçus de liens et navigateurs pilotés par un programme : jamais comptés.
$agent = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($agent === '' || Compteur::estRobot($agent)) {
    exit;
}
// « Ne pas me suivre » (Do Not Track) et Global Privacy Control : respectés.
if (($_SERVER['HTTP_DNT'] ?? '') === '1' || ($_SERVER['HTTP_SEC_GPC'] ?? '') === '1') {
    exit;
}
// Seulement depuis le site lui-même.
if (!Http::isAllowedOrigin($config)) {
    exit;
}

$nouveau = ($_POST['n'] ?? '') === '1';
$premierDuJour = $nouveau || ($_POST['j'] ?? '') === '1';

try {
    // jour au fuseau de Chicoutimi (réglé par la bibliothèque : America/Toronto)
    $jour = date('Y-m-d');
    $compteur = new Compteur(Database::connect($config));
    $mesures = [['vues', Compteur::page((string) ($_POST['p'] ?? ''))]];
    if ($premierDuJour) {
        $mesures[] = ['visiteurs', ''];
        $mesures[] = ['sources', $compteur->sourceAdmise($jour, Compteur::source((string) ($_POST['s'] ?? '')))];
        $mesures[] = ['appareils', Compteur::appareil((string) ($_POST['a'] ?? ''))];
    }
    if ($nouveau) {
        $mesures[] = ['nouveaux', ''];
    }
    $compteur->compter($jour, $mesures);
} catch (\Throwable $e) {
    error_log('Nuit de Gloire, mesure des visites : ' . $e->getMessage());
}
