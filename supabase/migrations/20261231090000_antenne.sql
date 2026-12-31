-- Nouvelle radio : un seul programme, partagé par la régie et les auditeurs.
-- N'ajoute qu'une table et deux colonnes ; la radio actuelle n'est pas modifiée.
BEGIN;
ALTER TABLE afoluku_radio.tracks ADD COLUMN IF NOT EXISTS nom text;
ALTER TABLE afoluku_radio.tracks ADD COLUMN IF NOT EXISTS artiste text;
CREATE TABLE IF NOT EXISTS afoluku_radio.antenne(
  id integer PRIMARY KEY CHECK(id=1),
  programme text NOT NULL,
  reglages text NOT NULL DEFAULT '{}',
  revision integer NOT NULL DEFAULT 1,
  appareil text,
  appareil_vu bigint NOT NULL DEFAULT 0,
  modifie bigint NOT NULL DEFAULT 0
);
ALTER TABLE afoluku_radio.antenne ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON afoluku_radio.antenne FROM PUBLIC,anon,authenticated;
COMMIT;
