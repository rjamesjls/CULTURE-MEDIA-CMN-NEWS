// Un auditeur demande à monter dans l'émission, en vidéo ou en audio. La régie accepte ou refuse.
// L'identifiant de la demande n'est connu que de cet auditeur : il lui sert de clé pour entrer.
import { ApiError, check, db } from '@/lib/afoluku-radio/server';
import { jetonInvite } from '@/lib/afoluku-radio/camera-server';
import { ligne, pourLePublic } from './serveur';
import { absente, bloquerVisiteur, ecrit, empreinte, enDirect, essayer, estBloque, UUID, visiteurValide } from './messages';

const D = 'afoluku_radio.demandes';
export const PRESENT = 20000; // sans nouvelles pendant ce temps, la personne a quitté la page
const FENETRE = 10 * 60000, PAUSE = 3 * 60000, JOUR = 86400000;
const FERME = 'La radio ne prend pas d’appel pour le moment.';

async function trouver(id) {
  check(typeof id === 'string' && UUID.test(id), 'Demande inconnue.');
  const d = await db().prepare(`SELECT * FROM ${D} WHERE id=?`).bind(id).first();
  if (!d) throw new ApiError(404, 'Cette demande n’est plus là.');
  return d;
}

export function demander({ visiteur, nom, mot, mode, ip }) {
  return essayer(async () => {
    visiteurValide(visiteur);
    check(['video', 'audio'].includes(mode), 'Choisis vidéo ou audio.');
    const n = ecrit(nom, 40);
    check(n, 'Écris ton nom ou ton pseudo.');
    if ((await enDirect()).monter === false || (await estBloque(visiteur))) throw new ApiError(409, FERME);
    const t = Date.now(), origine = empreinte(ip, t);
    await db().prepare(`DELETE FROM ${D} WHERE cree<?`).bind(t - JOUR).run();
    const vu = await db().prepare(`SELECT COUNT(*) FILTER (WHERE visiteur=? AND cree>?) AS moi, COALESCE(MAX(decide) FILTER (WHERE visiteur=? AND etat='refusee'),0) AS refus, COUNT(*) FILTER (WHERE origine=? AND cree>?) AS voisins, COUNT(*) FILTER (WHERE etat='attente' AND vu>?) AS file FROM ${D}`).bind(visiteur, t - FENETRE, visiteur, origine, t - FENETRE, t - PRESENT).first();
    if (t - Number(vu.refus) < PAUSE) throw new ApiError(429, 'Attends quelques minutes avant de redemander.');
    if (Number(vu.moi) >= 6 || Number(vu.voisins) >= 40) throw new ApiError(429, 'Trop de demandes. Attends quelques minutes.');
    if (Number(vu.file) >= 50) throw new ApiError(429, 'Il y a déjà beaucoup de monde qui attend. Réessaie dans quelques minutes.');
    const id = crypto.randomUUID();
    // Une seule demande à la fois par personne.
    await db().batch([
      db().prepare(`DELETE FROM ${D} WHERE visiteur=? AND etat='attente'`).bind(visiteur),
      db().prepare(`INSERT INTO ${D}(id,visiteur,origine,nom,mot,mode,cree,vu) VALUES(?,?,?,?,?,?,?,?)`).bind(id, visiteur, origine, n, ecrit(mot, 120), mode, t, t),
    ]);
    return { demande: id, etat: 'attente' };
  });
}

// Lu toutes les quelques secondes par celui qui attend : c'est aussi son signe de vie.
export function suivreDemande({ demande }) {
  return essayer(async () => {
    const d = await trouver(demande), p = pourLePublic(await ligne());
    if (!p.direct || (d.etat === 'attente' && p.monter === false)) return { etat: 'fermee' };
    if (['attente', 'acceptee'].includes(d.etat)) await db().prepare(`UPDATE ${D} SET vu=? WHERE id=?`).bind(Date.now(), d.id).run();
    return { etat: d.etat };
  });
}
export function annulerDemande({ demande }) {
  return essayer(async () => {
    check(typeof demande === 'string' && UUID.test(demande), 'Demande inconnue.');
    await db().prepare(`DELETE FROM ${D} WHERE id=? AND identite=''`).bind(demande).run();
    return { ok: true };
  });
}

// Entrée en coulisses : seulement avec une demande acceptée, dans le mode accepté.
export function monter(demande, salle) {
  return essayer(async () => {
    const d = await trouver(demande);
    if (d.etat !== 'acceptee') throw new ApiError(403, 'L’animateur n’a pas accepté cette demande, ou l’appel est terminé.');
    await enDirect();
    const acces = await jetonInvite(salle, d.nom, d.mode === 'audio');
    // La régie a pu raccrocher entre-temps.
    const { meta } = await db().prepare(`UPDATE ${D} SET identite=? WHERE id=? AND etat='acceptee'`).bind(acces.identite, d.id).run();
    if (!meta.changes) throw new ApiError(403, 'L’appel est terminé.');
    return acces;
  });
}
// La régie raccroche : la même demande ne permet plus de revenir.
export async function terminer(identite) {
  try { await db().prepare(`UPDATE ${D} SET etat='finie' WHERE identite=?`).bind(identite).run(); } catch (e) { if (!absente(e)) throw e; }
}

/* ---------- Régie ---------- */
export async function listerDemandes() {
  const { results } = await db().prepare(`SELECT id,nom,mot,mode,etat,cree FROM ${D} WHERE vu>? AND (etat='attente' OR (etat='acceptee' AND identite='')) ORDER BY cree LIMIT 50`).bind(Date.now() - PRESENT).all();
  return results.map((d) => ({ ...d, cree: Number(d.cree) }));
}
const decider = (etat, depuis) => async ({ id }) => {
  const d = await trouver(id);
  if (!depuis.includes(d.etat)) return;
  await db().prepare(`UPDATE ${D} SET etat=?,decide=? WHERE id=? AND etat=?`).bind(etat, Date.now(), d.id, d.etat).run();
};
export const deciderDemande = {
  accepter: decider('acceptee', ['attente']),
  refuser: decider('refusee', ['attente', 'acceptee']),
  async bloquerDemande({ id }) {
    const d = await trouver(id);
    await bloquerVisiteur(d.visiteur);
    await db().prepare(`UPDATE ${D} SET etat='refusee',decide=? WHERE visiteur=? AND etat IN ('attente','acceptee')`).bind(Date.now(), d.visiteur).run();
  },
};
