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
        $p = 'margin:0 0 14px;font-size:16px;line-height:1.55';
        $html = '<div style="font-family:Georgia,\'Times New Roman\',serif;color:#2b1a12;max-width:620px;margin:0 auto">'
            . '<p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#9a4526">Nuit de Gloire 26-27 · Venir ensemble</p>'
            . '<h1 style="margin:0 0 18px;font-weight:normal;font-size:26px;line-height:1.2;color:#2b1a12">' . $this->e($titre) . '</h1>';
        foreach ($intro as $paragraphe) {
            $html .= '<p style="' . $p . '">' . $this->e($paragraphe) . '</p>';
        }
        if ($lignes) {
            $html .= '<table role="presentation" style="border-collapse:collapse;font-size:15px;margin:6px 0 18px;width:100%">';
            foreach ($lignes as $libelle => $valeur) {
                $html .= '<tr><td style="padding:6px 14px 6px 0;color:#8a5a3c;vertical-align:top;white-space:nowrap">' . $this->e($libelle)
                    . '</td><td style="padding:6px 0;vertical-align:top">' . $this->valeurHtml($libelle, $valeur) . '</td></tr>';
            }
            $html .= '</table>';
        }
        foreach ($suite as $paragraphe) {
            $html .= '<p style="' . $p . '">' . $this->e($paragraphe) . '</p>';
        }
        if ($bouton !== null) {
            $html .= '<p style="margin:22px 0 8px"><a href="' . $this->e($bouton['url']) . '" style="display:inline-block;background:#9a4526;color:#fff8ec;'
                . 'padding:12px 20px;border-radius:4px;text-decoration:none;font-weight:bold;font-size:16px">' . $this->e($bouton['texte']) . '</a></p>'
                . '<p style="margin:0 0 14px;font-size:13px;color:#8a5a3c;word-break:break-all">' . $this->e($bouton['url']) . '</p>';
            if ($bouton['aide'] !== '') {
                $html .= '<p style="' . $p . '">' . $this->e($bouton['aide']) . '</p>';
            }
        }
        $html .= '<hr style="border:0;border-top:1px solid #e3cfae;margin:26px 0 14px">'
            . '<p style="margin:0 0 6px;font-size:13px;color:#8a5a3c;line-height:1.5">' . $this->e(self::SOIREE) . '</p>'
            . '<p style="margin:0;font-size:13px;color:#8a5a3c;line-height:1.5">' . $this->e($this->piedConfidentialite()) . '</p>'
            . '</div>';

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
        $texte .= "--\n" . self::SOIREE . "\n" . $this->piedConfidentialite() . "\n";

        return new MailMessage(
            to: $to,
            subject: $sujet,
            html: $html,
            text: $texte,
            replyTo: $repondreA,
            fromName: self::EXPEDITEUR,
        );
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
