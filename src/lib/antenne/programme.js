// Moteur de la radio : à partir du programme enregistré et de l'heure, il dit ce qui passe.
// Le même calcul tourne sur le serveur, dans la régie et chez chaque auditeur,
// donc personne n'a besoin de rester connecté pour que la radio avance.
//
// Un titre : { uid, id, nom, artiste, mime, sorte, total, coupes:[{a,b}], bips:[{a,b}], tr, garder }
//   total  = durée du fichier en secondes ; coupes = passages retirés, en secondes du fichier
//   tr     = transition après ce titre (sinon celle du programme)
//   garder = false pour ne pas revenir dans la boucle
// Un programme : { titres, debut, pause, boucle, melange, trDef, jingles, ... }
//   debut  = heure (ms) où titres[0] a commencé ; 0 = musique arrêtée
//   pause  = heure (ms) de la mise en pause ; 0 = en lecture

export const BOUCLE = { non: 0, selection: 1, titre: 2 };
const MAX_ETAPES = 50000;

export function fusionner(coupes) {
  const sortie = [];
  for (const c of [...(coupes || [])].sort((x, y) => x.a - y.a)) {
    const der = sortie[sortie.length - 1];
    if (der && c.a <= der.b) der.b = Math.max(der.b, c.b);
    else sortie.push({ a: c.a, b: c.b });
  }
  return sortie;
}

// Passages conservés d'un fichier, une fois les coupes retirées.
export function passages(titre) {
  const sortie = [];
  let p = 0;
  for (const c of fusionner(titre.coupes)) {
    if (c.a > p) sortie.push({ a: p, b: Math.min(c.a, titre.total) });
    p = Math.max(p, c.b);
  }
  if (p < titre.total) sortie.push({ a: p, b: titre.total });
  return sortie;
}

export const dureeNette = (titre) => passages(titre).reduce((n, g) => n + g.b - g.a, 0);

// Position dans le montage -> position dans le fichier.
export function dansLeFichier(titre, pos) {
  const gardes = passages(titre);
  let reste = pos;
  for (const g of gardes) {
    if (reste < g.b - g.a) return g.a + reste;
    reste -= g.b - g.a;
  }
  return gardes.length ? gardes[gardes.length - 1].b : titre.total;
}

export const estBip = (titre, x) => (titre.bips || []).some((b) => x >= b.a && x < b.b);

export const transition = (titre, prog) => titre?.tr || prog.trDef || { type: 'Fondu', sec: 3 };

export function jingleDe(tr, prog) {
  return tr.type === 'Jingle' ? (prog.jingles || []).find((j) => j.id === tr.id) || null : null;
}

// Le fondu ne mange jamais plus d'un tiers d'un titre.
export function fondu(titre, prog) {
  const tr = transition(titre, prog);
  return tr.type === 'Fondu' ? Math.min(tr.sec, dureeNette(titre) / 3) : 0;
}

