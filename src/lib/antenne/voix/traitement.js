// Effets de la voix off. Calcul pur sur des échantillons à 48 kHz : le même code sert à l'écoute, au fichier final et aux tests.
export const FE = 48000;
const db = (x) => 10 ** (x / 20);
const enDb = (x) => 20 * Math.log10(Math.max(x, 1e-9));
const coef = (ms) => Math.exp(-1 / ((ms / 1000) * FE));

/* ---------- Filtres ---------- */
export function filtre(type, f, { q = Math.SQRT1_2, gain = 0 } = {}) {
  const w = (2 * Math.PI * f) / FE, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40), r = 2 * Math.sqrt(A) * al;
  const [b0, b1, b2, a0, a1, a2] = {
    haut: () => [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al],
    bas: () => [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al],
    creux: () => [1, -2 * c, 1, 1 + al, -2 * c, 1 - al],
    cloche: () => [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A],
    graves: () => [A * (A + 1 - (A - 1) * c + r), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - r), A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r],
    aigus: () => [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r],
  }[type]();
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** Réponse du filtre à une fréquence, en dB : la courbe affichée est celle qui est appliquée. */
export function reponse([b0, b1, b2, a1, a2], f) {
  const w = (2 * Math.PI * f) / FE, c = Math.cos(w), s = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const n = (b0 + b1 * c + b2 * c2) ** 2 + (b1 * s + b2 * s2) ** 2, d = (1 + a1 * c + a2 * c2) ** 2 + (a1 * s + a2 * s2) ** 2;
  return 10 * Math.log10(n / d + 1e-12);
}
export function passer(x, [b0, b1, b2, a1, a2], y = x) {
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], o = b0 * v + z1;
    z1 = b1 * v - a1 * o + z2;
    z2 = b2 * v - a2 * o;
    y[i] = o;
  }
  return y;
}

/* ---------- Niveau perçu (norme ITU BS.1770) ---------- */
export function niveau(canaux) {
  const bloc = Math.round(FE * 0.1), n = Math.floor(canaux[0].length / bloc);
  const e = new Float64Array(Math.max(n, 0));
  for (const x of canaux) {
    const y = passer(x, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], new Float32Array(x.length));
    passer(y, [1, -2, 1, -1.99004745483398, 0.99007225036621]);
    for (let k = 0; k < n; k++) { let s = 0; for (let i = k * bloc; i < (k + 1) * bloc; i++) s += y[i] * y[i]; e[k] += s / bloc; }
  }
  const p = [];
  if (n < 4) { if (n) p.push(e.reduce((a, b) => a + b, 0) / n); } else for (let k = 0; k + 4 <= n; k++) p.push((e[k] + e[k + 1] + e[k + 2] + e[k + 3]) / 4);
  const lufs = (l) => (l.length ? -0.691 + 10 * Math.log10(l.reduce((a, b) => a + b, 0) / l.length + 1e-12) : -120);
  const un = p.filter((v) => lufs([v]) > -70);
  const seuil = lufs(un) - 10;
  return lufs(un.filter((v) => lufs([v]) > seuil));
}
const amplifier = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
export const crete = (x) => { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; };

/* ---------- Dynamique ---------- */
// Baisse les respirations et les petits bruits entre les phrases, sans couper les débuts de mots.
export const seuilPorte = (force) => -50 + force * 18;
// `note(i, dB)` relève la baisse appliquée, pour les aiguilles à l'écran.
// En stéréo, x est le centre et s la différence entre les côtés : les deux reçoivent la même baisse, l'image ne bouge pas.
export function porte(x, force, note, s, { tenir = 120, fermer = 60 } = {}) {
  const seuil = db(seuilPorte(force)), max = 6 + force * 24, avance = 480, tenue = (FE * tenir) / 1000;
  const ferme = coef(fermer), ouvre = coef(3), chute = coef(12);
  let env = 0, g = 1, garde = 0;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const q = i + avance, v = q < x.length ? Math.abs(x[q]) + (s ? Math.abs(s[q]) : 0) : 0;
    env = v > env ? v : chute * env + (1 - chute) * v;
    if (env > seuil) garde = tenue; else if (garde > 0) garde--;
    const but = garde > 0 ? 1 : db(-Math.min(max, 1.5 * (enDb(seuil) - enDb(env)) + 3));
    const k = but > g ? ouvre : ferme;
    g = k * g + (1 - k) * but;
    y[i] = x[i] * g; if (s) s[i] *= g;
    if (note && i % 48 === 0) note(i, -enDb(g));
  }
  return y;
}

