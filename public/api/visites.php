<?php
declare(strict_types=1);

// Les chiffres des visites, sur une page privée : /api/visites.php?cle=...
// La clé n'est écrite nulle part en clair sur le serveur : evh_private/.env garde seulement
// son empreinte SHA-256 (NDG_VISITES_CLE_SHA256). Sans la bonne clé, la page répond
// « introuvable ». Voir documentation/visites.md (changer la clé).

ini_set('display_errors', '0');
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');

use Evh\Database;
use Ndg\Visites\Compteur;

/** Page introuvable : la même que pour une adresse qui n'existe pas. */
function introuvable(): never
{
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    $page = dirname(__DIR__) . '/404.html';
    if (is_file($page)) {
        readfile($page);
    } else {
        echo 'Page introuvable';
    }
    exit;
}

$bootstrap = dirname(__DIR__, 2) . '/api/_lib/bootstrap.php';
if (!is_file($bootstrap)) {
    introuvable();
}
$config = require $bootstrap;
require __DIR__ . '/_visites/Compteur.php';

$attendu = strtolower(trim($config->get('NDG_VISITES_CLE_SHA256')));
$cle = (string) ($_GET['cle'] ?? '');
if (strlen($attendu) !== 64 || strlen($cle) < 24 || !hash_equals($attendu, hash('sha256', $cle))) {
    introuvable();
}

$aujourdhui = date('Y-m-d');
$il7jours = date('Y-m-d', strtotime('-6 days'));
$il30jours = date('Y-m-d', strtotime('-29 days'));
$erreur = false;
try {
    $c = new Compteur(Database::connect($config));
    $premier = $c->premierJour();
    $differents = $c->total('nouveaux');
    $vuesTotal = $c->total('vues');
    $jours = $c->parJour(date('Y-m-d', strtotime('-59 days')));
    $semaineNouveaux = $c->total('nouveaux', $il7jours);
    $semaineVisiteurs = $c->total('visiteurs', $il7jours);
    $pages = $c->parCle('vues');
    $sources = $c->parCle('sources');
    $appareils = $c->parCle('appareils');
} catch (\Throwable $e) {
    error_log('Nuit de Gloire, chiffres des visites : ' . $e->getMessage());
    $erreur = true;
}

// ------------------------------------------------------------------ mise en forme

$h = static fn (string $t): string => htmlspecialchars($t, ENT_QUOTES, 'UTF-8');
$nb = static fn (int $n): string => number_format($n, 0, ',', "\u{202F}");
$joursSemaine = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
$mois = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
$date = static function (string $jour, bool $avecJour = true) use ($joursSemaine, $mois): string {
    $t = strtotime($jour . ' 12:00');
    $texte = ((int) date('j', $t) === 1 ? '1er' : date('j', $t)) . ' ' . $mois[(int) date('n', $t)];
    if ((int) date('Y', $t) !== (int) date('Y')) {
        $texte .= ' ' . date('Y', $t);
    }

    return $avecJour ? $joursSemaine[(int) date('w', $t)] . ' ' . $texte : $texte;
};
/** Une liste « nom, nombre, barre » triée. */
$liste = static function (array $valeurs, callable $nom) use ($h, $nb): string {
    if ($valeurs === []) {
        return '<p class="vide">Rien pour le moment.</p>';
    }
    $max = max($valeurs) ?: 1;
    $total = array_sum($valeurs) ?: 1;
    $html = '<ul class="liste">';
    foreach ($valeurs as $cle => $n) {
        $html .= '<li><span class="nom">' . $h($nom((string) $cle)) . '</span><span class="nb">' . $nb($n)
            . ' <small>(' . round($n * 100 / $total) . "\u{202F}%)</small></span>"
            . '<span class="barre" style="--l:' . round($n * 100 / $max, 1) . '%"></span></li>';
    }

    return $html . '</ul>';
};
$nomSource = static fn (string $s): string => match ($s) {
    'direct' => 'Accès direct (lien ouvert dans une application, favori, adresse tapée)',
    'autre' => 'Autre',
    'facebook' => 'Facebook',
    'instagram' => 'Instagram',
    'whatsapp' => 'WhatsApp',
    'messenger' => 'Messenger',
    'google' => 'Google',
    'bing' => 'Bing',
    'youtube' => 'YouTube',
    'tiktok' => 'TikTok',
    'x (twitter)' => 'X (Twitter)',
    "site de l'église" => "Site de l'église",
    default => $s,
};

