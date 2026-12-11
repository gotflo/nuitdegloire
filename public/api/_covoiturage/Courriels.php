<?php
declare(strict_types=1);

namespace Ndg\Covoiturage;

use Evh\MailMessage;

/**
 * Les courriels du covoiturage. Toutes les valeurs saisies sont échappées avant
 * d'entrer dans le HTML ; chaque courriel a aussi sa version texte.
 *
 * Les informations de la soirée reprennent src/data/event.js : à changer aux deux
 * endroits si elles changent.
 */
final class Courriels
{
    private const EXPEDITEUR = 'Nuit de Gloire Chicoutimi';
    private const SOIREE = "Nuit de Gloire 26-27, le jeudi 31 décembre 2026 dès 21 h, à l'Église Vases d'Honneur Chicoutimi, 70, rue Racine Est.";
    private const TELEPHONE = '(438) 350-3229';
    private const COURRIEL_EGLISE = 'contact@evhca.com';

    // Pied des courriels : le thème de la saison, la Traversée (même verset que sur l'accueil).
    private const SAISON = 'Nuit de Gloire 26-27 · La Traversée des Églises VH';
    private const DATE_HEURE = 'Jeudi 31 décembre 2026, dès 21 h';
    private const LIEU = "Église Vases d'Honneur Chicoutimi, 70, rue Racine Est";
    private const VERSET = '« Si tu traverses les eaux, je serai avec toi ; et les fleuves, ils ne te submergeront point. »';
    private const VERSET_REF = 'Ésaïe 43:2';

    // Couleurs du site (src/styles/global.css).
    private const NUIT = '#160c08';
    private const PAPIER = '#f6ecdb';
    private const ENCRE = '#2a1810';
    private const ENCRE_DOUCE = '#6b4a36';
    private const TERRACOTTA = '#9a4526';
    private const OR = '#d8b23f';
    private const CHAMPAGNE = '#e6cfa3';
    private const SERIF = "Georgia,'Times New Roman',Times,serif";

    public function __construct(private readonly Reglages $reglages)
    {
    }

    // ------------------------------------------------------------------ nouveau trajet

    public function conducteurNouveauTrajet(array $t, string $lien): MailMessage
    {
        $intro = [
            'Bonjour ' . $t['prenom'] . ',',
            "Merci d'offrir des places pour venir à la Nuit de Gloire. Ton trajet est maintenant visible sur la page Venir ensemble, avec ton prénom et ton secteur seulement.",
        ];
        $suite = [
            "Quand quelqu'un réserve une place, tu reçois un courriel avec son prénom et ses coordonnées. Vous vous entendez ensuite entre vous sur le lieu exact et l'heure.",
        ];
        $lienTexte = 'Avec ce lien, tu peux voir tes passagers, changer l\'heure, le nombre de places ou ton mot, fermer les réservations ou annuler le trajet. Garde-le pour toi : il donne accès aux coordonnées de tes passagers.';

        return $this->message(
            [$t['courriel']],
            'Ton trajet pour la Nuit de Gloire est en ligne',
            'Ton trajet est en ligne',
            $intro,
            $this->lignesTrajet($t, true),
            $suite,
            ['texte' => 'Gérer mon trajet', 'url' => $lien, 'aide' => $lienTexte],
        );
    }

    public function equipeNouveauTrajet(array $t, string $lien): MailMessage
    {
        $lignes = [
            'Conducteur' => $t['prenom'],
            'Courriel' => $t['courriel'],
            'Téléphone' => Formats::telephone($t['telephone'] ?? null) ?? 'Non indiqué',
        ] + $this->lignesTrajet($t, true);

        return $this->message(
            $this->reglages->equipe(),
            'Covoiturage : nouveau trajet de ' . $t['prenom'] . ' (' . $t['secteur'] . ')',
            'Un nouveau trajet est proposé',
            ['Un trajet vient d\'être proposé sur la page Venir ensemble du site de la Nuit de Gloire.'],
            $lignes,
            ['Répondre à ce courriel écrit directement au conducteur.'],
            [
                'texte' => 'Ouvrir le trajet',
                'url' => $lien,
                'aide' => "Si ce trajet n'a pas sa place sur le site, ouvre ce lien et choisis « Annuler le trajet » : il disparaît de la liste et les passagers éventuels sont prévenus.",
            ],
            $t['courriel'],
        );
    }

