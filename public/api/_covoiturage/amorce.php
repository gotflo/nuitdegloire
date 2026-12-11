<?php
declare(strict_types=1);

// Point de départ commun du covoiturage (API et ligne de commande).
//
// Charge la bibliothèque du site principal (public_html/api/_lib : configuration
// privée, base de données, courriels, limite d'envois), puis les classes de ce
// dossier (espace de noms Ndg\Covoiturage). Ce dossier est fermé au web par son
// propre .htaccess.
//
// Renvoie la configuration (Evh\Config), ou null si la bibliothèque est absente.

// public_html/nuitdegloire/api/_covoiturage : trois niveaux plus haut, public_html.
$bibliotheque = dirname(__DIR__, 3) . '/api/_lib/bootstrap.php';
if (!is_file($bibliotheque)) {
    return null;
}

$config = require $bibliotheque;

spl_autoload_register(static function (string $classe): void {
    $prefixe = 'Ndg\\Covoiturage\\';
    if (strncmp($classe, $prefixe, strlen($prefixe)) !== 0) {
        return;
    }
    $fichier = __DIR__ . '/' . str_replace('\\', '/', substr($classe, strlen($prefixe))) . '.php';
    if (is_file($fichier)) {
        require $fichier;
    }
});

return $config;
