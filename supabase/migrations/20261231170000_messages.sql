-- Messages, réactions et votes du public pendant le direct. N'ajoute que trois tables ; rien d'existant n'est modifié.
BEGIN;
CREATE TABLE IF NOT EXISTS afoluku_radio.messages(
  id text PRIMARY KEY,
  visiteur text NOT NULL,
  origine text NOT NULL,
  sorte text NOT NULL CHECK(sorte IN ('vocal','texte','dedicace','bloque')),
  nom text NOT NULL,
  pour text NOT NULL DEFAULT '',
  texte text NOT NULL DEFAULT '',
  duree real NOT NULL DEFAULT 0,
  taille integer NOT NULL DEFAULT 0,
  etat text NOT NULL DEFAULT 'nouveau' CHECK(etat IN ('nouveau','passe')),
  cree bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_cree ON afoluku_radio.messages(cree);
CREATE INDEX IF NOT EXISTS messages_visiteur ON afoluku_radio.messages(visiteur,cree);
CREATE TABLE IF NOT EXISTS afoluku_radio.reactions(
  emoji text PRIMARY KEY,
  total bigint NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS afoluku_radio.sondage_votes(
  sondage text NOT NULL,
  visiteur text NOT NULL,
  choix smallint NOT NULL CHECK(choix BETWEEN 0 AND 3),
  cree bigint NOT NULL,
  PRIMARY KEY(sondage,visiteur)
);
ALTER TABLE afoluku_radio.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE afoluku_radio.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE afoluku_radio.sondage_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON afoluku_radio.messages,afoluku_radio.reactions,afoluku_radio.sondage_votes FROM PUBLIC,anon,authenticated;
COMMIT;