    // ------------------------------------------------------------------ réservation

    public function passagerReservation(array $t, array $p, string $lien): MailMessage
    {
        $conducteur = $t['prenom'];
        $lignes = [
            'Conducteur' => $conducteur,
            'Son courriel' => $t['courriel'],
            'Son téléphone' => Formats::telephone($t['telephone'] ?? null) ?? 'Non indiqué',
            'Places réservées pour toi' => (string) $p['places'],
        ] + $this->lignesTrajet($t, false);

        return $this->message(
            [$p['courriel']],
            'Ta place avec ' . $conducteur . ' pour la Nuit de Gloire',
            'Ta place est réservée',
            [
                'Bonjour ' . $p['prenom'] . ',',
                "C'est noté : " . $this->nombrePlaces((int) $p['places'], 'est réservée', 'sont réservées') . ' pour toi dans le trajet de ' . $conducteur . '.',
            ],
            $lignes,
            [
                $conducteur . ' a reçu ton prénom et tes coordonnées. Prends contact avec ' . $conducteur . ' pour vous entendre sur le lieu exact et l\'heure.',
            ],
            [
                'texte' => 'Voir ma place',
                'url' => $lien,
                'aide' => 'Si tu ne peux plus venir, libère ta place avec ce lien : ' . $conducteur . ' recevra un courriel, et quelqu\'un d\'autre pourra la prendre.',
            ],
            $t['courriel'],
        );
    }

    public function conducteurReservation(array $t, array $p): MailMessage
    {
        $libres = Formats::libres($t);
        $reste = $t['statut'] === Depot::OUVERT && $libres > 0
            ? 'Il te reste ' . Formats::places($libres) . ' sur ' . (int) $t['places'] . '.'
            : 'Ton trajet est maintenant complet : il ne prend plus de réservations.';

        return $this->message(
            [$t['courriel']],
            $p['prenom'] . ' a réservé ' . Formats::places((int) $p['places']) . ' dans ton trajet',
            'Une nouvelle réservation',
            [
                'Bonjour ' . $t['prenom'] . ',',
                $p['prenom'] . ' vient de réserver ' . Formats::places((int) $p['places']) . ' dans ton trajet du 31 décembre (départ de ' . $t['secteur'] . ' vers ' . Formats::heure($t['depart']) . ').',
            ],
            [
                'Passager' => $p['prenom'],
                'Places' => (string) $p['places'],
                'Courriel' => $p['courriel'],
                'Téléphone' => Formats::telephone($p['telephone'] ?? null) ?? 'Non indiqué',
            ],
            [
                $reste,
                'Prends contact avec ' . $p['prenom'] . ' pour vous entendre sur le lieu exact et l\'heure. Tu retrouves tous tes passagers avec le lien privé reçu quand tu as proposé ton trajet.',
            ],
            null,
            $p['courriel'],
        );
    }

    // ------------------------------------------------------------------ changements

    /** @param list<string> $changes libellés des informations changées */
    public function passagerModification(array $t, array $p, array $changes): MailMessage
    {
        return $this->message(
            [$p['courriel']],
            'Changement dans le trajet de ' . $t['prenom'],
            'Le trajet a changé',
            [
                'Bonjour ' . $p['prenom'] . ',',
                $t['prenom'] . ' a modifié son trajet du 31 décembre (' . implode(', ', $changes) . '). Voici les informations à jour.',
            ],
            [
                'Conducteur' => $t['prenom'],
                'Son courriel' => $t['courriel'],
                'Son téléphone' => Formats::telephone($t['telephone'] ?? null) ?? 'Non indiqué',
                'Places réservées pour toi' => (string) $p['places'],
            ] + $this->lignesTrajet($t, false),
            ['Une question ? Écris ou appelle ' . $t['prenom'] . ' directement.'],
            null,
            $t['courriel'],
        );
    }