header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="fr-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Visites du site | Nuit de Gloire 26-27</title>
<link rel="icon" href="/favicon.ico">
<style>
  :root { --nuit: #29170f; --nuit-2: #331e14; --nuit-3: #3e2419; --champagne: #e6cfa3; --papier: #f3e8d4; --terracotta: #c05c33; --terracotta-clair: #dd7d52; --or: #d8b23f; --doux: rgba(230, 207, 163, 0.72); }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--nuit); color: var(--champagne); font: 400 1.05rem/1.5 Georgia, 'Times New Roman', serif; }
  main { max-width: 60rem; margin: 0 auto; padding: clamp(1.5rem, 5vw, 3.5rem) clamp(1rem, 4vw, 2rem) 4rem; }
  h1 { font-size: clamp(2rem, 1.4rem + 3vw, 3.2rem); line-height: 1.05; margin: 0.3rem 0 0.6rem; color: var(--papier); font-weight: 600; }
  h2 { font-size: 1.35rem; margin: 2.8rem 0 1rem; color: var(--papier); font-weight: 600; }
  .repere { font: 600 0.75rem/1 system-ui, sans-serif; letter-spacing: 0.16em; text-transform: uppercase; color: var(--or); margin: 0; }
  .maj { color: var(--doux); margin: 0; }
  .cartes { display: grid; gap: 1rem; margin-top: 2rem; }
  @media (min-width: 480px) { .cartes { grid-template-columns: 1fr 1fr; } }
  @media (min-width: 900px) { .cartes { grid-template-columns: repeat(4, 1fr); } }
  .carte { background: var(--nuit-2); border: 1px solid rgba(230, 207, 163, 0.12); border-radius: 12px; padding: 1.2rem 1.3rem; }
  .carte.forte { background: linear-gradient(160deg, rgba(192, 92, 51, 0.35), var(--nuit-2) 70%); border-color: rgba(221, 125, 82, 0.4); }
  .carte .titre { font: 600 0.82rem/1.3 system-ui, sans-serif; letter-spacing: 0.04em; color: var(--doux); margin: 0; }
  .carte .chiffre { font-size: clamp(2.2rem, 1.8rem + 2vw, 3rem); line-height: 1.1; color: var(--papier); margin: 0.35rem 0 0.2rem; font-weight: 600; }
  .carte .detail { font-size: 0.92rem; color: var(--doux); margin: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 0.98rem; }
  th, td { padding: 0.55rem 0.5rem; border-bottom: 1px solid rgba(230, 207, 163, 0.1); text-align: right; }
  th:first-child, td:first-child { text-align: left; }
  th { font: 600 0.78rem/1.2 system-ui, sans-serif; color: var(--doux); letter-spacing: 0.04em; }
  td.barre-cell { width: 30%; }
  .mini { display: block; height: 0.5rem; border-radius: 99px; background: var(--terracotta); width: var(--l); min-width: 2px; }
  tr.aujourdhui td { color: var(--papier); font-weight: 600; }
  .tableau { overflow-x: auto; }
  .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.75rem; }
  .liste li { display: grid; grid-template-columns: 1fr auto; gap: 0.25rem 1rem; }
  .liste .nb { color: var(--papier); font-weight: 600; }
  .liste small { color: var(--doux); font-weight: 400; }
  .liste .barre { grid-column: 1 / -1; height: 0.45rem; border-radius: 99px; background: linear-gradient(90deg, var(--terracotta), var(--terracotta-clair)); width: var(--l); min-width: 2px; }
  .colonnes { display: grid; gap: 0 3rem; }
  @media (min-width: 760px) { .colonnes { grid-template-columns: 1fr 1fr; } }
  .note { margin-top: 3rem; padding: 1.2rem 1.4rem; border-left: 2px solid var(--terracotta); background: rgba(51, 30, 20, 0.6); color: var(--doux); font-size: 0.95rem; }
  .note p { margin: 0 0 0.6rem; } .note p:last-child { margin: 0; }
  .vide { color: var(--doux); }
  a { color: var(--or); }
  .actions { margin-top: 1.4rem; display: flex; gap: 1rem; flex-wrap: wrap; font: 500 0.95rem/1 system-ui, sans-serif; }
</style>
</head>
<body>
<main>
  <p class="repere">Nuit de Gloire 26-27</p>
  <h1>Visites du site</h1>
  <p class="maj">Chiffres à jour au <?= $h($date($aujourdhui, false)) ?>, <?= $h(date('G') . ' h ' . date('i')) ?><?= !$erreur && $premier ? ', comptés depuis le ' . $h($date($premier, false)) : '' ?>.</p>
  <p class="actions"><a href="">Actualiser</a><a href="/">Voir le site</a></p>

<?php if ($erreur): ?>
  <div class="note"><p>Les chiffres ne peuvent pas être lus pour le moment. Réessaie dans quelques minutes.</p></div>
