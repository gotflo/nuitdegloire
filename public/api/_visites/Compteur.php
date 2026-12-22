<?php
declare(strict_types=1);

namespace Ndg\Visites;

use PDO;
use PDOException;

/**
 * Mesure des visites du site de la Nuit de Gloire, sans cookie et sans identifiant.
 * Voir documentation/visites.md.
 *
 * Une seule table, ndg_visites : des totaux par jour, rien d'autre. Aucune adresse IP,
 * aucun identifiant d'appareil, aucune adresse de page complète n'y est gardé.
 *
 *   vues       pages vues, par page                       (cle = chemin de la page)
 *   visiteurs  appareils venus ce jour-là, une fois chacun (cle vide)
 *   nouveaux   appareils venus pour la première fois      (cle vide)
 *   sources    d'où arrivent les visiteurs du jour        (cle = site d'origine, ou « direct »)
 *   appareils  type d'appareil des visiteurs du jour      (cle = mobile, tablette, ordinateur)
 *
 * Le navigateur sait seul s'il a déjà été compté : il garde la date de son dernier passage
 * compté (localStorage « ndg-visite », voir src/scripts/visite.js) et ne l'envoie jamais.
 * Il dit seulement « première visite » ou « premier passage du jour ».
 */
final class Compteur
{
    public const TABLE = 'ndg_visites';

    /** Les pages du site, avec le nom affiché dans les chiffres. Toute autre adresse devient « autre ». */
    public const PAGES = [
        '/' => 'Accueil',
        '/infos-pratiques' => 'Bon à savoir',
        '/comment-se-rendre' => 'Itinéraire',
        '/covoiturage' => 'Venir ensemble (covoiturage)',
        '/mon-covoiturage' => 'Mon covoiturage',
        '/inviter' => "Inviter quelqu'un",
        '/jy-serai' => "J'y serai",
        '/temoignages' => 'Témoignages',
        '/faire-un-don' => 'Faire un don',
        '/photos' => 'Album photo',
        '/mon-verset' => 'Un verset pour 2027',
        '/confidentialite' => 'Confidentialité',
        '/404' => 'Page introuvable',
    ];

    public const APPAREILS = ['mobile' => 'Téléphone', 'tablette' => 'Tablette', 'ordinateur' => 'Ordinateur'];

    private const MESURES = ['vues', 'visiteurs', 'nouveaux', 'sources', 'appareils'];

    /**
     * Au plus tant de sources différentes par jour : au-delà, une source nouvelle compte comme
     * « autre ». Les pages et les appareils sont déjà des listes fixes : la table ne peut donc
     * pas grossir sans limite, même si un programme envoie n'importe quoi.
     */
    public const SOURCES_PAR_JOUR = 100;

    public function __construct(private readonly PDO $pdo)
    {
    }