    public function passagerAnnulation(array $t, array $p): MailMessage
    {
        return $this->message(
            [$p['courriel']],
            'Le trajet de ' . $t['prenom'] . ' est annulé',
            'Le trajet est annulé',
            [
                'Bonjour ' . $p['prenom'] . ',',
                $t['prenom'] . ' a dû annuler son trajet du 31 décembre (départ de ' . $t['secteur'] . ' vers ' . Formats::heure($t['depart']) . '). Ta place n\'existe donc plus.',
            ],
            [],
            ["D'autres trajets sont peut-être proposés près de chez toi."],
            ['texte' => 'Voir les trajets', 'url' => $this->reglages->pageCovoiturage(), 'aide' => ''],
            $t['courriel'],
        );
    }

    public function conducteurAnnulation(array $t, int $prevenus): MailMessage
    {
        $suite = $prevenus > 0
            ? [$prevenus > 1
                ? 'Les ' . $prevenus . ' personnes qui avaient réservé ont reçu un courriel.'
                : 'La personne qui avait réservé a reçu un courriel.']
            : ["Personne n'avait encore réservé de place."];

        return $this->message(
            [$t['courriel']],
            'Ton trajet est annulé',
            'Ton trajet est annulé',
            [
                'Bonjour ' . $t['prenom'] . ',',
                'Ton trajet du 31 décembre (départ de ' . $t['secteur'] . ' vers ' . Formats::heure($t['depart']) . ') est annulé. Il n\'apparaît plus sur le site.',
            ],
            [],
            array_merge($suite, ["Si ce n'est pas toi qui l'as annulé, écris-nous à " . self::COURRIEL_EGLISE . '.']),
            null,
        );
    }

    public function conducteurLiberation(array $t, array $p): MailMessage
    {
        $libres = Formats::libres($t);

        return $this->message(
            [$t['courriel']],
            $p['prenom'] . ' a libéré sa place',
            'Une place se libère',
            [
                'Bonjour ' . $t['prenom'] . ',',
                $p['prenom'] . ' ne pourra pas faire le trajet du 31 décembre avec toi. '
                    . ((int) $p['places'] > 1 ? 'Ses ' . (int) $p['places'] . ' places sont de nouveau libres' : 'Sa place est de nouveau libre')
                    . ($t['statut'] === Depot::OUVERT ? ' sur le site.' : '.'),
            ],
            [],
            [
                $t['statut'] === Depot::OUVERT
                    ? 'Il te reste maintenant ' . Formats::places($libres) . ' sur ' . (int) $t['places'] . '.'
                    : 'Tes réservations sont fermées : rouvre-les avec ton lien privé si tu veux reprendre quelqu\'un.',
            ],
            null,
            $p['courriel'],
        );
    }

    // ------------------------------------------------------------------ gabarit

    /** @return array<string, string> */
    private function lignesTrajet(array $t, bool $pourConducteur): array
    {
        $lignes = [
            'Départ de' => $t['secteur'],
            'Rendez-vous' => ($t['rendez_vous'] ?? '') !== ''
                ? $t['rendez_vous']
                : ($pourConducteur ? 'Non précisé' : 'À voir avec ' . $t['prenom']),
            'Heure de départ' => 'Le 31 décembre vers ' . Formats::heure($t['depart']),
        ];
        if ($pourConducteur) {
            $lignes['Places offertes'] = (string) $t['places'];
        }
        $lignes['Retour après la soirée'] = Formats::retour((bool) $t['retour'], $t['retour_vers'] ?? null);
        if (($t['note'] ?? '') !== '') {
            $lignes[$pourConducteur ? 'Ton mot' : 'Le mot de ' . $t['prenom']] = $t['note'];
        }

        return $lignes;
    }

