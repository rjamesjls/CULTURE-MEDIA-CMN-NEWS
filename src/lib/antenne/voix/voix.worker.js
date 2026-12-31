// Atelier de la voix off, hors de l'affichage : nettoyage, montage, effets, mélange et fichier final.
import { actifs, finir, limiter, limiterSortie, mixer, niveau, traiter, FE } from './traitement.js';
import { DROITE, assemblerCotes, resumer, silences } from './montage.js';

const REPERE = 4800, APRES = 9600; // comme dans enligne.js
const brutes = new Map(), propres = new Map();
let rnnoise = null, fond = null, dernier = null;

async function nettoyer(id, dire) {
  if (propres.has(id)) return propres.get(id);
  const x = brutes.get(id);
  if (!rnnoise) { const { Rnnoise } = await import('@shiguredo/rnnoise-wasm'); rnnoise = await Rnnoise.load(); }
  const etat = rnnoise.createDenoiseState(), T = rnnoise.frameSize, y = new Float32Array(x.length), f = new Float32Array(T);
  // L'outil rend chaque tranche avec deux tranches de retard : on la remet à sa place.
  for (let k = 0, n = Math.ceil(x.length / T) + 2; k < n; k++) {
    for (let i = 0; i < T; i++) f[i] = (x[k * T + i] || 0) * 32767;
    etat.processFrame(f);
    if (k > 1) for (let i = 0, o = (k - 2) * T; i < T && o + i < y.length; i++) y[o + i] = f[i] / 32767;
    if (k % 3000 === 2999) { dire(k / n); await new Promise((r) => setTimeout(r)); }
  }
  etat.destroy();
  propres.set(id, y);
  return y;
}

// Mélange de la prise d'origine et de la prise nettoyée, selon la force demandée.
async function sources(morceaux, bruit, dire) {
  const r = new Map();
  for (const id of new Set(morceaux.filter((m) => m.prise).flatMap((m) => [m.prise, m.prise + DROITE]))) {
    const x = brutes.get(id);
    if (!x) continue;
    if (!bruit) { r.set(id, x); continue; }
    // L'oreille entend le bruit en décibels : à 70 %, il doit déjà avoir presque disparu.
    const p = await nettoyer(id, dire), k = 1 - (1 - bruit / 100) ** 2.2;
    if (k === 1) { r.set(id, p); continue; }
    const y = new Float32Array(x.length);
    for (let i = 0; i < y.length; i++) y[i] = p[i] * k + x[i] * (1 - k);
    r.set(id, y);
  }
  return r;
}

// Volume par centième de seconde, pour dessiner la voix avant nettoyage.
function cretes(x) { const r = new Float32Array(Math.ceil(x.length / 480)); for (let k = 0; k < r.length; k++) { let m = 0; for (let i = k * 480, j = Math.min(x.length, i + 480); i < j; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } r[k] = m; } return r; }

// Pour l'écran et les silences : le plus fort des deux côtés.
const centre = ([a, b]) => (b ? a.map((v, i) => (Math.abs(b[i]) > Math.abs(v) ? b[i] : v)) : a);

// Une piste n'est recalculée que si elle a changé.
const pretes = new Map();
async function preparer({ pistes, effets, cible }, dire) {
  for (const x of pistes) {
    const reglages = { ...x.reglages, cible }, cle = JSON.stringify([x.morceaux, reglages, effets]);
    if (pretes.get(x.id)?.cle === cle) continue;
    const mesures = {}, voix = assemblerCotes(x.morceaux, await sources(x.morceaux, effets ? actifs(reglages).bruit : 0, dire));
    dire(0.9);
    pretes.set(x.id, { cle, canaux: effets ? traiter(voix, reglages, mesures) : finir([voix[0].slice(), (voix[1] || voix[0]).slice()], cible), info: { resume: resumer(centre(voix)), propre: cretes(centre(voix)), brut: cretes(centre(assemblerCotes(x.morceaux, brutes))), mesures, duree: voix[0].length / FE } });
  }
  for (const k of pretes.keys()) if (!pistes.some((x) => x.id === k)) pretes.delete(k);
}
function melanger({ pistes, effets, musique, cible, limiteur }, mesures) {
  const l = pistes.filter((x) => x.audible && x.morceaux.length), n = Math.max(0, ...l.map((x) => pretes.get(x.id).canaux[0].length));
  let canaux = [new Float32Array(n), new Float32Array(n)];
  for (const x of l) { const g = (x.volume ?? 100) / 100; pretes.get(x.id).canaux.forEach((c, k) => { const y = canaux[k]; for (let i = 0; i < c.length; i++) y[i] += c[i] * g; }); }
  if (l.length > 1 || l.some((x) => x.volume > 100)) limiter(canaux);
  const avec = musique && fond && effets && n;
  if (avec) canaux = mixer(canaux, fond, { ...musique, cible });
  if (n && effets) limiterSortie(canaux, limiteur, mesures);
  return { canaux, intro: avec ? musique.intro || 0 : 0 };
}