    /** Crée la table si elle manque (appelé tout seul au premier envoi). */
    public function installer(): void
    {
        $this->pdo->exec('CREATE TABLE IF NOT EXISTS ' . self::TABLE . ' (
            jour DATE NOT NULL,
            mesure VARCHAR(16) NOT NULL,
            cle VARCHAR(100) NOT NULL DEFAULT \'\',
            n INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (jour, mesure, cle)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    }

    /**
     * Ajoute 1 à chaque total donné, pour le jour donné.
     *
     * @param list<array{0: string, 1: string}> $mesures paires [mesure, cle]
     */
    public function compter(string $jour, array $mesures): void
    {
        $mesures = array_values(array_filter($mesures, static fn ($m) => in_array($m[0], self::MESURES, true)));
        if ($mesures === []) {
            return;
        }
        $sql = 'INSERT INTO ' . self::TABLE . ' (jour, mesure, cle, n) VALUES '
            . implode(', ', array_fill(0, count($mesures), '(?, ?, ?, 1)'))
            . ' ON DUPLICATE KEY UPDATE n = n + 1';
        $valeurs = [];
        foreach ($mesures as [$mesure, $cle]) {
            array_push($valeurs, $jour, $mesure, $cle);
        }
        $this->avecTable(fn () => $this->pdo->prepare($sql)->execute($valeurs));
    }

    /** La source telle quelle si elle est déjà comptée ce jour-là ou s'il reste de la place, sinon « autre ». */
    public function sourceAdmise(string $jour, string $source): string
    {
        if (in_array($source, ['direct', 'autre'], true)) {
            return $source;
        }
        $req = $this->lire(
            'SELECT COUNT(*) AS total, COALESCE(SUM(cle = ?), 0) AS deja FROM ' . self::TABLE . " WHERE jour = ? AND mesure = 'sources'",
            [$source, $jour],
        );
        $l = $req->fetch(PDO::FETCH_ASSOC);

        return ((int) $l['deja'] > 0 || (int) $l['total'] < self::SOURCES_PAR_JOUR) ? $source : 'autre';
    }

    /** Somme d'une mesure, depuis un jour donné (inclus) ou depuis le début. */
    public function total(string $mesure, ?string $depuis = null): int
    {
        return (int) $this->lire(
            'SELECT COALESCE(SUM(n), 0) FROM ' . self::TABLE . ' WHERE mesure = ?' . ($depuis ? ' AND jour >= ?' : ''),
            $depuis ? [$mesure, $depuis] : [$mesure],
        )->fetchColumn();
    }

    /**
     * Totaux d'une mesure par clé (pages, sources, appareils), du plus grand au plus petit.
     *
     * @return array<string, int>
     */
    public function parCle(string $mesure, ?string $depuis = null): array
    {
        $req = $this->lire(
            'SELECT cle, SUM(n) AS n FROM ' . self::TABLE . ' WHERE mesure = ?' . ($depuis ? ' AND jour >= ?' : '')
            . ' GROUP BY cle ORDER BY n DESC, cle',
            $depuis ? [$mesure, $depuis] : [$mesure],
        );
        $res = [];
        foreach ($req->fetchAll(PDO::FETCH_ASSOC) as $ligne) {
            $res[(string) $ligne['cle']] = (int) $ligne['n'];
        }

        return $res;
    }

    /**
     * Visiteurs, nouveaux et pages vues, jour par jour, du plus récent au plus ancien.
     *
     * @return array<string, array{visiteurs: int, nouveaux: int, vues: int}>
     */
    public function parJour(string $depuis): array
    {
        $req = $this->lire(
            'SELECT jour, mesure, SUM(n) AS n FROM ' . self::TABLE
            . " WHERE jour >= ? AND mesure IN ('visiteurs', 'nouveaux', 'vues') GROUP BY jour, mesure ORDER BY jour DESC",
            [$depuis],
        );
        $res = [];
        foreach ($req->fetchAll(PDO::FETCH_ASSOC) as $ligne) {
            $jour = (string) $ligne['jour'];
            $res[$jour] ??= ['visiteurs' => 0, 'nouveaux' => 0, 'vues' => 0];
            $res[$jour][(string) $ligne['mesure']] = (int) $ligne['n'];
        }

        return $res;
    }

    /** Le premier jour compté, ou null si rien n'a encore été compté. */
    public function premierJour(): ?string
    {
        $jour = $this->lire('SELECT MIN(jour) FROM ' . self::TABLE)->fetchColumn();

        return $jour ? (string) $jour : null;
    }

    // ------------------------------------------------------------------ données reçues

    /** Le chemin d'une page du site, ou « autre ». Jamais d'adresse complète ni de paramètres. */
    public static function page(string $chemin): string
    {
        $chemin = strtolower(trim($chemin));
        $chemin = (string) preg_replace('/[?#].*$/', '', $chemin);
        $chemin = (string) preg_replace('/\.html$/', '', $chemin);
        $chemin = $chemin === '/index' ? '/' : $chemin;
        if ($chemin !== '/') {
            $chemin = rtrim($chemin, '/');
        }

        return array_key_exists($chemin, self::PAGES) ? $chemin : 'autre';
    }

    /** Le site d'où arrive le visiteur, ramené à un nom simple (« facebook », « google »...), ou « direct ». */
    public static function source(string $hote): string
    {
        $hote = strtolower(trim($hote));
        if ($hote === '') {
            return 'direct';
        }
        if (!preg_match('/^[a-z0-9.-]{1,80}$/', $hote)) {
            return 'autre';
        }
        $hote = (string) preg_replace('/^(www|m|l|lm|mobile|mbasic|web)\./', '', $hote);
        $familles = [
            'facebook' => '/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^com\.facebook\./',
            'instagram' => '/(^|\.)instagram\.com$|^com\.instagram\./',
            'whatsapp' => '/(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp/',
            'messenger' => '/(^|\.)messenger\.com$|^com\.facebook\.orca/',
            'google' => '/(^|\.)google\.[a-z.]+$|^com\.google\.android\.(googlequicksearchbox|gm)/',
            'bing' => '/(^|\.)bing\.com$/',
            'youtube' => '/(^|\.)(youtube\.com|youtu\.be)$/',
            'x (twitter)' => '/(^|\.)(twitter\.com|x\.com|t\.co)$/',
            'tiktok' => '/(^|\.)tiktok\.com$/',
            "site de l'église" => '/(^|\.)vasesdhonneurchicoutimi\.org$|(^|\.)evhca\.com$/',
        ];
        foreach ($familles as $nom => $motif) {
            if (preg_match($motif, $hote)) {
                return $nom;
            }
        }

        return $hote;
    }

    /** mobile, tablette ou ordinateur (ordinateur si la valeur reçue est inconnue). */
    public static function appareil(string $valeur): string
    {
        return array_key_exists($valeur, self::APPAREILS) ? $valeur : 'ordinateur';
    }

    /** Robots, aperçus de liens, navigateurs pilotés par un programme : jamais comptés. */
    public static function estRobot(string $agent): bool
    {
        return (bool) preg_match(
            '/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|python|curl|wget|httpclient|java\/|go-http|phantomjs|selenium|puppeteer|playwright/i',
            $agent,
        );
    }

    // ------------------------------------------------------------------ interne

    /** Lit, en créant la table si elle n'existe pas encore (elle est alors vide). */
    private function lire(string $sql, array $valeurs = []): \PDOStatement
    {
        return $this->avecTable(function () use ($sql, $valeurs) {
            $req = $this->pdo->prepare($sql);
            $req->execute($valeurs);

            return $req;
        });
    }

    /** Exécute une requête ; si la table manque, la crée puis recommence une fois. */
    private function avecTable(callable $requete): mixed
    {
        try {
            return $requete();
        } catch (PDOException $e) {
            $codeMysql = (int) ($e->errorInfo[1] ?? 0);
            if ($e->getCode() !== '42S02' && $codeMysql !== 1146) {
                throw $e;
            }
            $this->installer();

            return $requete();
        }
    }
}
