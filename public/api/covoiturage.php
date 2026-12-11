<?php
declare(strict_types=1);

// Covoiturage de la Nuit de Gloire (page /covoiturage, « Venir ensemble »).
// Toute la logique est dans _covoiturage/ (dossier fermé au web). Elle réutilise
// la bibliothèque du site principal (public_html/api/_lib) et sa configuration
// privée (evh_private/.env) : voir documentation/covoiturage.md.

ini_set('display_errors', '0');
set_time_limit(60);
// Une fois l'enregistrement fait, les courriels partent même si la page est fermée entre-temps.
ignore_user_abort(true);

$config = require __DIR__ . '/_covoiturage/amorce.php';
if ($config === null) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode([
        'ok' => false,
        'code' => 'indisponible',
        'message' => "Le covoiturage n'est pas disponible pour le moment. Réessaie dans quelques minutes.",
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

(new Ndg\Covoiturage\Controleur($config))->traiter();
