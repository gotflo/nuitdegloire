<?php
declare(strict_types=1);

// Effacement des données du covoiturage (trajets et places réservées).
// Ligne de commande seulement, par exemple dans une tâche Cron quotidienne :
//   php /home/<compte>/domains/vasesdhonneurchicoutimi.org/public_html/nuitdegloire/api/_covoiturage/cli/purger.php
//
// Sans option : efface tout si la date d'effacement est passée (NDG_COVOIT_PURGE,
// le 15 janvier 2027 par défaut), sinon ne touche à rien.
//   --maintenant  efface tout de suite, même avant cette date
//   --compter     affiche seulement ce qui reste en base

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$config = require dirname(__DIR__) . '/amorce.php';
if ($config === null) {
    fwrite(STDERR, "Bibliothèque du site principal introuvable (public_html/api/_lib).\n");
    exit(1);
}

$options = array_slice($argv, 1);
$inconnues = array_diff($options, ['--maintenant', '--compter']);
if ($inconnues) {
    fwrite(STDERR, 'Option inconnue : ' . implode(' ', $inconnues) . "\nOptions : --maintenant, --compter\n");
    exit(2);
}

$reglages = new Ndg\Covoiturage\Reglages($config);
try {
    $depot = new Ndg\Covoiturage\Depot(Evh\Database::connect($config));

    if (in_array('--compter', $options, true)) {
        $n = $depot->compter();
        printf("En base : %d trajet(s), %d place(s) réservée(s).\n", $n['trajets'], $n['places']);
        exit(0);
    }

    if (!in_array('--maintenant', $options, true) && !$reglages->purgeEchue()) {
        printf(
            "Rien n'est effacé avant le %s. Pour tout effacer tout de suite : --maintenant\n",
            Ndg\Covoiturage\Formats::date($reglages->purge())
        );
        exit(0);
    }

    $n = $depot->purger();
    (new Evh\Logger($config))->info('Covoiturage : données effacées (ligne de commande)', $n);
    printf("Effacé : %d trajet(s), %d place(s) réservée(s).\n", $n['trajets'], $n['places']);
} catch (\Throwable $e) {
    fwrite(STDERR, 'Échec : ' . $e->getMessage() . "\n");
    exit(1);
}