// Dé-esseur : ne baisse que les aigus, et seulement quand un « s » ou un « ch » domine la voix.
export function deesser(x, force, note, s, hz = 4800) {
  const graves = (c) => passer(passer(c, filtre('bas', hz, { q: 0.6 }), new Float32Array(c.length)), filtre('bas', hz * 1.875, { q: 0.6 })), bas = graves(x), basS = s && graves(s);
  const mont = coef(0.8), desc = coef(35), lent = coef(50), max = 3 + force * 13, seuil = -3 - force * 9;
  let eh = 0, et = 0, g = 1;
  for (let i = 0; i < x.length; i++) {
    const h = x[i] - bas[i], hs = s ? s[i] - basS[i] : 0, ah = Math.abs(h) + Math.abs(hs), at = Math.abs(bas[i]) + (s ? Math.abs(basS[i]) : 0);
    eh = ah > eh ? mont * eh + (1 - mont) * ah : desc * eh;
    et = at > et ? mont * et + (1 - mont) * at : lent * et;
    const trop = eh > 0.004 ? enDb(eh) - enDb(et + 1e-4) - seuil : 0;
    const but = trop > 0 ? db(-Math.min(max, trop)) : 1;
    g = but < g ? mont * g + (1 - mont) * but : desc * g + (1 - desc) * but;
    x[i] = bas[i] + h * g; if (s) s[i] = basS[i] + hs * g;
    if (note && i % 48 === 0) note(i, -enDb(g));
  }
  return x;
}

export const reglageComp = (force) => ({ seuil: -20 - force * 8, taux: 1.5 + force * 4.5, genou: 8 });
/** Baisse, en dB, pour un niveau d'entrée donné. */
export function baisseComp(niv, { seuil, taux, genou }) {
  const d = niv - seuil, k = 1 - 1 / taux;
  return d <= -genou / 2 ? 0 : d < genou / 2 ? (k * (d + genou / 2) ** 2) / (2 * genou) : k * d;
}
export function compresser(x, force, { attaque = 6, relache = 140 } = {}, note, s) {
  const c = reglageComp(force), att = coef(attaque), rel = coef(relache), carre = coef(8);
  let p = 0, r = 0;
  for (let i = 0; i < x.length; i++) {
    p = carre * p + (1 - carre) * (x[i] * x[i] + (s ? s[i] * s[i] : 0));
    const niv = 10 * Math.log10(p + 1e-12) + 3, but = baisseComp(niv, c);
    r = but > r ? att * r + (1 - att) * but : rel * r + (1 - rel) * but;
    const g = db(-r); x[i] *= g; if (s) s[i] *= g;
    if (note && i % 48 === 0) note(i, r, niv);
  }
  return x;
}

export function courbeChaleur(force) {
  const k = 1 + force * 5, biais = 0.12 * force, z = Math.tanh(biais * k), n = 1 / (k * (1 - z * z)) ** 0.85;
  return (v) => (Math.tanh((v + biais) * k) - z) * n;
}
export function chaleur(x, force) {
  const f = courbeChaleur(force);
  for (let i = 0; i < x.length; i++) x[i] = f(x[i]);
  return passer(x, filtre('haut', 20));
}

// Empêche toute saturation : le gain baisse un peu avant la crête, jamais après.
export function limiter(canaux, plafond = db(-1.5), relache = 80, note) {
  const n = canaux[0].length, L = 240, lache = coef(relache);
  const besoin = new Float32Array(n + L);
  besoin.fill(1);
  for (let i = 0; i < n; i++) { let m = 0; for (const c of canaux) m = Math.max(m, Math.abs(c[i])); if (m > plafond) besoin[i] = plafond / m; }
  // minimum glissant sur les L échantillons à venir, puis moyenne sur la même durée
  const file = new Int32Array(n + L); let a = 0, b = 0;
  const mini = new Float32Array(n + L);
  for (let i = 0; i < n + L; i++) {
    while (b > a && besoin[file[b - 1]] >= besoin[i]) b--;
    file[b++] = i;
    if (file[a] <= i - L) a++;
    mini[i] = besoin[file[a]];
  }
  let g = 1; for (let i = 0; i < n + L; i++) { g = mini[i] < g ? mini[i] : Math.min(mini[i], lache * g + (1 - lache)); mini[i] = g; }
  let s = L;
  const passe = new Float32Array(L).fill(1);
  for (let i = 0; i < n + L; i++) {
    const v = mini[i]; s += v - passe[i % L]; passe[i % L] = v;
    const j = i - L + 1;
    if (note && j >= 0 && j < n && j % 48 === 0) note(j, -enDb(s / L));
    if (j >= 0 && j < n) for (const c of canaux) c[j] = Math.max(-plafond, Math.min(plafond, (c[j] * s) / L));
  }
  return canaux;
}

