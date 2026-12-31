// Ce que le public et la régie partagent : réactions, limites des messages, résultats d'un sondage.
export const EMOJIS = ['❤️', '🔥', '👏', '😂', '😮', '🎉'];
export const VOCAL_MAX = 60; // secondes
export const TEXTE_MAX = 200;
export const DEBIT = 8000; // octets par seconde d'un vocal (MP3, 64 kbit/s)

/** « ? » et « ! » restent collés au dernier mot. */
export const colle = (t) => String(t).replace(/ ([?!:;])/g, '\u00A0$1');

/** Vocal à l'antenne en ce moment, avec sa position en secondes (négative juste avant le départ). */
export function vocalEnCours(prog, maintenant, avance = 3) {
  const v = prog?.vocal;
  if (!v || !prog.direct) return null;
  const x = (maintenant - v.de) / 1000;
  return x >= -avance && x < v.duree ? { ...v, x } : null;
}
export function parts(choix, votes = []) {
  const total = choix.reduce((n, _, i) => n + (votes[i] || 0), 0);
  return { total, liste: choix.map((nom, i) => ({ nom, n: votes[i] || 0, part: total ? Math.round((100 * (votes[i] || 0)) / total) : 0 })) };
}
export const texteImage = (m) => (m.sorte === 'dedicace' ? `Dédicace de ${m.nom} pour ${m.pour}${m.texte ? ` : ${m.texte}` : ''}` : `${m.nom} : ${m.texte}`);
