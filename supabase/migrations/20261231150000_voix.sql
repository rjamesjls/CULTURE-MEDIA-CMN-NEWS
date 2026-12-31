-- Voix off : projets gardés en ligne pendant le travail. N'ajoute que deux tables ; rien d'existant n'est modifié.
BEGIN;
CREATE TABLE IF NOT EXISTS afoluku_radio.voix(
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  projet text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  modifie bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS voix_owner ON afoluku_radio.voix(owner_id,modifie);
CREATE TABLE IF NOT EXISTS afoluku_radio.voix_sons(
  voix_id text NOT NULL,
  id text NOT NULL,
  owner_id text NOT NULL,
  taille integer NOT NULL CHECK(taille>0),
  cree bigint NOT NULL,
  PRIMARY KEY(voix_id,id)
);
ALTER TABLE afoluku_radio.voix ENABLE ROW LEVEL SECURITY;
ALTER TABLE afoluku_radio.voix_sons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON afoluku_radio.voix,afoluku_radio.voix_sons FROM PUBLIC,anon,authenticated;
COMMIT;