    private function nombrePlaces(int $n, string $singulier, string $pluriel): string
    {
        return $n > 1 ? $n . ' places ' . $pluriel : '1 place ' . $singulier;
    }

    /**
     * @param list<string> $to
     * @param list<string> $intro paragraphes avant le tableau
     * @param array<string, string> $lignes
     * @param list<string> $suite paragraphes après le tableau
     * @param array{texte: string, url: string, aide: string}|null $bouton
     */
    private function message(
        array $to,
        string $sujet,
        string $titre,
        array $intro,
        array $lignes,
        array $suite,
        ?array $bouton,
        ?string $repondreA = null,
    ): MailMessage {
        $html = $this->gabarit($sujet, $titre, $intro, $lignes, $suite, $bouton);

        $texte = $titre . "\n\n";
        foreach ($intro as $paragraphe) {
            $texte .= $paragraphe . "\n\n";
        }
        foreach ($lignes as $libelle => $valeur) {
            $texte .= $libelle . ' : ' . $valeur . "\n";
        }
        if ($lignes) {
            $texte .= "\n";
        }
        foreach ($suite as $paragraphe) {
            $texte .= $paragraphe . "\n\n";
        }
        if ($bouton !== null) {
            $texte .= $bouton['texte'] . ' : ' . $bouton['url'] . "\n";
            if ($bouton['aide'] !== '') {
                $texte .= $bouton['aide'] . "\n";
            }
            $texte .= "\n";
        }
        $texte .= "--\n" . self::VERSET . ' (' . self::VERSET_REF . ")\n\n" . self::SOIREE . "\n" . $this->piedConfidentialite() . "\n";

        return new MailMessage(
            to: $to,
            subject: $sujet,
            html: $html,
            text: $texte,
            replyTo: $repondreA,
            fromName: self::EXPEDITEUR,
        );
    }

