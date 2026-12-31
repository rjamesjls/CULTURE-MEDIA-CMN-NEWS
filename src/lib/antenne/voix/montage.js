// Montage de la voix off. Un montage est une suite de morceaux ; les prises d'origine ne sont jamais modifiées.
// Morceau : { prise, de, a, gain?, entree?, sortie? } ou { silence: n }. Tout est compté en échantillons à 48 kHz.
import { FE } from './traitement.js';
export const long = (m) => (m.silence !== undefined ? m.silence : m.a - m.de);
export const duree = (l) => l.reduce((s, m) => s + long(m), 0);
const morceau = (m, a, b) => {
  if (m.silence !== undefined) return { silence: b - a };
  const { entree, sortie, ...reste } = m, n = long(m);
  return { ...reste, de: m.de + a, a: m.de + b, ...(entree && a === 0 ? { entree: Math.min(entree, b) } : {}), ...(sortie && b === n ? { sortie: Math.min(sortie, b - a) } : {}) };
};
/** Partie du montage comprise entre deux instants. */
export function extraire(l, a, b) {
  const r = []; let t = 0;
  for (const m of l) { const n = long(m), x = Math.max(0, a - t), y = Math.min(n, b - t); if (y > x) r.push(morceau(m, x, y)); t += n; }
  return r;
}
export const couper = (l, p) => [...extraire(l, 0, p), ...extraire(l, p, duree(l))];
export const remplacer = (l, a, b, neufs = []) => [...extraire(l, 0, a), ...neufs, ...extraire(l, b, duree(l))];
export const supprimer = (l, a, b) => remplacer(l, a, b);
export const taire = (l, a, b) => remplacer(l, a, b, [{ silence: b - a }]);
export const volume = (l, a, b, gain) => remplacer(l, a, b, extraire(l, a, b).map((m) => (m.silence !== undefined ? m : { ...m, gain: Math.max(0, Math.min(4, (m.gain ?? 1) * gain)) })));
export function fondu(l, a, b, sens) {
  const milieu = extraire(l, a, b).filter((m) => m.silence === undefined);
  // Un fondu porte sur un seul morceau : on garde le plus long de la sélection.
  const m = milieu.sort((x, y) => long(y) - long(x))[0];
  if (!m) return l;
  return remplacer(l, a, b, extraire(l, a, b).map((x) => (x.de === m.de && x.prise === m.prise && x.a === m.a ? { ...x, [sens]: long(x) } : x)));
}
/** Débuts des morceaux, pour les repères à l'écran. */
export const joints = (l) => { let t = 0; return l.map((m) => { const x = t; t += long(m); return x; }).slice(1); };

const LIEN = Math.round(FE * 0.004); // 4 ms : aucun « clic » aux coupes
export function assembler(l, prises) {
  const y = new Float32Array(duree(l)); let t = 0;
  for (const m of l) {
    const n = long(m), x = m.silence === undefined && prises.get(m.prise);
    if (x) {
      const g = m.gain ?? 1, e = Math.max(m.entree || 0, Math.min(LIEN, n >> 1)), s = Math.max(m.sortie || 0, Math.min(LIEN, n >> 1));
      for (let i = 0; i < n; i++) y[t + i] = (x[m.de + i] || 0) * g * Math.min(1, i / e, (n - 1 - i) / s);
    }
    t += n;
  }
  return y;
}

/** Silences à raccourcir : rend les zones à supprimer, de la dernière à la première. */
export function silences(x, { mini = 0.7, garder = 0.35 } = {}) {
  const pas = 480, n = Math.floor(x.length / pas), e = new Float32Array(n);
  for (let k = 0; k < n; k++) { let s = 0; for (let i = k * pas; i < (k + 1) * pas; i++) s += x[i] * x[i]; e[k] = 10 * Math.log10(s / pas + 1e-10); }
  if (!n) return [];
  const tri = Float32Array.from(e).sort(), fond = tri[Math.floor(n * 0.1)], fort = tri[Math.floor(n * 0.95)];
  if (fort < -70) return [];
  const seuil = Math.min(fort - 22, Math.max(fond + 8, fort - 38));
  const parle = Uint8Array.from(e, (v) => (v > seuil ? 1 : 0));
  // Un bruit isolé de moins de 50 ms n'est pas de la voix.
  for (let k = 0; k < n;) { if (!parle[k]) { k++; continue; } let j = k; while (j < n && parle[j]) j++; if (j - k < 5) parle.fill(0, k, j); k = j; }
  const zones = [];
  for (let k = 0; k < n;) {
    if (parle[k]) { k++; continue; }
    let j = k; while (j < n && !parle[j]) j++;
    const debut = k === 0, fin = j === n, marge = debut || fin ? 0.12 : garder / 2;
    if (debut && fin) return [];
    if (debut || fin || (j - k) * pas > mini * FE) {
      const a = debut ? 0 : k * pas + Math.round((fin ? 0.25 : marge) * FE), b = fin ? x.length : j * pas - Math.round(marge * FE);
      if (b - a > FE * 0.03) zones.push([a, b]);
    }
    k = j;
  }
  return zones.reverse();
}