// Mélange reproductible : tout le monde doit tirer le même ordre.
function tirage(uid, n) {
  let h = 2166136261;
  for (const c of `${uid}:${n}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

export function suivre(prog) {
  const [cours, ...file] = prog.titres;
  if (prog.boucle === BOUCLE.titre) return prog.titres;
  if (prog.boucle === BOUCLE.selection && cours.garder !== false) {
    const tours = (cours.tours || 0) + 1;
    const place = prog.melange && file.length > 1 ? 1 + Math.floor(tirage(cours.uid, tours) * file.length) : file.length;
    file.splice(place, 0, { ...cours, tours });
  }
  return file;
}

// Temps entre le début de titres[0] et le début du titre suivant, en secondes.
function longueur(prog) {
  const cours = prog.titres[0];
  const nette = dureeNette(cours);
  const suite = prog.boucle !== BOUCLE.titre && prog.titres.length > 1;
  if (!suite) return { nette, total: nette, fondu: 0, jingle: null };
  const jingle = jingleDe(transition(cours, prog), prog);
  const f = fondu(cours, prog);
  return { nette, total: nette - f + (jingle?.total || 0), fondu: f, jingle };
}

/**
 * Ce qui passe à l'instant `maintenant`.
 * Renvoie null si la musique est arrêtée, sinon :
 * { titres, debut, pos, jingle, avant, dansFondu, finA }
 *   titres[0] = titre en cours, pos = secondes jouées de son montage
 *   jingle    = { ...jingle, pos } quand un jingle passe après titres[0]
 *   avant     = { titre, pos } titre précédent encore audible pendant un fondu
 */
export function situer(prog, maintenant) {
  if (!prog?.debut || !prog.titres?.length) return null;
  const heure = prog.pause || maintenant;
  let { titres, debut } = prog;
  let avant = null;

  // Raccourci : une boucle complète sans mélange revient au même point.
  if (prog.boucle === BOUCLE.selection && !prog.melange && titres.every((t) => t.garder !== false)) {
    let cycle = 0;
    let vue = titres;
    for (let i = 0; i < titres.length; i++) {
      cycle += longueur({ ...prog, titres: vue }).total * 1000;
      vue = [...vue.slice(1), vue[0]];
    }
    if (cycle > 0 && heure - debut > cycle * 2) debut += Math.floor((heure - debut) / cycle - 1) * cycle;
  }

  for (let n = 0; n < MAX_ETAPES; n++) {
    const vue = { ...prog, titres };
    const l = longueur(vue);
    if (!(l.total > 0)) return null;
    const pos = (heure - debut) / 1000;
    if (pos < l.total) {
      const base = { titres, debut, pos: Math.max(0, Math.min(pos, l.nette)), jingle: null, avant: null, finA: debut + l.total * 1000 };
      if (l.jingle && pos >= l.nette) return { ...base, jingle: { ...l.jingle, pos: pos - l.nette } };
      if (avant && pos < avant.fondu) return { ...base, avant: { titre: avant.titre, pos: avant.nette - avant.fondu + pos, reste: avant.fondu - pos, fondu: avant.fondu } };
      return base;
    }
    avant = l.fondu ? { titre: titres[0], nette: l.nette, fondu: l.fondu } : null;
    titres = suivre(vue);
    debut += l.total * 1000;
    if (!titres.length) return null;
  }
  return null;
}

// Heure de départ de chaque titre de la file, en secondes à partir de maintenant.
export function departs(prog, maintenant) {
  const ici = situer(prog, maintenant);
  const titres = ici ? ici.titres : prog.titres || [];
  let t = ici ? (ici.debut - (prog.pause || maintenant)) / 1000 : 0;
  return titres.map((titre, i) => {
    const d = Math.max(0, t);
    t += longueur({ ...prog, boucle: BOUCLE.non, titres: titres.slice(i) }).total;
    return d;
  });
}

// Ce que l'image doit montrer au public.
export function imagePublique(prog, titre) {
  if (!prog.video) return 'Onde';
  if (prog.ecran) return 'Écran';
  if (prog.camera && prog.direct) return 'Caméra';
  return titre?.mime?.startsWith('video/') ? 'Clip' : 'Onde';
}

export const programmeVide = () => ({
  titres: [], debut: 0, pause: 0, boucle: BOUCLE.selection, melange: false,
  trDef: { type: 'Fondu', sec: 3 }, jingles: [], musique: 100, volBip: 25,
  direct: false, camera: false, video: true, parle: false,
  bande: null, logo: true, mention: 'Direct',
  messages: true, monter: true, vocal: null, sondage: null,
});

// « Artiste - Titre (Clip officiel) » -> { artiste, nom }
export function separerTitre(brut) {
  const propre = String(brut || '')
    .replace(/\s*[([](?:[^)\]]*\b(?:official|officiel|video|vidéo|clip|audio|lyrics?|visualizer|hd|4k)\b[^)\]]*)[)\]]/gi, '')
    .replace(/\s+/g, ' ').trim();
  const m = propre.match(/^(.{1,80}?)\s+[-–—|]\s+(.+)$/);
  return m ? { artiste: m[1].trim(), nom: m[2].trim() } : { artiste: '', nom: propre || 'Sans titre' };
}

export const INVITES_MAX = 4;

/** Qui est à l'image : `grand` en grille, `petits` par-dessus. `ids` : invités, `clip` : le titre a une vidéo. */
export function composer(m, { ids = [], clip = false } = {}) {
  const cases = { Seul: ['moi'], Texte: ['moi', 'texte'], Duo: ['moi', ...ids], Invité: ids };
  if (m?.type !== 'Incrust') return { grand: cases[m?.type]?.length ? cases[m.type] : ['moi'], petits: [] };
  const de = (x) => ({ Moi: ['moi'], Invités: ids, Ensemble: ['moi', ...ids], Clip: clip ? ['clip'] : [] })[x] || [];
  const grand = de(m.grand), petits = de(m.petit).filter((x) => !grand.includes(x));
  return grand.length ? { grand, petits } : { grand: petits.length ? petits : ['moi'], petits: [] };
}

/** Emplacement de chaque case, en centièmes de la largeur. Sert au public, à la régie et à l'enregistrement. */
export function geometrie(m, { ids, clip, vertical = false, defile = false, bande = false } = {}) {
  const { grand, petits } = composer(m, { ids, clip });
  const haut = vertical ? (100 * 16) / 9 : 56.25;
  const cadre = !!m && m.cadre !== 'Aucun' && !petits.length && grand[0] !== 'clip';
  const g = !cadre ? { x: 0, y: 0, b: 0, e: vertical ? 0.8 : 0.4 } : vertical ? { x: 4, y: 13, b: defile ? 14 : 4, e: 4 } : { x: 3, y: 7.4, b: defile ? 8.6 : 3, e: 2.4 };
  const n = grand.length;
  const rangs = (vertical ? [[1], [1, 1], [1, 1, 1], [2, 2], [1, 2, 2]] : [[1], [2], [3], [2, 2], [3, 2]])[Math.min(n, 5) - 1];
  const h = (haut - g.y - g.b - g.e * (rangs.length - 1)) / rangs.length;
  const nom = (w) => (vertical ? Math.max(3.2, Math.min(5, w * 0.08)) : Math.max(1.7, Math.min(2.7, w * 0.062)));
  const cases = [];
  rangs.forEach((k, r) => {
    const large = 100 - g.x * 2;
    const w = (large - g.e * (k - 1)) / k;
    // Dernière rangée incomplète avec cadres : mêmes cases que la première, centrées.
    const wc = cadre && !vertical ? (large - g.e * (rangs[0] - 1)) / rangs[0] : w;
    const debut = g.x + (large - wc * k - g.e * (k - 1)) / 2;
    for (let i = 0; i < k; i++) cases.push({ quoi: grand[cases.length], x: debut + i * (wc + g.e), y: g.y + r * (h + g.e), w: wc, h, cadre, nom: nom(wc), bas: defile && !cadre && r === rangs.length - 1 });
  });
  if (petits.length) {
    const p = petits.length, e = 1.5;
    const w = Math.min({ Petit: 22, Grand: 40 }[m.taille] || 30, (94 - e * (p - 1)) / p) * (p > 1 ? 0.85 : 1);
    const hp = (w * 9) / 16, total = w * p + e * (p - 1);
    const x = m.coin?.endsWith('gauche') ? 3 : 97 - total;
    const y = m.coin?.startsWith('Haut') ? 8 : haut - 3 - hp - (defile ? 6 : 0) - (bande ? 9 : 0);
    petits.forEach((quoi, i) => cases.push({ quoi, x: x + i * (w + e), y, w, h: hp, petit: true, cadre: m.cadre !== 'Aucun', nom: nom(w) }));
  }
  return { cases, haut };
}
export const placer = (k, haut) => ({ position: 'absolute', left: `${k.x}%`, top: `${(100 * k.y) / haut}%`, width: `${k.w}%`, height: `${(100 * k.h) / haut}%` });
/** Cette image a-t-elle besoin d'un invité ? D'un clip ? */
export const veutInvite = (m) => !!m && (['Duo', 'Invité'].includes(m.type) || (m.type === 'Incrust' && [m.grand, m.petit].some((x) => x === 'Invités' || x === 'Ensemble')));
/** Invités en audio à l'antenne qui ne sont dans aucune case de l'image : leur nom s'affiche à part. */
export function nomsEnAudio(prog, vue) {
  if (!prog?.direct || (vue === 'Caméra' && veutInvite(prog.montage))) return '';
  return (prog.invites || []).filter((x) => x.audio && x.micro).map((x) => x.nom).join(', ');
}
export const veutClip = (m) => m?.type === 'Incrust' && [m.grand, m.petit].includes('Clip');