/* ---------- Espace ---------- */
export function echo(x, { mix, temps, retour }) {
  const D = Math.max(1, Math.round((temps / 1000) * FE)), fb = Math.min(0.85, retour), n = x.length;
  const a = new Float32Array(D), b = new Float32Array(D), g = new Float32Array(n), d = new Float32Array(n);
  const k = Math.exp((-2 * Math.PI * 4200) / FE); let la = 0, lb = 0;
  for (let i = 0, p = 0; i < n; i++, p = p + 1 === D ? 0 : p + 1) {
    const ea = a[p], eb = b[p];
    la = k * la + (1 - k) * eb; lb = k * lb + (1 - k) * ea;
    a[p] = x[i] + la * fb; b[p] = lb * fb;
    g[i] = ea * mix * 0.9 + eb * mix * 0.4; d[i] = ea * mix * 0.4 + eb * mix * 0.9;
  }
  return [g, d];
}
export function reverb(x, { mix, taille, pre: avant = 8 + taille * 30, ton = 50 }) {
  const n = x.length, fb = 0.7 + taille * 0.27, amorti = Math.max(0.02, Math.min(0.9, 0.45 - taille * 0.2 + (50 - ton) / 110)), pre = Math.round((FE * avant) / 1000);
  const entree = passer(passer(x, filtre('haut', 220), new Float32Array(n)), filtre('bas', 7500));
  return [0, 25].map((ecart) => {
    const y = new Float32Array(n);
    for (const t of [1215, 1293, 1390, 1476, 1548, 1623, 1695, 1760]) {
      const l = t + ecart, m = new Float32Array(l); let f = 0;
      for (let i = 0, p = 0; i < n; i++, p = p + 1 === l ? 0 : p + 1) { const v = m[p]; f = v * (1 - amorti) + f * amorti; m[p] = (i >= pre ? entree[i - pre] : 0) * 0.018 + f * fb; y[i] += v; }
    }
    for (const t of [605, 480, 371, 245]) {
      const l = t + ecart, m = new Float32Array(l);
      for (let i = 0, p = 0; i < n; i++, p = p + 1 === l ? 0 : p + 1) { const v = m[p], e = y[i]; y[i] = v - e; m[p] = e + v * 0.5; }
    }
    return amplifier(y, mix * 5);
  });
}

/* ---------- Réglages ---------- */
export const NATUREL = { bruit: 70, grondement: true, grondementHz: 75, ronflement: false, souffles: 25, porteTenue: 120, porteFerme: 60, graves: 0, gravesHz: 170, mediums: 0, mediumsHz: 450, presence: 2, presenceHz: 3300, brillance: 1, brillanceHz: 9000, deesseur: 35, deesseurHz: 4800, compression: 35, attaque: 6, relache: 140, chaleur: 0, douceur: 0, telephone: false, reverb: 0, reverbTaille: 30, reverbPre: 17, reverbTon: 50, echo: 0, echoTemps: 300, echoRetour: 30, cible: -16, eteint: [] };
export const MODULES = ['bruit', 'souffles', 'eq', 'deesseur', 'compression', 'chaleur', 'echo', 'reverb'];
export const STYLES = {
  Naturelle: {},
  Radio: { graves: 4, presence: 4, brillance: 3, deesseur: 55, compression: 75, chaleur: 30, souffles: 40 },
  Documentaire: { graves: 2, presence: 1, brillance: 2, compression: 45, chaleur: 12, reverb: 6, reverbTaille: 20 },
  Promo: { graves: 5, presence: 6, brillance: 5, deesseur: 65, compression: 95, chaleur: 45, souffles: 60, echo: 8, echoTemps: 180, echoRetour: 20 },
  'Grande salle': { compression: 45, reverb: 40, reverbTaille: 80, reverbPre: 32 },
  Téléphone: { telephone: true, compression: 85, chaleur: 55, graves: 0, presence: 0, brillance: 0 },
};
const borne = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
export function reglagesValides(r = {}) {
  const N = NATUREL, o = {};
  for (const k of ['bruit', 'souffles', 'deesseur', 'compression', 'chaleur', 'douceur', 'reverb', 'reverbTaille', 'reverbTon', 'echo', 'echoRetour']) o[k] = borne(r[k], 0, 100, N[k]);
  for (const [k, a, b] of [['grondementHz', 40, 180], ['porteTenue', 20, 600], ['porteFerme', 10, 400], ['deesseurHz', 3000, 8000], ['reverbPre', 0, 120], ['gravesHz', 60, 400], ['mediumsHz', 150, 1500], ['presenceHz', 1200, 7000], ['brillanceHz', 6000, 15000], ['attaque', 1, 60], ['relache', 40, 600]]) o[k] = borne(r[k], a, b, N[k]);
  for (const k of ['graves', 'mediums', 'presence', 'brillance']) o[k] = borne(r[k], -12, 12, N[k]);
  for (const k of ['grondement', 'ronflement', 'telephone']) o[k] = typeof r[k] === 'boolean' ? r[k] : N[k];
  return { ...o, echoTemps: borne(r.echoTemps, 60, 1000, N.echoTemps), cible: borne(r.cible, -30, -9, N.cible), eteint: MODULES.filter((m) => Array.isArray(r.eteint) && r.eteint.includes(m)) };
}
/** Réglages réellement appliqués : un module éteint ne fait rien. */
export function actifs(reglages) {
  const r = reglagesValides(reglages);
  for (const m of r.eteint) if (m === 'eq') r.graves = r.mediums = r.presence = r.brillance = 0; else r[m] = 0;
  return r;
}
/** Filtres de l'égaliseur, dans l'ordre. */
export const filtresEq = (r) => [
  ...(r.grondement ? [filtre('haut', r.grondementHz, { q: 0.54 }), filtre('haut', r.grondementHz, { q: 1.31 })] : []),
  ...(r.graves ? [filtre('graves', r.gravesHz, { gain: r.graves })] : []),
  ...(r.mediums ? [filtre('cloche', r.mediumsHz, { q: 1, gain: r.mediums })] : []),
  ...(r.presence ? [filtre('cloche', r.presenceHz, { q: 0.8, gain: r.presence })] : []),
  ...(r.brillance ? [filtre('aigus', r.brillanceHz, { gain: r.brillance })] : []),
];

