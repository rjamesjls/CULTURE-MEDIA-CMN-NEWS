// Projets de voix off en ligne. L'espace est compté et se vide au fur et à mesure :
// une prise qui ne sert plus part tout de suite, un projet terminé ou oublié 30 jours aussi.
import { ApiError, bucket, check, db, id } from '@/lib/afoluku-radio/server';
import { PISTES_MAX, prisesUtiles } from './montage';
import { radioStorage, signedMediaUrl } from '@/lib/afoluku-radio/storage';

export const PLACE = 150 * 1024 * 1024;
const OUBLI = 30 * 86400000, ATTENTE = 3 * 3600000;
const chemin = (voix, son) => `voix/${voix}/${son}`;
const T = 'afoluku_radio.voix', S = 'afoluku_radio.voix_sons';

// Les fichiers d'abord, les lignes ensuite : si un effacement échoue, le prochain passage le reprend.
async function retirer(sons) {
  if (!sons.length) return;
  for (let i = 0; i < sons.length; i += 100) await bucket().delete(sons.slice(i, i + 100).map((s) => chemin(s.voix_id, s.id)));
  await db().batch(sons.map((s) => db().prepare(`DELETE FROM ${S} WHERE voix_id=? AND id=?`).bind(s.voix_id, s.id)));
}
const sonsDe = async (voix) => (await db().prepare(`SELECT * FROM ${S} WHERE voix_id=?`).bind(voix).all()).results;

async function menage() {
  const t = Date.now();
  await db().prepare(`DELETE FROM ${T} WHERE modifie<?`).bind(t - OUBLI).run();
  await retirer((await db().prepare(`SELECT s.* FROM ${S} s LEFT JOIN ${T} v ON v.id=s.voix_id WHERE v.id IS NULL AND s.cree<? LIMIT 300`).bind(t - ATTENTE).all()).results);
}

export async function lister(user) {
  try { await menage(); } catch (e) { console.error('Ménage des voix off', e); }
  const { results } = await db().prepare(`SELECT id,projet,version,modifie FROM ${T} WHERE owner_id=? ORDER BY modifie DESC LIMIT 200`).bind(user.id).all();
  return results.map((r) => { const { nom, pistes, morceaux, prises } = JSON.parse(r.projet); return { id: r.id, version: r.version, maj: Number(r.modifie), nom, pistes, morceaux, prises }; });
}
async function lire(user, voix) {
  const r = await db().prepare(`SELECT * FROM ${T} WHERE id=?`).bind(id(voix)).first();
  if (r && r.owner_id !== user.id) throw new ApiError(404, 'Projet introuvable.');
  return r;
}
export async function ouvrir(user, voix) {
  const r = await lire(user, voix);
  if (!r) throw new ApiError(404, 'Ce projet n’est plus en ligne.');
  const sons = await sonsDe(voix);
  return { version: r.version, projet: JSON.parse(r.projet), sons: await Promise.all(sons.map(async (s) => ({ id: s.id, url: await signedMediaUrl(chemin(voix, s.id)) }))) };
}
export async function envoi(user, { voix, son, taille }) {
  await lire(user, voix); id(son);
  check(Number.isSafeInteger(taille) && taille > 0 && taille <= 40 * 1024 * 1024, 'Cette prise est trop lourde pour être gardée en ligne.');
  const pris = await db().prepare(`SELECT COALESCE(SUM(taille),0) AS total FROM ${S} WHERE NOT(voix_id=? AND id=?)`).bind(voix, son).first();
  if (Number(pris.total) + taille > PLACE) throw new ApiError(507, 'L’espace en ligne des voix off est plein. Termine ou supprime un ancien projet. Celui-ci reste gardé sur cet appareil.');
  const deja = await db().prepare(`SELECT owner_id FROM ${S} WHERE voix_id=? AND id=?`).bind(voix, son).first();
  if (deja && deja.owner_id !== user.id) throw new ApiError(404, 'Projet introuvable.');
  const { data, error } = await radioStorage().createSignedUploadUrl(chemin(voix, son), { upsert: true });
  if (error) throw error;
  await db().prepare(`INSERT INTO ${S}(voix_id,id,owner_id,taille,cree) VALUES(?,?,?,?,?) ON CONFLICT(voix_id,id) DO UPDATE SET taille=excluded.taille,cree=excluded.cree`).bind(voix, son, user.id, taille, Date.now()).run();
  return { chemin: chemin(voix, son), jeton: data.token };
}
export async function garder(user, { id: voix, version, projet }) {
  id(voix);
  check(Number.isSafeInteger(version) && version >= 0, 'Version invalide.');
  check(projet && typeof projet.nom === 'string' && projet.nom.length <= 80 && Array.isArray(projet.morceaux) && Array.isArray(projet.prises), 'Projet invalide.');
  check(!projet.pistes || (Array.isArray(projet.pistes) && projet.pistes.length <= PISTES_MAX && projet.pistes.every((x) => Array.isArray(x?.morceaux))), 'Pistes invalides.');
  check(typeof projet.texte === 'string' && projet.texte.length <= 20000, 'Le texte à lire est trop long pour être gardé en ligne.');
  const sons = await sonsDe(voix), la = new Set(sons.map((s) => s.id)), sert = new Set(prisesUtiles(projet));
  if ([...sert].some((x) => !la.has(x))) throw new ApiError(409, 'Il manque une prise en ligne.');
  const { nom, pistes, active, cible, limiteur, morceaux, reglages, style, fond, texte } = projet;
  const contenu = JSON.stringify({ nom, pistes, active, cible, limiteur, morceaux, reglages, style, fond, texte, prises: projet.prises.filter((x) => sert.has(x?.id)).map(({ id: i, nom: n, n: l, stereo }) => ({ id: i, nom: String(n).slice(0, 80), n: l, ...(stereo ? { stereo: true } : {}) })) });
  const r = await lire(user, voix), t = Date.now();
  if (r) {
    const { meta } = await db().prepare(`UPDATE ${T} SET projet=?,version=version+1,modifie=? WHERE id=? AND version=?`).bind(contenu, t, voix, version).run();
    if (!meta.changes) throw new ApiError(412, 'Ce projet a changé sur un autre appareil.');
  } else await db().prepare(`INSERT INTO ${T}(id,owner_id,projet,version,modifie) VALUES(?,?,?,?,?)`).bind(voix, user.id, contenu, version + 1, t).run();
  // Une prise remplacée ou coupée ne sert plus en ligne ; l'appareil qui l'a enregistrée la garde.
  await retirer(sons.filter((s) => !sert.has(s.id)));
  return { version: version + 1, sons: [...sert] };
}
export async function effacer(user, voix) {
  const r = await lire(user, voix), sons = await sonsDe(voix);
  if (!r && sons.some((s) => s.owner_id !== user.id)) throw new ApiError(404, 'Projet introuvable.');
  await db().prepare(`DELETE FROM ${T} WHERE id=?`).bind(voix).run();
  await retirer(sons);
}
