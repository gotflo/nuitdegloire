-- Nuit de Gloire 26-27 : covoiturage (page /covoiturage, « Venir ensemble »).
-- À importer dans la base MySQL du site principal (phpMyAdmin > la base > Importer).
-- Le fichier peut être réimporté sans risque : chaque table n'est créée que si elle manque.
--
-- Règles :
--  - dates et heures fournies par PHP (fuseau America/Toronto) : aucune valeur
--    par défaut calculée par le serveur SQL, souvent réglé en UTC ;
--  - valeurs énumérées en VARCHAR, validées par PHP (public/api/_covoiturage) ;
--  - les liens privés ne sont jamais gardés : seulement leur empreinte SHA-256 ;
--  - toutes les données personnelles sont effacées le 15 janvier 2027
--    (_covoiturage/cli/purger.php, et automatiquement par l'API après cette date).
--
-- Compatible MySQL 5.7 ou plus et MariaDB 10.4 ou plus (collation utf8mb4_unicode_ci).

-- Un trajet proposé par un conducteur.
CREATE TABLE IF NOT EXISTS ndg_covoit_trajets (
  id             INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  -- identifiant de l'envoi du formulaire : un double envoi ne crée pas deux trajets
  envoi_id       CHAR(36)         NOT NULL,
  -- empreinte du lien privé du conducteur (le lien lui-même n'est jamais gardé)
  jeton_hash     CHAR(64)         NOT NULL,
  prenom         VARCHAR(40)      NOT NULL,
  courriel       VARCHAR(254)     NOT NULL,
  -- format international (+14185550123), facultatif
  telephone      VARCHAR(20)      NULL,
  -- ville ou quartier de départ, affiché publiquement
  secteur        VARCHAR(60)      NOT NULL,
  -- point de rendez-vous, donné seulement aux passagers du trajet
  rendez_vous    VARCHAR(120)     NULL,
  -- heure de départ le 31 décembre, « 20:15 »
  depart         CHAR(5)          NOT NULL,
  places         TINYINT UNSIGNED NOT NULL,
  -- places réservées, modifiées seulement pendant que la ligne est verrouillée
  places_prises  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  -- 1 : le conducteur ramène aussi des gens après la soirée
  retour         TINYINT(1)       NOT NULL DEFAULT 0,
  -- vers quelle heure : fin, 00:30, 01:00, 01:30, 02:00, 03:00 (NULL sans retour)
  retour_vers    VARCHAR(5)       NULL,
  -- petit mot visible par tous
  note           VARCHAR(200)     NULL,
  -- ouvert, clos (plus de réservations), annule
  statut         VARCHAR(10)      NOT NULL DEFAULT 'ouvert',
  cree_le        DATETIME         NOT NULL,
  modifie_le     DATETIME         NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ndg_covoit_trajets_jeton (jeton_hash),
  UNIQUE KEY uq_ndg_covoit_trajets_envoi (envoi_id),
  KEY idx_ndg_covoit_trajets_statut (statut, depart)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Une réservation d'un passager (une ou plusieurs places) dans un trajet.
CREATE TABLE IF NOT EXISTS ndg_covoit_places (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  trajet_id   INT UNSIGNED     NOT NULL,
  envoi_id    CHAR(36)         NOT NULL,
  -- empreinte du lien privé du passager (pour libérer sa place)
  jeton_hash  CHAR(64)         NOT NULL,
  prenom      VARCHAR(40)      NOT NULL,
  courriel    VARCHAR(254)     NOT NULL,
  telephone   VARCHAR(20)      NULL,
  places      TINYINT UNSIGNED NOT NULL,
  -- reservee, liberee (par le passager), annulee (trajet annulé)
  statut      VARCHAR(10)      NOT NULL DEFAULT 'reservee',
  cree_le     DATETIME         NOT NULL,
  modifie_le  DATETIME         NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ndg_covoit_places_jeton (jeton_hash),
  UNIQUE KEY uq_ndg_covoit_places_envoi (envoi_id),
  KEY idx_ndg_covoit_places_trajet (trajet_id, statut),
  CONSTRAINT fk_ndg_covoit_places_trajet FOREIGN KEY (trajet_id) REFERENCES ndg_covoit_trajets (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