// Voix montée -> voix traitée en stéréo. `queue` : ce que la réverb et l'écho ajoutent à la fin.
/** `entree` : une prise mono, ou [gauche, droite]. */
export function traiter(entree, reglages, mesures) {
  const [source, droite] = Array.isArray(entree) ? entree : [entree], r = actifs(reglages);
  // Baisse la plus forte par centième de seconde, pour chaque module qui agit sur le volume.
  const suivre = (nom) => mesures && ((mesures[nom] = new Float32Array(Math.ceil(source.length / 480) + 1)), nom === 'compression' && (mesures.entree = new Float32Array(mesures[nom].length).fill(-90)), (i, v, niv) => { const k = (i / 480) | 0; if (v > mesures[nom][k]) mesures[nom][k] = v; if (niv > mesures.entree?.[k]) mesures.entree[k] = niv; });
  let queue = 0;
  if (r.reverb) queue = Math.max(queue, 0.6 + (r.reverbTaille / 100) * 3.2);
  if (r.echo) queue = Math.max(queue, Math.min(5, (r.echoTemps / 1000) * (1 + 3 / -Math.log10(Math.max(0.05, Math.min(0.85, r.echoRetour / 100))))));
  let x = new Float32Array(source.length + Math.round(queue * FE));
  x.set(source);
  const s = droite && new Float32Array(x.length);
  if (s) for (let i = 0; i < source.length; i++) { x[i] = (source[i] + droite[i]) / 2; s[i] = (source[i] - droite[i]) / 2; }
  const filtrer = (f) => { passer(x, f); if (s) passer(s, f); };
  if (r.grondement) { filtrer(filtre('haut', r.grondementHz, { q: 0.54 })); filtrer(filtre('haut', r.grondementHz, { q: 1.31 })); }
  if (r.ronflement) for (const f of [50, 100, 150, 200, 250, 300]) filtrer(filtre('creux', f, { q: f < 120 ? 12 : 25 }));
  // Tous les micros arrivent au même niveau : les réglages suivants réagissent pareil pour chacun.
  const depart = niveau(s ? [x, s] : [x]), monte = db(Math.min(40, -20 - depart));
  if (depart > -100) { amplifier(x, monte); if (s) amplifier(s, monte); }
  if (r.souffles) x = porte(x, r.souffles / 100, suivre('souffles'), s, { tenir: r.porteTenue, fermer: r.porteFerme });
  if (r.telephone) { for (let k = 0; k < 2; k++) { filtrer(filtre('haut', 380)); filtrer(filtre('bas', 3100)); } filtrer(filtre('cloche', 1700, { q: 0.9, gain: 5 })); }
  for (const f of filtresEq({ ...r, grondement: false })) filtrer(f);
  if (r.deesseur) deesser(x, r.deesseur / 100, suivre('deesseur'), s, r.deesseurHz);
  if (r.compression) compresser(x, r.compression / 100, r, suivre('compression'), s);
  const canaux = s ? [x.map((v, i) => v + s[i]), x.map((v, i) => v - s[i])] : [x];
  if (r.chaleur) { canaux.forEach((c) => { chaleur(c, r.chaleur / 100); if (r.douceur) passer(c, filtre('bas', 16000 * 0.18 ** (r.douceur / 100))); }); if (s) canaux[0].forEach((v, i) => { x[i] = (v + canaux[1][i]) / 2; }); }
  if (!s) canaux.push(x.slice());
  const envoi = r.echo || r.reverb ? x.slice() : x;
  for (const [actif, fait] of [[r.echo, () => echo(envoi.slice(), { mix: (r.echo / 100) * 0.9, temps: r.echoTemps, retour: r.echoRetour / 100 })], [r.reverb, () => reverb(envoi.slice(), { mix: (r.reverb / 100) * 0.9, taille: r.reverbTaille / 100, pre: r.reverbPre, ton: r.reverbTon })]])
    if (actif) fait().forEach((e, c) => { for (let i = 0; i < e.length; i++) canaux[c][i] += e[i]; });
  return finir(canaux, r.cible);
}