    /**
     * Mise en page des courriels, aux couleurs du site : le logo officiel sur la nuit, une carte
     * couleur papier pour le message, puis le pied de la Traversée (verset, date, lieu).
     * Tableaux et styles en ligne : c'est ce que lisent Gmail, Outlook et les applications mobiles.
     * Les images (bandeau, trait, VH) ont un texte de remplacement et une couleur de fond, pour que
     * le courriel reste lisible quand elles sont bloquées.
     *
     * @param list<string> $intro
     * @param array<string, string> $lignes
     * @param list<string> $suite
     * @param array{texte: string, url: string, aide: string}|null $bouton
     */
    private function gabarit(string $sujet, string $titre, array $intro, array $lignes, array $suite, ?array $bouton): string
    {
        $site = $this->reglages->site();
        $img = $site . '/img/courriel/';
        $siteAffiche = preg_replace('#^https?://#', '', $site) ?? $site;
        $p = 'margin:0 0 16px;font-family:' . self::SERIF . ';font-size:17px;line-height:1.6;color:' . self::ENCRE;

        // Texte d'aperçu (affiché par la boîte de réception à côté du sujet), puis du blanc pour qu'il ne se mélange pas au reste.
        $apercu = $intro[1] ?? $intro[0] ?? $titre;
        $html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">'
            . '<title>' . $this->e($sujet) . '</title>'
            . '<style>'
            . 'body{margin:0;padding:0;-webkit-text-size-adjust:100%}'
            . '@media (max-width:620px){.carte{padding:30px 22px 26px!important}.titre{font-size:27px!important}.pied{padding:30px 18px 6px!important}}'
            . '</style></head>'
            . '<body style="margin:0;padding:0;background:' . self::NUIT . '">'
            . '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:' . self::NUIT . '">'
            . $this->e($apercu) . str_repeat('&#8199;&#847;', 60) . '</div>'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' . self::NUIT . '" style="background:' . self::NUIT . '">'
            . '<tr><td align="center" style="padding:24px 12px 36px">'
            . '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">';

        // Bandeau : le logo officiel sur la nuit.
        $html .= '<tr><td style="padding:0;background:#1f120c;border-radius:16px 16px 0 0">'
            . '<a href="' . $this->e($site) . '" style="text-decoration:none">'
            . '<img src="' . $this->e($img . 'entete-nuit-de-gloire.jpg') . '" width="600" height="300" '
            . 'alt="Nuit de Gloire, 31 décembre. La Traversée des Églises VH 26-27" '
            . 'style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:16px 16px 0 0;'
            . 'background:#1f120c;color:' . self::CHAMPAGNE . ';font-family:' . self::SERIF . ';font-size:20px;line-height:1.4;text-align:center">'
            . '</a></td></tr>';

        // Carte : le message.
        $html .= '<tr><td class="carte" bgcolor="' . self::PAPIER . '" style="background:' . self::PAPIER . ';padding:38px 44px 34px;'
            . 'border-radius:0 0 16px 16px;border-top:3px solid ' . self::OR . '">'
            . '<p style="margin:0 0 10px;font-family:' . self::SERIF . ';font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:' . self::TERRACOTTA . '">'
            . 'Venir ensemble · <span style="white-space:nowrap">La Traversée 26-27</span></p>'
            . '<h1 class="titre" style="margin:0;font-family:' . self::SERIF . ';font-weight:normal;font-size:31px;line-height:1.15;color:' . self::ENCRE . '">'
            . $this->e($titre) . '</h1>'
            . '<img src="' . $this->e($img . 'trait.png') . '" width="120" height="12" alt="" '
            . 'style="display:block;width:120px;height:12px;border:0;margin:12px 0 24px">';
        foreach ($intro as $paragraphe) {
            $html .= '<p style="' . $p . '">' . $this->e($paragraphe) . '</p>';
        }

        // Le trajet, ligne par ligne : le libellé au-dessus de la valeur, lisible même sur un petit écran.
        if ($lignes) {
            $html .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fffaf1" '
                . 'style="width:100%;margin:8px 0 26px;background:#fffaf1;border:1px solid #e6d3b3;border-radius:12px">'
                . '<tr><td style="padding:6px 22px">';
            $n = count($lignes);
            $i = 0;
            foreach ($lignes as $libelle => $valeur) {
                $bordure = ++$i < $n ? 'border-bottom:1px solid #efe1c8;' : '';
                $html .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%"><tr>'
                    . '<td style="padding:13px 0;' . $bordure . '">'
                    . '<div style="margin:0 0 3px;font-family:' . self::SERIF . ';font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#9a6a4c">'
                    . $this->e($libelle) . '</div>'
                    . '<div style="font-family:' . self::SERIF . ';font-size:17px;line-height:1.45;color:' . self::ENCRE . ';word-break:break-word">'
                    . $this->valeurHtml($libelle, $valeur) . '</div>'
                    . '</td></tr></table>';
            }
            $html .= '</td></tr></table>';
        }
        foreach ($suite as $paragraphe) {
            $html .= '<p style="' . $p . '">' . $this->e($paragraphe) . '</p>';
        }

        // Le bouton (un tableau : seul moyen d'avoir un vrai bouton dans Outlook), le lien en clair, puis l'aide.
        if ($bouton !== null) {
            $rayon = 'border-radius:3px 10px 4px 12px';
            $html .= '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 12px"><tr>'
                . '<td bgcolor="' . self::TERRACOTTA . '" style="background:' . self::TERRACOTTA . ';' . $rayon . '">'
                . '<a href="' . $this->e($bouton['url']) . '" style="display:inline-block;padding:15px 28px;font-family:' . self::SERIF . ';'
                . 'font-size:17px;font-weight:bold;line-height:1.2;color:#fff8ec;text-decoration:none;' . $rayon . '">'
                . $this->e($bouton['texte']) . '</a></td></tr></table>'
                . '<p style="margin:0 0 20px;font-family:' . self::SERIF . ';font-size:13px;line-height:1.5;color:' . self::ENCRE_DOUCE . ';word-break:break-all">'
                . 'Le bouton ne s\'ouvre pas ? Copie ce lien : '
                . '<a href="' . $this->e($bouton['url']) . '" style="color:' . self::TERRACOTTA . '">' . $this->e($bouton['url']) . '</a></p>';
            if ($bouton['aide'] !== '') {
                $html .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 4px"><tr>'
                    . '<td style="border-left:3px solid ' . self::OR . ';padding:2px 0 2px 16px;font-family:' . self::SERIF . ';'
                    . 'font-size:15px;line-height:1.55;color:#5a3a28">' . $this->e($bouton['aide']) . '</td></tr></table>';
            }
        }
        $html .= '</td></tr>';

        // Pied : le VH, le verset de la Traversée, la soirée, puis la confidentialité.
        $petit = 'font-family:' . self::SERIF . ';font-size:13px;line-height:1.6;color:#b89a7a';
        $html .= '<tr><td class="pied" align="center" style="padding:34px 36px 6px;text-align:center">'
            . '<img src="' . $this->e($site . '/img/vh-or.png') . '" width="44" height="38" alt="Églises Vases d\'Honneur" '
            . 'style="display:block;margin:0 auto 18px;width:44px;height:38px;border:0;color:' . self::CHAMPAGNE . ';font-size:12px">'
            . '<p style="margin:0 0 6px;font-family:' . self::SERIF . ';font-style:italic;font-size:18px;line-height:1.5;color:' . self::CHAMPAGNE . '">'
            . $this->e(self::VERSET) . '</p>'
            . '<p style="margin:0 0 24px;font-family:' . self::SERIF . ';font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:' . self::OR . '">'
            . $this->e(self::VERSET_REF) . '</p>'
            . '<p style="margin:0 0 4px;font-family:' . self::SERIF . ';font-size:15px;line-height:1.5;color:' . self::CHAMPAGNE . '">'
            . $this->e(self::SAISON) . '</p>'
            . '<p style="margin:0 0 4px;' . $petit . '">' . $this->e(self::DATE_HEURE) . '<br>' . $this->e(self::LIEU) . '</p>'
            . '<p style="margin:0 0 22px;' . $petit . '"><a href="' . $this->e($site) . '" style="color:#f2cf63;text-decoration:none">'
            . $this->e($siteAffiche) . '</a></p>'
            . '<p style="margin:0;font-family:' . self::SERIF . ';font-size:12px;line-height:1.6;color:#8f765e">'
            . $this->e($this->piedConfidentialite()) . '</p>'
            . '</td></tr>';

        return $html . '</table></td></tr></table></body></html>';
    }

    private function piedConfidentialite(): string
    {
        return 'Tes coordonnées sont transmises seulement entre le conducteur et les passagers d\'un même trajet. '
            . 'Toutes les données du covoiturage sont effacées le ' . Formats::date($this->reglages->purge()) . '. '
            . 'Une question ? ' . self::TELEPHONE . ' ou ' . self::COURRIEL_EGLISE . '.';
    }

    /** Courriels et téléphones deviennent des liens cliquables. */
    private function valeurHtml(string $libelle, string $valeur): string
    {
        if (filter_var($valeur, FILTER_VALIDATE_EMAIL)) {
            return '<a href="mailto:' . $this->e($valeur) . '" style="color:#9a4526">' . $this->e($valeur) . '</a>';
        }
        if (str_contains($libelle, 'éléphone') && preg_match('/^\+[\d ()\-]{8,24}$/', $valeur)) {
            $chiffres = preg_replace('/\D/', '', $valeur) ?? '';

            return '<a href="tel:+' . $chiffres . '" style="color:#9a4526">' . $this->e($valeur) . '</a>';
        }

        return $this->e($valeur);
    }

    private function e(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
}
