// Contrôle de ce que la régie envoie avant de l'enregistrer : rien d'inattendu n'entre en base.
import { INVITES_MAX, programmeVide, dureeNette } from './programme';

const nombre = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const texte = (v, max) => String(v ?? '').slice(0, max);
const erreur = (message) => { throw new Error(message); };

function intervalles(liste, total) {
  if (liste === undefined || liste === null) return [];
  if (!Array.isArray(liste) || liste.length > 60) erreur('60 passages maximum par titre.');
  return liste.map((c) => {
    if (!c || !nombre(c.a, 0, total + 1) || !nombre(c.b, 0, total + 1) || c.b <= c.a) erreur('Un passage à couper est invalide.');
    return { a: c.a, b: Math.min(c.b, total) };
  });
}

function transitionValide(tr) {
  if (!tr) return undefined;
  if (tr.type === 'Fondu' && nombre(tr.sec, 1, 12)) return { type: 'Fondu', sec: tr.sec };
  if (tr.type === 'Coupe') return { type: 'Coupe' };
  if (tr.type === 'Jingle' && typeof tr.id === 'string') return { type: 'Jingle', id: tr.id };
  return erreur('Transition inconnue.');
}

/** `connus` : Map des médias de la bibliothèque, id -> { titre, total, mime, sorte }. */
export function verifierProgramme(d, connus) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.titres)) erreur('Programme invalide.');
  if (d.titres.length > 500) erreur('500 titres maximum dans la file.');
  const base = programmeVide();
  const uids = new Set();
  const titres = d.titres.map((t) => {
    const media = connus.get(t?.id);
    if (!media) erreur('Un titre a été supprimé de la bibliothèque.');
    if (typeof t.uid !== 'string' || !/^[\w-]{4,60}$/.test(t.uid) || uids.has(t.uid)) erreur('Identifiant de titre invalide.');
    uids.add(t.uid);
    const titre = {
      uid: t.uid, id: t.id, nom: media.nom, artiste: media.artiste, mime: media.mime, sorte: media.sorte,
      total: media.total, coupes: intervalles(t.coupes, media.total), bips: intervalles(t.bips, media.total),
    };
    const tr = transitionValide(t.tr);
    if (tr) titre.tr = tr;
    if (t.garder === false) titre.garder = false;
    if (Number.isInteger(t.tours) && t.tours > 0) titre.tours = t.tours;
    if (dureeNette(titre) < 0.5) erreur(`Il ne reste presque rien de « ${titre.nom} ».`);
    return titre;
  });
  // Seuls les jingles réellement utilisés sont transmis aux auditeurs.
  const trDef = transitionValide(d.trDef) || base.trDef;
  const utiles = new Set([trDef, ...titres.map((t) => t.tr)].filter((t) => t?.type === 'Jingle').map((t) => t.id));
  const jingles = [...utiles].filter((i) => connus.has(i)).map((i) => ({ id: i, nom: connus.get(i).nom, total: connus.get(i).total }));
  const bande = d.bande && texte(d.bande.haut, 80).trim()
    ? { id: texte(d.bande.id, 40), emi: texte(d.bande.emi, 80), haut: texte(d.bande.haut, 80), bas: texte(d.bande.bas, 300) }
    : null;
  const ecran = d.ecran && texte(d.ecran.titre, 60).trim()
    ? { titre: texte(d.ecran.titre, 60), texte: texte(d.ecran.texte, 120), couleur: ['Jaune', 'Noir', 'Bleu'].includes(d.ecran.couleur) ? d.ecran.couleur : 'Jaune' }
    : null;
  const couleur = (c) => (['Jaune', 'Noir', 'Bleu'].includes(c) ? c : 'Jaune');
  const parmi = (x, liste) => (liste.includes(x) ? x : liste[0]);
  const m = d.montage;
  const montage = m && ['Seul', 'Texte', 'Duo', 'Invité', 'Incrust'].includes(m.type)
    ? { type: m.type, titre: texte(m.titre, 60), texte: texte(m.texte, 400), couleur: couleur(m.couleur), nom: texte(m.nom, 40), cadre: ['Jaune', 'Blanc', 'Rouge'].includes(m.cadre) ? m.cadre : 'Aucun',
      ...(m.type === 'Incrust' ? { grand: parmi(m.grand, ['Moi', 'Invités', 'Clip']), petit: parmi(m.petit, ['Moi', 'Invités', 'Ensemble', 'Clip']), coin: parmi(m.coin, ['Bas droite', 'Bas gauche', 'Haut droite', 'Haut gauche']), taille: parmi(m.taille, ['Moyen', 'Petit', 'Grand']) } : {}) }
    : null;
  const vus = new Set();
  const invites = (d.direct && Array.isArray(d.invites) ? d.invites : [])
    .filter((i) => /^invite-[\w-]{36}$/.test(i?.id) && !vus.has(i.id) && vus.add(i.id)).slice(0, INVITES_MAX)
    .map((i) => ({ id: i.id, nom: texte(i.nom, 40), micro: i.micro !== false, volume: nombre(i.volume, 0, 100) ? i.volume : 100, ...(i.audio === true ? { audio: true } : {}) }));
  const UUID = /^[a-f0-9-]{36}$/, v = d.vocal, s = d.sondage;
  const vocal = d.direct && v && UUID.test(v.id) && nombre(v.de, 1, 1e14) && nombre(v.duree, 0.1, 65) ? { id: v.id, nom: texte(v.nom, 40), de: Math.round(v.de), duree: v.duree } : null;
  const choix = Array.isArray(s?.choix) ? s.choix.map((c) => texte(c, 40).trim()).filter(Boolean).slice(0, 4) : [];
  const sondage = s && UUID.test(s.id) && texte(s.question, 120).trim() && choix.length > 1 ? { id: s.id, question: texte(s.question, 120).trim(), choix, ouvert: !!s.ouvert, image: !!s.image } : null;
  return {
    vocal, sondage, messages: d.messages !== false, monter: d.monter !== false,
    titres, trDef, jingles, bande, ecran, montage, invites,
    defile: texte(d.defile, 400).trim(),
    debut: nombre(d.debut, 0, 1e14) ? Math.round(d.debut) : 0,
    pause: nombre(d.pause, 0, 1e14) ? Math.round(d.pause) : 0,
    boucle: [0, 1, 2].includes(d.boucle) ? d.boucle : base.boucle,
    melange: !!d.melange,
    musique: nombre(d.musique, 0, 100) ? d.musique : 100,
    volBip: nombre(d.volBip, 0, 100) ? d.volBip : 25,
    direct: !!d.direct, camera: !!d.camera, video: d.video !== false, parle: !!d.parle && !!d.direct,
    logo: d.logo !== false,
    mention: ['Direct', 'Live', 'Aucune'].includes(d.mention) ? d.mention : 'Direct',
  };
}