const faire = {
  prise({ id, canaux }) { canaux.forEach((c, k) => { brutes.set(id + (k ? DROITE : ''), c); propres.delete(id + (k ? DROITE : '')); }); },
  vider() { brutes.clear(); propres.clear(); pretes.clear(); fond = null; dernier = null; },
  fond({ canaux }) { fond = canaux; },
  async rendre(d, dire) {
    await preparer(d, dire);
    const sortie = {}, { canaux, intro } = melanger(d, sortie);
    dernier = canaux;
    const copie = canaux.map((c) => c.slice());
    const infos = Object.fromEntries(d.pistes.map((x) => [x.id, pretes.get(x.id).info]));
    return [{ canaux: copie, infos, intro, niveau: niveau(canaux), sortie }, copie.map((c) => c.buffer)];
  },
  // Les autres pistes seules, à entendre au casque pendant qu'on enregistre.
  async accompagner(d, dire) { await preparer(d, dire); const { canaux, intro } = melanger(d); return [{ canaux: canaux.map((c) => c.slice()), intro }]; },
  async silences({ morceaux, bruit, options }, dire) { return [{ zones: silences(centre(assemblerCotes(morceaux, await sources(morceaux, Math.max(bruit, 80), dire))), options) }]; },
  // Prise allégée pour la garder en ligne : environ 1 Mo par minute, avec un repère pour la recaler (voir enligne.js).
  async compresser({ id }) {
    const x = brutes.get(id), d = brutes.get(id + DROITE);
    if (!x) throw new Error('Cette prise n’est plus là.');
    const { createMp3Encoder } = await import('wasm-media-encoders');
    const e = await createMp3Encoder();
    e.configure({ sampleRate: FE, channels: d ? 2 : 1, bitrate: d ? 224 : 160 });
    const cotes = (d ? [x, d] : [x]).map((c) => { const y = new Float32Array(REPERE + APRES + x.length + FE * 0.2); y[REPERE] = 1; y[REPERE + 1] = -1; y.set(c, REPERE + APRES); return y; });
    const bouts = []; for (let i = 0; i < cotes[0].length; i += FE * 10) bouts.push(e.encode(cotes.map((y) => y.subarray(i, i + FE * 10))).slice());
    bouts.push(e.finalize().slice());
    return [{ fichier: new Blob(bouts, { type: 'audio/mpeg' }) }];
  },
  async mp3(_, dire) {
    if (!dernier) throw new Error('Rien à exporter.');
    const { createMp3Encoder } = await import('wasm-media-encoders');
    const e = await createMp3Encoder();
    e.configure({ sampleRate: FE, channels: 2, bitrate: 192 });
    const bouts = [], n = dernier[0].length, T = FE * 10;
    for (let i = 0; i < n; i += T) { bouts.push(e.encode(dernier.map((c) => c.subarray(i, i + T))).slice()); dire(i / n); }
    bouts.push(e.finalize().slice());
    return [{ fichier: new Blob(bouts, { type: 'audio/mpeg' }) }];
  },
  wav() {
    if (!dernier) throw new Error('Rien à exporter.');
    const n = dernier[0].length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b);
    const mot = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    mot(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); mot(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, FE, true); v.setUint32(28, FE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); mot(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) v.setInt16(44 + i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, dernier[c][i])) * 32767), true);
    return [{ fichier: new Blob([b], { type: 'audio/wav' }) }];
  },
};

// Une demande à la fois, dans l'ordre. Un rendu dépassé par un plus récent est sauté.
const file = []; let occupe = false;
self.onmessage = ({ data }) => { file.push(data); void suite(); };
async function suite() {
  if (occupe) return;
  occupe = true;
  while (file.length) {
    const d = file.shift();
    if (d.quoi === 'rendre' && file.some((x) => x.quoi === 'rendre')) { self.postMessage({ n: d.n, saute: true }); continue; }
    try {
      const [rep = {}, passe = []] = (await faire[d.quoi](d, (part) => self.postMessage({ n: d.n, part }))) || [];
      self.postMessage({ n: d.n, ok: true, ...rep }, passe);
    } catch (e) { self.postMessage({ n: d.n, erreur: e.message || 'Le calcul a échoué.' }); }
  }
  occupe = false;
}
