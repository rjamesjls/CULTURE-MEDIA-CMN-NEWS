-- Messages, réactions, votes et demandes d'appel du public pendant le direct. N'ajoute que quatre tables ; rien d'existant n'est modifié.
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
CREATE TABLE IF NOT EXISTS afoluku_radio.demandes(
  id text PRIMARY KEY,
  visiteur text NOT NULL,
  origine text NOT NULL,
  nom text NOT NULL,
  mot text NOT NULL DEFAULT '',
  mode text NOT NULL CHECK(mode IN ('video','audio')),
  etat text NOT NULL DEFAULT 'attente' CHECK(etat IN ('attente','acceptee','refusee','finie')),
  identite text NOT NULL DEFAULT '',
  cree bigint NOT NULL,
  vu bigint NOT NULL,
  decide bigint NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS demandes_visiteur ON afoluku_radio.demandes(visiteur,cree);
CREATE INDEX IF NOT EXISTS demandes_vu ON afoluku_radio.demandes(vu);
ALTER TABLE afoluku_radio.demandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE afoluku_radio.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE afoluku_radio.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE afoluku_radio.sondage_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON afoluku_radio.messages,afoluku_radio.reactions,afoluku_radio.sondage_votes,afoluku_radio.demandes FROM PUBLIC,anon,authenticated;
COMMIT;
