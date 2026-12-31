// Accès à la base pour la nouvelle radio. Réutilise la connexion et les droits de la radio existante.
import { db, check, ApiError } from '@/lib/afoluku-radio/server';
import { programmeVide, separerTitre } from './programme';
import { verifierProgramme } from './verifier';

// Sans nouvelle de la régie pendant ce délai, un autre appareil peut prendre la main.
export const DELAI_APPAREIL = 25000;

export async function ligne() {
  const r = await db().prepare('SELECT * FROM afoluku_radio.antenne WHERE id=1').first();
  if (!r) return { programme: programmeVide(), reglages: {}, revision: 0, appareil: null, appareil_vu: 0 };
  return { ...r, programme: { ...programmeVide(), ...JSON.parse(r.programme) }, reglages: JSON.parse(r.reglages || '{}') };
}

export async function bibliotheque() {
  const { results } = await db().prepare('SELECT id,title,nom,artiste,duration,mime,content_kind,peaks,created_at FROM afoluku_radio.tracks ORDER BY created_at DESC').all();
  return results.map((t) => {
    const lu = separerTitre(t.title);
    return {
      id: t.id, nom: t.nom || lu.nom, artiste: t.nom ? t.artiste || '' : t.artiste || lu.artiste,
      total: Number(t.duration), mime: t.mime, sorte: t.content_kind, ondes: JSON.parse(t.peaks || '[]'),
    };
  });
}

// Au direct, une seule régie à la fois : l'autre doit reprendre la main volontairement.
export function autreRegie(r, appareil, maintenant = Date.now()) {
  return !!r.appareil && r.appareil !== appareil && maintenant - Number(r.appareil_vu) < DELAI_APPAREIL;
}

export const regiePresente = (r, maintenant = Date.now()) => maintenant - Number(r.appareil_vu) < DELAI_APPAREIL;

// Régie fermée ou coupée d'Internet : le direct s'arrête pour le public, la musique continue.
export function pourLePublic(r, maintenant = Date.now()) {
  if (!r.programme.direct || regiePresente(r, maintenant)) return r.programme;
  return { ...r.programme, direct: false, camera: false, parle: false, bande: null, montage: null, invites: [], vocal: null, sondage: null };
}

const identifiant = (v) => check(typeof v === 'string' && /^[\w-]{8,60}$/.test(v), 'Appareil inconnu.');

export async function enregistrer({ programme, reglages, revision, appareil }) {
  identifiant(appareil);
  check(Number.isInteger(revision) && revision >= 0, 'Version invalide.');
  const avant = await ligne();
  if (autreRegie(avant, appareil)) throw new ApiError(423, 'La régie est ouverte sur un autre appareil.');
  if (avant.revision !== revision) throw new ApiError(409, 'Le programme a changé ailleurs.');
  const connus = new Map((await bibliotheque()).map((t) => [t.id, t]));
  let propre;
  try { propre = verifierProgramme(programme, connus); } catch (e) { throw new ApiError(400, e.message); }
  const memo = JSON.stringify(reglages ?? avant.reglages);
  check(memo.length < 40000, 'Réglages trop volumineux.');
  const maintenant = Date.now();
  const resultat = revision === 0
    ? await db().prepare('INSERT INTO afoluku_radio.antenne(id,programme,reglages,revision,appareil,appareil_vu,modifie) VALUES(1,?,?,1,?,?,?) ON CONFLICT(id) DO NOTHING').bind(JSON.stringify(propre), memo, appareil, maintenant, maintenant).run()
    : await db().prepare('UPDATE afoluku_radio.antenne SET programme=?,reglages=?,revision=revision+1,appareil=?,appareil_vu=?,modifie=? WHERE id=1 AND revision=?').bind(JSON.stringify(propre), memo, appareil, maintenant, maintenant, revision).run();
  if (!resultat.meta.changes) throw new ApiError(409, 'Le programme a changé ailleurs.');
  return { revision: revision + 1, programme: propre, maintenant };
}

// Signe de vie de la régie, et prise de main depuis un autre appareil.
export async function presence({ appareil, prendre }) {
  identifiant(appareil);
  const r = await ligne();
  const occupee = autreRegie(r, appareil);
  if (r.revision && (!occupee || prendre)) {
    await db().prepare('UPDATE afoluku_radio.antenne SET appareil=?,appareil_vu=? WHERE id=1').bind(appareil, Date.now()).run();
  }
  return { occupee: occupee && !prendre, revision: r.revision, maintenant: Date.now() };
}

export async function renommer({ id, nom, artiste, sorte }) {
  check(typeof nom === 'string' && nom.trim() && nom.length <= 120, 'Écris un titre.');
  check(typeof artiste === 'string' && artiste.length <= 120, 'Nom d’artiste trop long.');
  check(['music', 'advertisement', 'jingle', 'voiceover'].includes(sorte), 'Type de média inconnu.');
  const r = await db().prepare('UPDATE afoluku_radio.tracks SET nom=?,artiste=?,content_kind=?,music_genre=CASE WHEN ?=\'music\' THEN music_genre ELSE NULL END WHERE id=?').bind(nom.trim(), artiste.trim(), sorte, sorte, id).run();
  if (!r.meta.changes) throw new ApiError(404, 'Titre introuvable.');
}