<?php else:
    $jourAuj = $jours[$aujourdhui] ?? ['visiteurs' => 0, 'nouveaux' => 0, 'vues' => 0];
?>
  <div class="cartes">
    <div class="carte forte">
      <p class="titre">Visiteurs différents</p>
      <p class="chiffre"><?= $nb($differents) ?></p>
      <p class="detail">depuis le début, chaque téléphone ou ordinateur compté une seule fois</p>
    </div>
    <div class="carte">
      <p class="titre">Aujourd'hui</p>
      <p class="chiffre"><?= $nb($jourAuj['visiteurs']) ?></p>
      <p class="detail">visiteurs, dont <?= $nb($jourAuj['nouveaux']) ?> nouveau<?= $jourAuj['nouveaux'] > 1 ? 'x' : '' ?></p>
    </div>
    <div class="carte">
      <p class="titre">7 derniers jours</p>
      <p class="chiffre"><?= $nb($semaineNouveaux) ?></p>
      <p class="detail">nouveaux visiteurs (<?= $nb($semaineVisiteurs) ?> visites en comptant ceux qui reviennent un autre jour)</p>
    </div>
    <div class="carte">
      <p class="titre">Pages vues</p>
      <p class="chiffre"><?= $nb($vuesTotal) ?></p>
      <p class="detail">depuis le début<?= $differents > 0 ? ', soit ' . $h(number_format($vuesTotal / $differents, 1, ',', '')) . ' par visiteur' : '' ?></p>
    </div>
  </div>

  <h2>Jour par jour</h2>
<?php if ($jours === []): ?>
  <p class="vide">Aucune visite comptée pour le moment.</p>
<?php else:
    $maxJour = max(array_map(static fn ($j) => $j['visiteurs'], $jours)) ?: 1;
?>
  <div class="tableau">
  <table>
    <thead><tr><th scope="col">Jour</th><th scope="col">Visiteurs</th><th scope="col">dont nouveaux</th><th scope="col">Pages vues</th><th class="barre-cell" aria-hidden="true"></th></tr></thead>
    <tbody>
<?php foreach ($jours as $jour => $j): ?>
      <tr<?= $jour === $aujourdhui ? ' class="aujourdhui"' : '' ?>>
        <td><?= $jour === $aujourdhui ? "Aujourd'hui" : $h(ucfirst($date($jour))) ?></td>
        <td><?= $nb($j['visiteurs']) ?></td>
        <td><?= $nb($j['nouveaux']) ?></td>
        <td><?= $nb($j['vues']) ?></td>
        <td class="barre-cell" aria-hidden="true"><span class="mini" style="--l:<?= round($j['visiteurs'] * 100 / $maxJour, 1) ?>%"></span></td>
      </tr>
<?php endforeach; ?>
    </tbody>
  </table>
  </div>
<?php endif; ?>

  <div class="colonnes">
    <section>
      <h2>Pages les plus vues</h2>
      <?= $liste($pages, static fn (string $p): string => Compteur::PAGES[$p] ?? 'Autre adresse') ?>
    </section>
    <section>
      <h2>D'où viennent les visiteurs</h2>
      <?= $liste($sources, $nomSource) ?>
      <h2>Avec quel appareil</h2>
      <?= $liste($appareils, static fn (string $a): string => Compteur::APPAREILS[$a] ?? $a) ?>
    </section>
  </div>
<?php endif; ?>

  <div class="note">
    <p><strong>Comment on compte.</strong> Un même téléphone ou ordinateur n'est compté qu'une fois comme visiteur différent. S'il revient un autre jour, il compte parmi les visiteurs de ce jour-là, mais pas comme nouveau. La source et l'appareil sont relevés à la première page de la journée.</p>
    <p>Les chiffres sont un peu approximatifs : une personne qui vient sur son téléphone puis sur son ordinateur compte deux fois, tout comme la navigation privée ou un navigateur dont on a effacé les données. Les robots ne sont pas comptés, ni les personnes qui ont demandé à leur navigateur de ne pas être suivies.</p>
    <p>Aucun cookie, aucune adresse IP, aucun identifiant : seulement des totaux par jour.</p>
    <p id="equipe" hidden>Ce téléphone ou cet ordinateur a ouvert cette page : tes propres visites sur le site ne sont plus comptées.</p>
  </div>
</main>
<script>
  // Un appareil de l'équipe ne gonfle pas les chiffres (voir src/scripts/visite.js).
  try { localStorage.setItem('ndg-visite-equipe', '1'); document.getElementById('equipe').hidden = false; } catch (e) {}
</script>
</body>
</html>