// Deux passages : le limiteur mange un peu de niveau, le second le rend.
export function finir(canaux, cible) {
  for (let k = 0; k < 2; k++) {
    const n = niveau(canaux);
    if (n < -100) return canaux;
    const g = db(Math.max(-40, Math.min(40, cible - n)));
    canaux.forEach((c) => amplifier(c, g));
    limiter(canaux);
  }
  return canaux;
}

/* ---------- Limiteur final ---------- */
export const LIMITEUR = { actif: true, gain: 0, plafond: -1.5, relache: 80 };
export const limiteurValide = (l = {}) => ({ actif: l.actif !== false, gain: borne(l.gain, 0, 18, 0), plafond: borne(l.plafond, -12, -0.5, -1.5), relache: borne(l.relache, 10, 500, 80) });
/** Monte le son puis retient les crêtes au plafond. Éteint, il reste une sécurité à −0,5 dB. */
export function limiterSortie(canaux, reglage, mesures) {
  const l = limiteurValide(reglage), t = mesures && (mesures.limiteur = new Float32Array(Math.ceil(canaux[0].length / 480) + 1));
  if (l.actif && l.gain) canaux.forEach((c) => amplifier(c, db(l.gain)));
  return limiter(canaux, db(l.actif ? l.plafond : -0.5), l.relache, t && ((i, v) => { const k = (i / 480) | 0; if (v > t[k]) t[k] = v; }));
}

/* ---------- Musique de fond ---------- */
// La musique monte quand la voix se tait et redescend juste avant qu'elle reprenne.
export function mixer(voix, fond, { volume = 25, creux = 60, intro = 0, fin = 0, depart = 0, cible = -16 } = {}) {
  const av = Math.round(intro * FE), n = av + voix[0].length + Math.round(fin * FE), d0 = Math.round(depart * FE);
  const sortie = [new Float32Array(n), new Float32Array(n)];
  const long = fond[0].length - d0;
  if (long > 0) {
    const nf = niveau(fond.map((c) => c.subarray(d0, Math.min(c.length, d0 + FE * 60))));
    const base = db(cible - nf) * (volume / 100), haut = 1, sous = 1 - (creux / 100) * 0.85;
    const pas = 480, m = Math.ceil(n / pas), but = new Float32Array(m).fill(haut);
    for (let k = 0; k < m; k++) { let e = 0; for (let i = k * pas - av, j = Math.min(voix[0].length, i + pas), h = Math.max(0, i); h < j; h++) e = Math.max(e, Math.abs(voix[0][h])); if (e > 0.02) for (let q = Math.max(0, k - 30); q <= Math.min(m - 1, k + 50); q++) but[q] = sous; }
    const entre = Math.min(FE * 1.5, n / 4), sort = Math.min(FE * 2.5, n / 3), k1 = coef(180); let g = but[0];
    for (let i = 0; i < n; i++) {
      g = k1 * g + (1 - k1) * but[(i / pas) | 0];
      const f = Math.min(1, i / entre, (n - 1 - i) / sort) * g * base, q = d0 + (i % long);
      sortie[0][i] = fond[0][q] * f; sortie[1][i] = (fond[1] || fond[0])[q] * f;
    }
  }
  voix.forEach((c, k) => { for (let i = 0; i < c.length; i++) sortie[k][av + i] += c[i]; });
  return limiter(sortie);
}
