// Messages du public pendant le direct : vocaux, petits mots, dédicaces, réactions et votes.
// Rien ne passe à l'antenne sans la régie. Tout s'efface après sept jours.
import { createHash } from 'node:crypto';
import { ApiError, bucket, check, db } from '@/lib/afoluku-radio/server';
import { ligne, pourLePublic } from './serveur';
import { DEBIT, EMOJIS, TEXTE_MAX, VOCAL_MAX } from './public';

export const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const JOUR = 86400000, GARDE = 7 * JOUR, BLOCAGE = 30 * JOUR, FENETRE = 10 * 60000;
const PLACE = 100 * 1024 * 1024;
export const chemin = (id) => `messages/${id}`;
const M = 'afoluku_radio.messages', V = 'afoluku_radio.sondage_votes', R = 'afoluku_radio.reactions';
// Tant que les tables n'existent pas dans la base, la radio marche comme avant.
export const absente = (e) => e?.code === '42P01';
export const visiteurValide = (v) => { check(typeof v === 'string' && UUID.test(v), 'Identifiant invalide.'); return v; };
// Caractères invisibles retirés : ils servent à casser l'affichage.
export const ecrit = (v, max) => String(v ?? '').replace(/[\p{Cc}\p{Cs}\u200B-\u200F\u202A-\u202E\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export async function enDirect() {
  const p = pourLePublic(await ligne());
  if (!p.direct) throw new ApiError(409, 'L’émission en direct est finie. Reviens au prochain direct.');
  return p;
}
export async function essayer(travail) {
  try { return await travail(); } catch (e) { if (absente(e)) throw new ApiError(503, 'Les messages ne sont pas encore ouverts.'); throw e; }
}

async function retirer(liste) {
  const sons = liste.filter((m) => m.sorte === 'vocal').map((m) => chemin(m.id));
  if (sons.length) await bucket().delete(sons);
  await db().batch(liste.map((m) => db().prepare(`DELETE FROM ${M} WHERE id=?`).bind(m.id)));
}
let propre = 0;
async function menage(t) {
  if (t - propre < 600000) return;
  propre = t;
  try {
    const { results } = await db().prepare(`SELECT id,sorte FROM ${M} WHERE (sorte<>'bloque' AND cree<?) OR cree<? LIMIT 200`).bind(t - GARDE, t - BLOCAGE).all();
    if (results.length) await retirer(results);
    await db().prepare(`DELETE FROM ${V} WHERE cree<?`).bind(t - BLOCAGE).run();
  } catch (e) { propre = 0; if (!absente(e)) console.error('Ménage des messages', e); }
}

// L'adresse n'est jamais gardée : seulement une empreinte qui change chaque jour, pour freiner les abus.
export const empreinte = (ip, t) => createHash('sha256').update(`${ip}|${Math.floor(t / JOUR)}|${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}`).digest('hex').slice(0, 32);

export const estBloque = async (visiteur) => !!(await db().prepare(`SELECT 1 AS oui FROM ${M} WHERE visiteur=? AND sorte='bloque' LIMIT 1`).bind(visiteur).first());
// Efface tout ce que cette personne a envoyé et ignore la suite pendant trente jours.
export async function bloquerVisiteur(visiteur) {
  await retirer((await db().prepare(`SELECT id,sorte FROM ${M} WHERE visiteur=? AND sorte<>'bloque'`).bind(visiteur).all()).results);
  await db().prepare(`INSERT INTO ${M}(id,visiteur,origine,sorte,nom,cree) VALUES(?,?,'','bloque','',?)`).bind(crypto.randomUUID(), visiteur, Date.now()).run();
}

export function recevoir({ visiteur, sorte, nom, pour, texte, son, ip }) {
  return essayer(async () => {
    visiteurValide(visiteur);
    check(['vocal', 'texte', 'dedicace'].includes(sorte), 'Type de message inconnu.');
    const m = { id: crypto.randomUUID(), sorte, nom: ecrit(nom, 40), pour: sorte === 'dedicace' ? ecrit(pour, 60) : '', texte: sorte === 'vocal' ? '' : ecrit(texte, TEXTE_MAX), duree: 0 };
    check(m.nom, 'Écris ton nom ou ton pseudo.');
    if (sorte === 'texte') check(m.texte, 'Écris ton message.');
    if (sorte === 'dedicace') check(m.pour, 'Dis pour qui est la dédicace.');
    if (sorte === 'vocal') {
      check(son?.length > DEBIT / 2 && son[0] === 0xff && (son[1] & 0xe0) === 0xe0, 'Ce vocal est vide ou illisible. Recommence.');
      m.duree = Math.round((son.length / DEBIT) * 100) / 100;
      check(m.duree <= VOCAL_MAX + 2, 'Ton vocal est trop long, une minute maximum.');
    }
    if ((await enDirect()).messages === false) throw new ApiError(409, 'La radio ne prend plus de messages pour le moment.');
    const t = Date.now(), origine = empreinte(ip, t);
    await menage(t);
    const vu = await db().prepare(`SELECT COUNT(*) FILTER (WHERE visiteur=? AND sorte='bloque') AS bloque, COUNT(*) FILTER (WHERE visiteur=? AND cree>?) AS moi, COUNT(*) FILTER (WHERE origine=? AND cree>?) AS voisins, COUNT(*) FILTER (WHERE sorte<>'bloque') AS tous, COALESCE(SUM(taille),0) AS place FROM ${M}`).bind(visiteur, visiteur, t - FENETRE, origine, t - FENETRE).first();
    // Une personne bloquée ne le sait pas : son message part, mais n'arrive nulle part.
    if (Number(vu.bloque)) return { ok: true };
    if (Number(vu.moi) >= 5) throw new ApiError(429, 'Tu as déjà envoyé plusieurs messages. Attends quelques minutes.');
    if (Number(vu.voisins) >= 40 || Number(vu.tous) >= 1500 || Number(vu.place) + (son?.length || 0) > PLACE) throw new ApiError(429, 'La radio reçoit trop de messages. Réessaie dans quelques minutes.');
    if (sorte === 'vocal') await bucket().put(chemin(m.id), son, { httpMetadata: { contentType: 'audio/mpeg' } });
    try {
      await db().prepare(`INSERT INTO ${M}(id,visiteur,origine,sorte,nom,pour,texte,duree,taille,cree) VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(m.id, visiteur, origine, sorte, m.nom, m.pour, m.texte, m.duree, son?.length || 0, t).run();
    } catch (e) { if (sorte === 'vocal') await bucket().delete(chemin(m.id)).catch(() => {}); throw e; }
    return { ok: true };
  });
}

export function reagir({ visiteur, envois }) {
  return essayer(async () => {
    visiteurValide(visiteur);
    check(envois && typeof envois === 'object', 'Réaction inconnue.');
    const liste = EMOJIS.map((e) => [e, Math.min(15, Math.floor(Number(envois[e]) || 0))]).filter(([, n]) => n > 0);
    check(liste.length, 'Réaction inconnue.');
    await enDirect();
    await db().batch(liste.map(([e, n]) => db().prepare(`INSERT INTO ${R}(emoji,total) VALUES(?,?) ON CONFLICT(emoji) DO UPDATE SET total=reactions.total+excluded.total`).bind(e, n)));
    return { ok: true };
  });
}

// Un vote par personne ; on peut changer d'avis tant que le vote est ouvert.
export function voter({ visiteur, sondage, choix }) {
  return essayer(async () => {
    visiteurValide(visiteur);
    const s = (await enDirect()).sondage;
    if (!s || s.id !== sondage || !s.ouvert) throw new ApiError(409, 'Ce vote est fermé.');
    check(Number.isInteger(choix) && choix >= 0 && choix < s.choix.length, 'Choix inconnu.');
    await db().prepare(`INSERT INTO ${V}(sondage,visiteur,choix,cree) VALUES(?,?,?,?) ON CONFLICT(sondage,visiteur) DO UPDATE SET choix=excluded.choix`).bind(s.id, visiteur, choix, Date.now()).run();
    return { votes: await compterVotes(s) };
  });
}
async function compterVotes(s) {
  if (!s) return [];
  const { results } = await db().prepare(`SELECT choix,COUNT(*) AS n FROM ${V} WHERE sondage=? GROUP BY choix`).bind(s.id).all();
  return s.choix.map((_, i) => Number(results.find((r) => Number(r.choix) === i)?.n || 0));
}

// Lu par chaque auditeur : seulement des totaux, gardés un instant pour ménager la base.
let garde = { a: 0 };
export async function ambiance(p, frais) {
  if (!p.direct && !p.sondage) return {};
  const t = Date.now(), cle = p.sondage?.id || '';
  if (!frais && garde.cle === cle && Math.abs(t - garde.a) < 1500) return garde.v;
  try {
    const { results } = await db().prepare(`SELECT emoji,total FROM ${R}`).all();
    const v = { reactions: Object.fromEntries(results.map((r) => [r.emoji, Number(r.total)])), votes: await compterVotes(p.sondage) };
    garde = { a: t, cle, v };
    return v;
  } catch (e) { if (!absente(e)) console.error('Ambiance', e); return {}; }
}

/* ---------- Régie ---------- */
export async function lister() {
  try {
    await menage(Date.now());
    const { results } = await db().prepare(`SELECT id,sorte,nom,pour,texte,duree,etat,cree FROM ${M} WHERE sorte<>'bloque' ORDER BY cree DESC LIMIT 200`).all();
    return { messages: results.map((m) => ({ ...m, duree: Number(m.duree), cree: Number(m.cree) })), ...(await ambiance((await ligne()).programme, true)) };
  } catch (e) { if (absente(e)) return { absent: true, messages: [] }; throw e; }
}
async function trouver(id) {
  check(typeof id === 'string' && UUID.test(id), 'Message inconnu.');
  const m = await db().prepare(`SELECT * FROM ${M} WHERE id=? AND sorte<>'bloque'`).bind(id).first();
  if (!m) throw new ApiError(404, 'Ce message n’est plus là.');
  return m;
}
export const agir = {
  async passe({ id }) { await db().prepare(`UPDATE ${M} SET etat='passe' WHERE id=?`).bind((await trouver(id)).id).run(); },
  async effacer({ id }) { await retirer([await trouver(id)]); },
  async vider() { await retirer((await db().prepare(`SELECT id,sorte FROM ${M} WHERE sorte<>'bloque' LIMIT 1500`).all()).results); },
  async bloquer({ id }) { await bloquerVisiteur((await trouver(id)).visiteur); },
};
export async function sonDuMessage(id, regie) {
  check(typeof id === 'string' && UUID.test(id), 'Message inconnu.');
  // Le public n'entend que le vocal que la régie a passé à l'antenne.
  if (pourLePublic(await ligne()).vocal?.id !== id) await regie();
  await trouver(id);
  return chemin(id);
}
