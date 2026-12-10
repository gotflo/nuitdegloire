<?php
declare(strict_types=1);

// Réception d'un témoignage envoyé depuis la page Témoignages.
// Le témoignage part par courriel à l'équipe ; rien n'est publié automatiquement.
//
// Réutilise la bibliothèque du site principal (public_html/api/_lib) et sa
// configuration privée (evh_private/.env) :
//   NDG_EMAIL_TO  adresse(s) de l'équipe, séparées par des virgules (obligatoire)
//   NDG_EMAIL_BCC copie cachée (facultatif)

ini_set('display_errors', '0');

use Evh\Http;
use Evh\Mailer;
use Evh\MailMessage;
use Evh\RateLimiter;

$bootstrap = dirname(__DIR__, 2) . '/api/_lib/bootstrap.php';
if (!is_file($bootstrap)) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'message' => "L'envoi n'est pas disponible pour le moment."], JSON_UNESCAPED_UNICODE);
    exit;
}
$config = require $bootstrap;

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Http::json(405, ['ok' => false, 'message' => 'Méthode non autorisée.']);
}
if (!Http::isAllowedOrigin($config)) {
    Http::json(403, ['ok' => false, 'message' => "Cette demande n'est pas autorisée."]);
}

// Robot : champ caché rempli, ou formulaire envoyé en moins de 4 secondes.
// « ouvert » est la durée passée sur le formulaire, mesurée par le navigateur (en millisecondes) :
// on ne compare jamais l'horloge de l'appareil à celle du serveur.
$trap = (string) ($_POST['site_web'] ?? '');
$elapsed = (int) ($_POST['ouvert'] ?? 0);
if ($trap !== '' || ($elapsed > 0 && $elapsed < 4000)) {
    Http::json(200, ['ok' => true]);
}

$clean = static function (string $key, int $max): string {
    $value = trim((string) ($_POST[$key] ?? ''));
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
    return mb_substr($value, 0, $max);
};

$prenom = $clean('prenom', 80);
$contact = $clean('contact', 120);
$ville = $clean('ville', 80);
$texte = $clean('temoignage', 4000);
$accord = ($_POST['accord'] ?? '') === 'oui';
$anonyme = ($_POST['anonyme'] ?? '') === 'oui';

$errors = [];
if ($prenom === '') {
    $errors['prenom'] = 'Indique ton prénom.';
}
if (mb_strlen($texte) < 20) {
    $errors['temoignage'] = 'Raconte-nous un peu plus (au moins une phrase ou deux).';
}
$replyTo = null;
if ($contact !== '') {
    if (str_contains($contact, '@')) {
        if (!filter_var($contact, FILTER_VALIDATE_EMAIL)) {
            $errors['contact'] = "Cette adresse courriel ne semble pas valide.";
        } else {
            $replyTo = $contact;
        }
    } elseif (strlen(preg_replace('/\D/', '', $contact) ?? '') < 10) {
        $errors['contact'] = 'Indique un courriel ou un numéro de téléphone complet.';
    }
}
if ($errors) {
    Http::json(422, ['ok' => false, 'message' => 'Il manque quelque chose.', 'errors' => $errors]);
}

// La limite ne compte que les envois complets, pas les erreurs de saisie.
$limiter = new RateLimiter($config);
if (!$limiter->attempt('ndg-temoignage:' . Http::clientIp(), 5, 3600)) {
    Http::json(429, ['ok' => false, 'message' => 'Tu as déjà envoyé plusieurs messages. Réessaie dans une heure, ou écris-nous à contact@evhca.com.']);
}

$to = $config->list('NDG_EMAIL_TO');
if (!$to) {
    Http::json(503, ['ok' => false, 'message' => "L'envoi n'est pas encore ouvert. Écris-nous à contact@evhca.com, ça nous fera plaisir."]);
}

$h = static fn (string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
$publication = $accord
    ? ($anonyme ? 'Oui, sans mon nom' : 'Oui, avec mon prénom')
    : 'Non, seulement pour l\'équipe';

$rows = [
    'Prénom' => $prenom,
    'Ville ou assemblée' => $ville !== '' ? $ville : 'Non précisé',
    'Pour le joindre' => $contact !== '' ? $contact : 'Non précisé',
    'Publication sur le site' => $publication,
];

$html = '<div style="font-family:Georgia,serif;color:#2b1a12;max-width:620px">'
    . '<p style="font-size:15px">Un nouveau témoignage est arrivé par le site de la Nuit de Gloire.</p>'
    . '<table style="border-collapse:collapse;font-size:14px;margin:12px 0">';
foreach ($rows as $label => $value) {
    $html .= '<tr><td style="padding:4px 14px 4px 0;color:#8a5a3c">' . $h($label) . '</td><td style="padding:4px 0">' . $h($value) . '</td></tr>';
}
$html .= '</table><div style="border-left:3px solid #C05C33;padding:8px 14px;font-size:16px;line-height:1.6;white-space:pre-wrap">'
    . $h($texte) . '</div>'
    . '<p style="font-size:13px;color:#8a5a3c;margin-top:18px">Rien n\'est publié automatiquement. '
    . ($replyTo ? 'Répondre à ce courriel écrit directement à la personne.' : '') . '</p></div>';

$text = "Un nouveau témoignage est arrivé par le site de la Nuit de Gloire.\n\n";
foreach ($rows as $label => $value) {
    $text .= $label . ' : ' . $value . "\n";
}
$text .= "\n" . $texte . "\n";

try {
    (new Mailer($config))->send(new MailMessage(
        to: $to,
        subject: 'Témoignage Nuit de Gloire : ' . $prenom,
        html: $html,
        text: $text,
        replyTo: $replyTo,
        bcc: $config->list('NDG_EMAIL_BCC'),
        fromName: 'Nuit de Gloire Chicoutimi',
    ));
} catch (\Throwable $e) {
    error_log('[nuitdegloire] temoignage : ' . $e->getMessage());
    Http::json(500, ['ok' => false, 'message' => "Ton message n'a pas pu partir. Réessaie dans un instant, ou écris-nous à contact@evhca.com."]);
}

Http::json(200, ['ok' => true]);
