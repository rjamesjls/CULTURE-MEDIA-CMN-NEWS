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
});

// « Artiste - Titre (Clip officiel) » -> { artiste, nom }
export function separerTitre(brut) {
  const propre = String(brut || '')
    .replace(/\s*[([](?:[^)\]]*\b(?:official|officiel|video|vidéo|clip|audio|lyrics?|visualizer|hd|4k)\b[^)\]]*)[)\]]/gi, '')
    .replace(/\s+/g, ' ').trim();
  const m = propre.match(/^(.{1,80}?)\s+[-–—|]\s+(.+)$/);
  return m ? { artiste: m[1].trim(), nom: m[2].trim() } : { artiste: '', nom: propre || 'Sans titre' };
}
