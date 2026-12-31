'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/afoluku-radio/audio';
import { analyzeWaveform } from '@/lib/afoluku-radio/track-media';
import { uploadRadioFile } from '@/lib/afoluku-radio/upload';
import { FE, LIMITEUR, NATUREL, STYLES, limiteurValide, reglagesValides } from '@/lib/antenne/voix/traitement';
import * as M from '@/lib/antenne/voix/montage';
import * as P from '@/lib/antenne/voix/projets';
import * as L from '@/lib/antenne/voix/enligne';
import { Atelier, Ecouteur, Micro, convertir, decoder, enMono, enStereo, unSeulCote } from '@/lib/antenne/voix/studio';
import OndeVoix from './onde-voix';
import MicroIcone from './micro-icone';
import RackVoix, { Limiteur, Prereglages, VuMetre } from './rack-voix';

const maintenant = () => Date.now();
const FOND = { id: '', nom: '', volume: 25, creux: 60, intro: 2, fin: 3, depart: 0 };
const neuf = (nom) => ({ id: crypto.randomUUID(), nom, maj: maintenant(), morceaux: [], prises: [], reglages: NATUREL, style: 'Naturelle', fond: FOND, texte: '', cible: -16, limiteur: LIMITEUR });
const heure = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const jour = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const fichierNom = (n) => n.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'voix-off';

function Curseur({ nom, aide, v, min = 0, max = 100, unite = ' %', pas = 1, change }) {
  return (
    <label className="voix-curseur">
      <span><b>{nom}</b><output>{v}{unite}</output></span>
      <input type="range" min={min} max={max} step={pas} value={v} onChange={(e) => change(+e.target.value)} />
      {aide && <small>{aide}</small>}
    </label>
  );
}
function Case({ nom, aide, v, change }) {
  return <label className="voix-case"><input type="checkbox" checked={v} onChange={(e) => change(e.target.checked)} /><span><b>{nom}</b><small>{aide}</small></span></label>;
}

const cretesDe = (canaux) => { const r = new Float32Array(Math.ceil(canaux[0].length / 480)); for (const c of canaux) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]), k = (i / 480) | 0; if (v > r[k]) r[k] = v; } return r; };

export default function Voix() {
  const [projets, setProjets] = useState(null);
  const [p, poserP] = useState(null); // projet ouvert
  // La piste choisie est toujours rangée dans la liste des pistes après un changement.
  const setP = (x) => poserP((q) => M.replier(typeof x === 'function' ? x(q) : x));
  const [solo, setSolo] = useState('');
  const [essaiMicro, setEssaiMicro] = useState(false);
  const [main, setMain] = useState(false); // outil Déplacer
  const [lier, setLier] = useState(false);
  const [casque, setCasque] = useState(true);
  const [rendu, setRendu] = useState(null); // { resume, voixDuree, total, intro, niveau }
  const [curseur, setCurseur] = useState(0);
  const [selection, setSelection] = useState(null);
  const [loupe, setLoupe] = useState({ debut: 0, zoom: 1 });
  const [joue, setJoue] = useState(false);
  const [prise, setPrise] = useState(null); // null, { etape: 'ouverture'|'avant'|'compte'|'rec'|'fin', n }
  const [sec, setSec] = useState(0);
  const [btour, setBtour] = useState(1);
  const [mode, setMode] = useState('fin');
  const [avant, setAvant] = useState(true);
  const [micros, setMicros] = useState([]);
  const [appareil, setAppareil] = useState('');
  const [effets, setEffets] = useState(true);
  const [onglet, setOnglet] = useState('eq');
  const [boucle, setBoucle] = useState(false);
  const [passages, setPassages] = useState(null); // { de, long, ids, choisi } après une prise en boucle
  const priseVue = useRef(null); // ce qui se dessine pendant qu'on parle
  const [calcul, setCalcul] = useState(null);
  const [avis, setAvis] = useState('');
  const [biblio, setBiblio] = useState(null);
  const [envoi, setEnvoi] = useState(null); // { nom, sorte, etat }
  const [histo, setHisto] = useState({ passe: [], futur: [] });
  const [grandTexte, setGrandTexte] = useState(false);
  const [enLigne, setEnLigne] = useState(''); // état affiché en haut
  const [attend, setAttend] = useState('');
  const atelier = useRef(null), ecouteur = useRef(null), micro = useRef(null), cible = useRef(null), essai = useRef(0), fondVu = useRef(''), renduInfo = useRef(null), clavier = useRef(null), minuteur = useRef(null), projet = useRef(null), envoiEnCours = useRef(null);

  useEffect(() => {
    const a = (atelier.current = new Atelier((x) => setCalcul(x)));
    const e = (ecouteur.current = new Ecouteur((t) => { setJoue(false); if (t < (renduInfo.current?.total || 0) - 0.05) setCurseur(Math.max(0, t - (renduInfo.current?.intro || 0))); }));
    const m = (micro.current = new Micro({
      surNiveau: () => {},
      surFin: (msg) => { setAvis(msg); cible.current?.finir(); },
    }));
    L.lister().then(setProjets).catch((x) => { setProjets([]); setAvis(x.message); });
    return () => { essai.current += 1; clearInterval(minuteur.current); a.fermer(); e.fermer(); m.fermer(); };
  }, []);

  const enCours = !!prise, piste = p?.pistes.find((x) => x.id === p.active);
  useEffect(() => {
    if (!enCours) return;
    const garde = (e) => e.preventDefault();
    addEventListener('beforeunload', garde);
    return () => removeEventListener('beforeunload', garde);
  }, [enCours]);

  // Garde le projet à chaque changement.
  useEffect(() => {
    if (!p) return;
    const t = setTimeout(() => P.garder({ ...p, maj: maintenant() }).catch((e) => setAvis(e.message)), 400);
    return () => clearTimeout(t);
  }, [p]);

  // Garde aussi le projet en ligne, quelques secondes après le dernier changement.
  useEffect(() => { projet.current = p; });
  const synchroniser = async () => {
    while (envoiEnCours.current) await envoiEnCours.current;
    const q = projet.current;
    if (!q || !M.longueur(q) || !L.change(q)) return;
    const poser = (x) => setP((y) => (y?.id === q.id ? { ...y, ...x } : y));
    envoiEnCours.current = (async () => {
      setEnLigne('Envoi en ligne…');
      try {
        const sync = await L.envoyer(q, atelier.current);
        projet.current = projet.current?.id === q.id ? { ...projet.current, sync } : projet.current;
        poser({ sync });
        await P.garder({ ...(projet.current?.id === q.id ? projet.current : q), sync, maj: maintenant() });
        setEnLigne('Gardé en ligne');
      } catch (e) {
        if (e.status === 412) {
          // Modifié ailleurs entre-temps : personne ne perd son travail, celui-ci devient une copie.
          const copie = { id: crypto.randomUUID(), nom: `${q.nom.slice(0, 70)} (copie)`, sync: undefined };
          await P.garder({ ...q, ...copie, maj: maintenant() });
          poser(copie);
          await L.rapporter(q.id).catch(() => {}); // l'original reprend la version de l'autre appareil
          setAvis('Ce projet a aussi été modifié sur un autre appareil. Ton travail d’ici continue dans une copie.');
        } else if (e.status === 409) poser({ sync: q.sync && { ...q.sync, sons: [] } });
        else if (e.status === 507) { setAvis(e.message); setEnLigne('Seulement sur cet appareil'); } else setEnLigne('Pas encore en ligne');
      } finally { envoiEnCours.current = null; }
    })();
    await envoiEnCours.current;
  };
  const synchro = useRef(null);
  useEffect(() => { synchro.current = synchroniser; });
  const cleContenu = p && !enCours && L.change(p) && `${p.id}${p.sync?.sons?.length === 0}${L.contenu(p)}`;
  useEffect(() => {
    if (!cleContenu) return;
    const t = setTimeout(() => synchro.current(), 4000);
    return () => clearTimeout(t);
  }, [cleContenu]);

  const demande = (sans) => ({ pistes: p.pistes.filter((x) => x.id !== sans).map(({ id, morceaux, reglages, volume, muette }) => ({ id, morceaux, reglages, volume, audible: solo && solo !== sans ? id === solo : !muette })), effets, cible: p.cible, limiteur: p.limiteur, musique: p.fond.id ? p.fond : null });
  // Recalcule le son dès que le montage ou un réglage change.
  const cleRendu = p && JSON.stringify([p.id, p.pistes.map((x) => [x.id, x.morceaux, x.reglages, x.volume, x.muette]), p.cible, p.limiteur, solo, effets, p.fond, biblio === null]);
  useEffect(() => {
    if (!p) return;
    if (!M.longueur(p)) { ecouteur.current.charger(null); renduInfo.current = null; const t = setTimeout(() => setRendu(null)); return () => clearTimeout(t); }
    const t = setTimeout(async () => {
      setCalcul(0);
      try {
        if (p.fond.id && fondVu.current !== p.fond.id) {
          const r = await fetch(`/api/afoluku-radio/audio/${p.fond.id}`);
          if (!r.ok) throw new Error('La musique de fond ne se charge pas. Choisis-en une autre.');
          const canaux = await decoder(await r.arrayBuffer());
          fondVu.current = p.fond.id;
          await atelier.current.dire('fond', { canaux }, canaux.map((c) => c.buffer));
        }
        const r = await atelier.current.dire('rendre', demande());
        if (!r) return;
        const info = { infos: r.infos, total: r.canaux[0].length / FE, intro: r.intro, niveau: r.niveau, sortie: r.sortie.limiteur, melange: cretesDe(r.canaux) };
        renduInfo.current = info;
        ecouteur.current.charger(r.canaux);
        setRendu(info);
        setCalcul(null);
      } catch (e) { setCalcul(null); setAvis(e.message); }
    }, 180);
    return () => clearTimeout(t);
  }, [cleRendu]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (x) => setP((q) => ({ ...q, ...x }));
  const total = p ? M.duree(p.morceaux) / FE : 0;
  const ech = (t) => Math.round(t * FE);
  const tout = p ? M.longueur(p) / FE : 0, principale = !p || p.active === p.pistes[0].id; // la première piste se monte en décalant la suite, les autres restent calées
  const cadre = tout ? (p.pistes.length > 1 ? Math.max(tout * 1.1, 8) : tout) : 10;
  const vueDuree = Math.max(0.5, cadre / loupe.zoom);
  const vue = { debut: Math.max(0, Math.min(loupe.debut, cadre - vueDuree)), duree: vueDuree };
  const lireTete = () => { const t = ecouteur.current?.position(); return t === null || t === undefined ? null : t - (renduInfo.current?.intro || 0); };

  // Chaque modification du montage peut être annulée.
  // Un bouton qu'on tourne donne une seule étape : `cle` reconnaît le même geste.
  const photo = () => ({ pistes: p.pistes, active: p.active, limiteur: p.limiteur, cible: p.cible, fond: p.fond });
  const memoriser = (cle) => {
    const t = maintenant(), x = photo();
    setHisto((h) => (cle && h.cle === cle && t - h.t < 900 ? { ...h, t } : { passe: [...h.passe.slice(-99), x], futur: [], cle, t }));
  };
  const monter = (morceaux, ou, choix = null) => {
    setPassages(null);
    memoriser();
    change({ morceaux: principale ? morceaux : M.ranger(morceaux) });
    setSelection(choix);
    if (ou !== undefined) setCurseur(Math.max(0, Math.min(ou, M.duree(morceaux) / FE)));
  };
  // Annuler touche au montage, aux pistes et aux effets.
  const revenir = (x) => {
    const montage = (l) => JSON.stringify(l.map((y) => [y.id, y.morceaux]));
    poserP(M.choisirPiste({ ...p, ...x }, x.active));
    if (montage(x.pistes) !== montage(p.pistes) || x.active !== p.active) { setPassages(null); setSelection(null); }
  };
  const annuler = () => { const m = histo.passe.at(-1); if (!m) return; setHisto({ passe: histo.passe.slice(0, -1), futur: [photo(), ...histo.futur] }); revenir(m); };
  const refaire = () => { const m = histo.futur[0]; if (!m) return; setHisto({ passe: [...histo.passe, photo()], futur: histo.futur.slice(1) }); revenir(m); };

  /* ----- Pistes ----- */
  const prendrePiste = (id) => { if (id === p.active) return; poserP(M.choisirPiste(p, id)); setPassages(null); setSelection(null); setMode(id === p.pistes[0].id ? 'fin' : 'dessus'); };
  const changerPiste = (id, x) => setP((q) => ({ ...q, pistes: q.pistes.map((y) => (y.id === id ? { ...y, ...x } : y)) }));
  const nouvellePiste = (sorte) => {
    memoriser();
    const n = p.pistes.filter((x) => x.sorte === sorte).length + 1, id = crypto.randomUUID();
    const reglages = sorte === 'son' ? reglagesValides({ ...NATUREL, eteint: ['bruit', 'souffles', 'eq', 'deesseur', 'compression', 'chaleur'], grondement: false }) : NATUREL;
    poserP(M.choisirPiste({ ...p, pistes: [...p.pistes, { id, sorte, nom: `${sorte === 'son' ? 'Son' : 'Voix'} ${n}`, volume: sorte === 'son' ? 60 : 100, muette: false, morceaux: [], reglages, style: sorte === 'son' ? '' : 'Naturelle' }] }, id));
    setPassages(null); setSelection(null); setMode('dessus');
  };
  const retirerPiste = (id) => { memoriser(); const pistes = p.pistes.filter((x) => x.id !== id); poserP(M.choisirPiste({ ...p, pistes }, p.active === id ? pistes[0].id : p.active)); if (solo === id) setSolo(''); setSelection(null); setPassages(null); };

  const choisir = async (q) => {
    if (q.lieu !== 'en-ligne' && q.lieu !== 'plus-recent') return ouvrir(q);
    setAvis(''); setAttend(q.id);
    try { await ouvrir(await L.rapporter(q.id)); } catch (e) { setAvis(e.message); } finally { setAttend(''); }
  };
  const ouvrir = async (q) => {
    setEnLigne(q.sync && !L.change(q) ? 'Gardé en ligne' : '');
    setAvis(''); setRendu(null); setSelection(null); setCurseur(0); setLoupe({ debut: 0, zoom: 1 }); setHisto({ passe: [], futur: [] }); setEnvoi(null); setMode('fin'); setPassages(null); fondVu.current = '';
    try {
      await atelier.current.dire('vider');
      for (const x of q.prises) { const canaux = await P.lirePrise(x); if (!canaux) throw new Error(`Le son de « ${x.nom} » n’est plus sur cet appareil.`); await atelier.current.dire('prise', { id: x.id, canaux }, canaux.map((c) => c.buffer)); }
    } catch (e) { setAvis(e.message); }
    const o = M.avecPistes({ ...neuf(q.nom), ...q, reglages: reglagesValides(q.reglages), fond: { ...FOND, ...q.fond }, limiteur: limiteurValide(q.limiteur) });
    setSolo(''); setMain(false);
    if (o.active !== o.pistes[0].id) setMode('dessus');
    poserP(o);
    api('/api/antenne/regie').then((d) => setBiblio(d.bibliotheque)).catch(() => setBiblio([]));
  };
  const fermer = async () => {
    stop(); if (essaiMicro) { micro.current.fermer(); setEssaiMicro(false); }
    await P.garder({ ...p, maj: maintenant() }).catch(() => {});
    setAttend('fermer');
    await synchroniser();
    setAttend('');
    setP(null); setRendu(null); setProjets(await L.lister());
  };
  const effacer = async (q) => { if (!window.confirm(`Supprimer « ${q.nom} » et toutes ses prises ?`)) return; setAvis(''); try { if (q.lieu !== 'ici' || q.sync) await L.effacer(q.id); if (q.lieu !== 'en-ligne') await P.effacer(q); } catch (e) { setAvis(e.message); } setProjets(await L.lister()); };

  const stop = () => { ecouteur.current.stop(); setJoue(false); };
  const ecouter = () => {
    if (joue) { const t = lireTete(); stop(); if (t !== null) setCurseur(Math.max(0, Math.min(t, tout))); return; }
    if (!renduInfo.current) return;
    const i = renduInfo.current.intro;
    if (selection && selection[0] < tout) ecouteur.current.jouer(selection[0] + i, Math.min(selection[1], tout) + i, boucle);
    else if (boucle) ecouteur.current.jouer(0, undefined, true);
    else ecouteur.current.jouer(curseur < 0.02 || curseur >= tout - 0.05 ? 0 : curseur + i);
    setJoue(true);
  };

  /* ----- Enregistrer et reprendre ----- */
  const ranger = async (canaux, nom) => {
    const id = crypto.randomUUID(), n = canaux[0].length, stereo = canaux.length > 1;
    await P.garderPrise(id, canaux);
    await atelier.current.dire('prise', { id, canaux }, canaux.map((c) => c.buffer));
    return { id, nom, n, ...(stereo ? { stereo } : {}) };
  };
  const placer = (l, c, x) => {
    const m = [{ prise: x.id, de: 0, a: x.n }], fin = M.duree(l);
    if (c.mode === 'fin' || (!l.length && c.mode !== 'dessus' && principale)) return [[...l, ...m], fin / FE];
    if (!principale) return [M.poserSur(l, ech(c.de), m), c.de];
    // Choix au-delà de la fin : on comble avec du silence.
    const base = ech(c.de) > fin ? [...l, { silence: ech(c.de) - fin }] : l;
    const b = c.mode === 'selection' ? ech(c.a) : c.mode === 'curseur' ? M.duree(base) : ech(c.de);
    return [M.remplacer(base, ech(c.de), Math.min(b, M.duree(base)), m), c.de];
  };
  const poser = async (pcm, nom) => {
    const c = cible.current || { mode: 'fin' }, l = p.morceaux, x = await ranger(pcm, nom || `Prise ${p.prises.length + 1}`), [morceaux, a] = placer(l, c, x);
    memoriser();
    setP((q) => ({ ...q, morceaux, prises: [...q.prises, x] }));
    setPassages(null); setCurseur(a); setSelection([a, a + x.n / FE]);
  };
  // Prise en boucle : chaque tour devient une prise, le dernier tour complet est posé, on choisit ensuite.
  const poserBoucle = async (pcm) => {
    const c = cible.current, n = ech(c.a) - ech(c.de), l = p.morceaux, neuves = [];
    let tours = Math.floor(pcm[0].length / n); if (pcm[0].length - tours * n > n * 0.6 || !tours) tours += 1;
    for (let k = 0; k < tours; k++) { neuves.push(await ranger(pcm.map((c) => { const y = new Float32Array(n); y.set(c.subarray(k * n, (k + 1) * n)); return y; }), `Boucle ${p.prises.length + k + 1}`)); }
    const plein = Math.max(1, Math.floor(pcm[0].length / n)) - 1, [morceaux, a] = placer(l, c, neuves[plein]);
    memoriser();
    setP((q) => ({ ...q, morceaux, prises: [...q.prises, ...neuves] }));
    setPassages({ de: a, long: n, ids: neuves.map((x) => x.id), choisi: plein }); setCurseur(a); setSelection([a, a + n / FE]);
  };
  const passage = (k) => {
    const { de, long: n, ids } = passages;
    memoriser();
    change({ morceaux: M.remplacer(p.morceaux, ech(de), ech(de) + n, [{ prise: ids[k], de: 0, a: n }]) });
    setPassages({ ...passages, choisi: k }); setSelection([de, de + n / FE]);
  };
  // Voir son niveau avant d'enregistrer, sans rien garder.
  const testerMicro = async () => {
    if (essaiMicro) { micro.current.fermer(); setEssaiMicro(false); return; }
    setAvis(''); setEssaiMicro(true);
    try { await micro.current.ouvrir(appareil); navigator.mediaDevices.enumerateDevices().then((d) => setMicros(d.filter((x) => x.kind === 'audioinput'))).catch(() => {}); } catch (e) { setEssaiMicro(false); setAvis(e.message); }
  };
  const enregistrer = async () => {
    setEssaiMicro(false);
    const tour = (essai.current += 1), vif = () => essai.current === tour;
    if (boucle && !selection) return setAvis('Pour enregistrer en boucle, choisis d’abord une partie : glisse sur la timeline.');
    stop(); setAvis('');
    ecouteur.current.pret();
    const m = selection ? 'selection' : principale && mode === 'dessus' ? 'fin' : !principale && mode !== 'fin' ? 'dessus' : mode;
    const de = m === 'selection' ? selection[0] : m === 'fin' ? total : curseur;
    cible.current = { mode: m, de, a: selection?.[1], boucle, finir: () => finir(tour) };
    priseVue.current = { de, efface: m === 'selection' ? selection[1] : m === 'curseur' ? Infinity : 0, fin: boucle ? selection[1] : 0 };
    setPrise({ etape: 'ouverture' });
    try {
      await micro.current.ouvrir(appareil);
      if (!vif()) return micro.current.fermer();
      navigator.mediaDevices.enumerateDevices().then((d) => setMicros(d.filter((x) => x.kind === 'audioinput'))).catch(() => {});
      // Les autres pistes au casque, pour parler ou chanter dessus.
      const autres = casque && p.pistes.some((x) => x.id !== p.active && x.morceaux.length && !x.muette) ? await atelier.current.dire('accompagner', demande(p.active)) : null;
      if (!vif()) return;
      if (avant && de > 0.3 && renduInfo.current) {
        // On réécoute juste avant, pour reprendre sur le même ton.
        setPrise({ etape: 'avant' });
        const i = renduInfo.current.intro, t = Math.max(0, de - 3);
        ecouteur.current.jouer(t + i, de + i);
        await new Promise((r) => setTimeout(r, (de - t) * 1000 + 250));
        if (!vif()) return;
        ecouteur.current.stop();
      } else for (let n = 3; n; n--) { setPrise({ etape: 'compte', n }); await new Promise((r) => setTimeout(r, 750)); if (!vif()) return; }
      let retard = 0;
      if (autres) retard = ecouteur.current.accompagner(autres.canaux, de + autres.intro, boucle ? [selection[0] + autres.intro, selection[1] + autres.intro] : null) + (micro.current.ctx.baseLatency || 0) + 0.01;
      cible.current.retard = retard;
      micro.current.commencer();
      if (boucle) setBtour(1);
      const debut = maintenant(); setSec(0);
      minuteur.current = setInterval(() => { const t = (maintenant() - debut) / 1000; setSec(t); if (boucle) setBtour(Math.floor(t / (selection[1] - selection[0])) + 1); }, 200);
      setPrise({ etape: 'rec' });
    } catch (e) { if (vif()) { priseVue.current = null; setPrise(null); setAvis(e.message); } }
  };
  const finir = async (tour = essai.current) => {
    if (essai.current !== tour) return;
    essai.current += 1;
    clearInterval(minuteur.current);
    setPrise({ etape: 'fin' });
    try {
      let pcm = await micro.current.finir(p.stereo);
      ecouteur.current.stop();
      // Le son des autres pistes met un instant à sortir du casque : on recale la prise dessus.
      if (pcm && cible.current.retard) pcm = pcm.map((c) => c.slice(ech(cible.current.retard)));
      if (pcm && p.stereo && pcm.length < 2) setAvis('Ce micro envoie le même son des deux côtés : la prise est gardée en mono.');
      else if (pcm && unSeulCote(pcm)) setAvis('Le micro n’arrive que d’un côté. Choisis « Mono » pour l’entendre au milieu.');
      if (!pcm || pcm[0].length < FE * 0.15) setAvis('La prise est trop courte, rien n’a été ajouté.');
      else if (cible.current.boucle) await poserBoucle(pcm);
      else await poser(pcm);
    } catch (e) { setAvis(e.message); }
    priseVue.current = null;
    setPrise(null);
  };
  const abandonner = () => { essai.current += 1; clearInterval(minuteur.current); micro.current.fermer(); ecouteur.current.stop(); priseVue.current = null; setPrise(null); };
  const importer = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setAvis('');
    try { cible.current = principale ? { mode: 'fin' } : { mode: 'dessus', de: curseur }; const c = await decoder(await f.arrayBuffer()); const r = await convertir(c, FE); await poser(p.stereo || piste.sorte === 'son' ? enStereo(r) : [enMono(r)], f.name.replace(/\.[^.]+$/, '').slice(0, 60)); } catch (x) { setAvis(x.message); }
  };

  const prendreSon = async (id) => {
    const m = biblio.find((x) => x.id === id);
    if (!m) return;
    setAvis(''); setCalcul(0);
    try { const r = await fetch(`/api/afoluku-radio/audio/${id}`); if (!r.ok) throw new Error('Ce son ne se charge pas.'); cible.current = principale ? { mode: 'fin' } : { mode: 'dessus', de: curseur }; await poser(enStereo(await decoder(await r.arrayBuffer())), m.nom.slice(0, 60)); } catch (x) { setAvis(x.message); } finally { setCalcul(null); }
  };
  const lirePrise = () => {
    const v = priseVue.current;
    if (!v) return null;
    const tous = micro.current?.pics || [], pas = micro.current?.pas || 0.005;
    if (!v.fin) return { ...v, pics: tous, pas };
    const n = Math.max(1, Math.round((v.fin - v.de) / pas)); // en boucle : le tour en cours
    return { ...v, pics: tous.length ? tous.slice(Math.floor((tous.length - 1) / n) * n) : tous, pas };
  };

  /* ----- Montage ----- */
  const [sa, sb] = selection ? [Math.min(selection[0], total), Math.min(selection[1], total)] : [0, 0];
  const outils = p && [
    ['Supprimer', principale ? 'Enlève la partie et rapproche la suite' : 'Enlève la partie, la suite ne bouge pas', () => {
      if (!principale) return monter(M.taire(p.morceaux, ech(sa), ech(sb)), sa);
      if (!lier || p.pistes.length < 2) return monter(M.supprimer(p.morceaux, ech(sa), ech(sb)), sa);
      memoriser(); const pistes = p.pistes.map((x) => ({ ...x, morceaux: M.supprimer(x.morceaux, ech(sa), ech(sb)) }));
      poserP(M.choisirPiste({ ...p, pistes }, p.active)); setSelection(null); setCurseur(sa); setPassages(null);
    }, !!selection],
    ['Garder seulement ça', 'Enlève tout le reste', () => monter(principale ? M.extraire(p.morceaux, ech(sa), ech(sb)) : [{ silence: ech(sa) }, ...M.extraire(p.morceaux, ech(sa), ech(sb))], principale ? 0 : sa), !!selection],
    ['Mettre en silence', 'Coupe le son sans raccourcir', () => monter(M.taire(p.morceaux, ech(sa), ech(sb)), sa, selection), !!selection],
    ['Plus fort', '+3 dB sur la sélection', () => monter(M.volume(p.morceaux, ech(sa), ech(sb), 1.4125), sa, selection), !!selection],
    ['Moins fort', '−3 dB sur la sélection', () => monter(M.volume(p.morceaux, ech(sa), ech(sb), 1 / 1.4125), sa, selection), !!selection],
    ['Fondu au début', 'Le son monte doucement', () => monter(M.fondu(p.morceaux, ech(sa), ech(sb), 'entree'), sa, selection), !!selection],
    ['Fondu à la fin', 'Le son descend doucement', () => monter(M.fondu(p.morceaux, ech(sa), ech(sb), 'sortie'), sa, selection), !!selection],
    ['Couper avant le curseur', 'Enlève le début', () => monter(principale ? M.supprimer(p.morceaux, 0, ech(curseur)) : M.taire(p.morceaux, 0, Math.min(ech(curseur), M.duree(p.morceaux))), principale ? 0 : curseur), !selection && curseur > 0.01 && total > 0],
    ['Couper après le curseur', 'Enlève la fin', () => monter(M.extraire(p.morceaux, 0, ech(curseur)), curseur), !selection && curseur > 0.01 && curseur < total - 0.01],
    ['Ajouter 1 s de silence', 'Au niveau du curseur', () => monter(M.remplacer(p.morceaux, ech(curseur), ech(curseur), [{ silence: FE }]), curseur + 1), !selection],
  ];
  const sansSilences = async () => {
    setAvis(''); setCalcul(0);
    try {
      const { zones } = await atelier.current.dire('silences', { morceaux: p.morceaux, bruit: p.reglages.bruit });
      if (!zones.length) return setAvis('Je n’ai pas trouvé de silence trop long.');
      let l = p.morceaux, s = 0; for (const [a, b] of zones) { l = M.supprimer(l, a, b); s += b - a; }
      monter(l, 0);
      setAvis(`${zones.length} silence${zones.length > 1 ? 's' : ''} raccourci${zones.length > 1 ? 's' : ''}, ${(s / FE).toFixed(1).replace('.', ',')} s gagnées. « Annuler » les remet.`);
    } catch (e) { setAvis(e.message); } finally { setCalcul(null); }
  };

  /* ----- Sortie ----- */
  const fabriquer = async (quoi) => { setCalcul(0); try { return (await atelier.current.dire(quoi)).fichier; } finally { setCalcul(null); } };
  const telecharger = async (quoi) => {
    setAvis('');
    try { const u = URL.createObjectURL(await fabriquer(quoi)); Object.assign(document.createElement('a'), { href: u, download: `${fichierNom(p.nom)}.${quoi}` }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { setAvis(e.message); }
  };
  const ajouter = async (e) => {
    e.preventDefault();
    const { nom, sorte } = envoi, dire = (etat, fini) => setEnvoi({ nom, sorte, etat, fini });
    try {
      dire('Création du MP3…');
      const f = new File([await fabriquer('mp3')], `${fichierNom(nom)}.mp3`, { type: 'audio/mpeg' }), duration = renduInfo.current.total;
      dire('Envoi…');
      const { id } = await uploadRadioFile(f, { purpose: 'track', title: nom, mime: 'audio/mpeg', duration });
      await api('/api/antenne/titres', 'PATCH', { id, nom, artiste: '', sorte });
      try { await api(`/api/afoluku-radio/tracks/${id}/waveform`, 'PUT', { peaks: await analyzeWaveform(f, duration) }); } catch { /* l'onde est un plus */ }
      // Terminé : la voix est dans la radio, ses prises n'occupent plus de place en ligne.
      while (envoiEnCours.current) await envoiEnCours.current;
      if (projet.current.sync) await L.effacer(p.id).catch(() => {});
      setP((q) => ({ ...q, sync: { version: 0, sons: [], contenu: L.contenu(q), fini: true } }));
      setEnLigne('Terminé, gardé sur cet appareil');
      dire(`« ${nom} » est dans ta bibliothèque. Dans la régie, appuie sur le bouton plus de la timeline pour l’ajouter.`, true);
    } catch (x) { dire(x.message); }
  };

  const reglerTous = (x) => { memoriser(`${p.active}${'eteint' in x ? maintenant() : Object.keys(x)}`); setEffets(true); setP((q) => ({ ...q, style: Object.keys(x).join() === 'eteint' ? q.style : '', reglages: { ...q.reglages, ...x } })); };
  const mesure = () => { const i = renduInfo.current?.infos[p.active]; return { brut: i?.brut, propre: i?.propre, mesures: i?.mesures, duree: i?.duree || 1, tete: lireTete() }; };
  const reglerFond = (k) => (v) => { memoriser(`fond${k}`); setP((q) => ({ ...q, fond: { ...q.fond, [k]: v } })); };
  useEffect(() => {
    clavier.current = (e) => {
      if (!p || prise || envoi || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
      if (e.target.getAttribute?.('role') === 'slider' && e.code !== 'Space' && !e.metaKey && !e.ctrlKey) return;
      if (e.code === 'Space') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) ecouter(); return; }
      if (e.type !== 'keydown') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) refaire(); else annuler(); }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selection) { e.preventDefault(); outils[0][2](); }
    };
  });
  useEffect(() => { const f = (e) => clavier.current(e); addEventListener('keydown', f); addEventListener('keyup', f); return () => { removeEventListener('keydown', f); removeEventListener('keyup', f); }; }, []);

  if (!p) return (
    <div className="antenne voix">
      <header className="voix-tete"><h1>Voix off</h1></header>
      <main className="voix-accueil">
        {avis && <p role="alert" className="voix-avis">{avis}</p>}
        <button className="voix-fort" onClick={() => ouvrir(neuf(`Voix off du ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`))}>Nouvelle voix off</button>
        <p>Tes projets sont gardés sur cet appareil et en ligne, pour les reprendre ailleurs. En ligne, tout s’efface au fur et à mesure : une prise qui ne sert plus, un projet ajouté à la radio, ou un projet oublié depuis 30 jours. Sur cet appareil, rien ne s’efface tout seul.</p>
        {projets?.map((q) => (
          <div key={q.id} className="voix-projet">
            <button onClick={() => choisir(q)} disabled={!!attend}><b>{q.nom}</b><span>{attend === q.id ? 'Téléchargement… ' : ''}{heure(M.longueur(q) / FE)}, {q.prises.length} prise{q.prises.length > 1 ? 's' : ''}, modifié le {jour(q.maj)}, {{ ici: 'sur cet appareil', partout: 'sur cet appareil et en ligne', 'en-ligne': 'en ligne', 'plus-recent': 'version plus récente en ligne' }[q.lieu]}</span></button>
            <button onClick={() => effacer(q)} aria-label={`Supprimer ${q.nom}`}>Supprimer</button>
          </div>
        ))}
      </main>
    </div>
  );

  const R = p.reglages, vide = !tout, rec = prise?.etape === 'rec';
  const choixMode = principale ? [['fin', 'À la suite'], ['curseur', 'Refaire à partir du curseur'], ['inserer', 'Insérer au curseur']] : [['dessus', 'Au curseur'], ['fin', 'À la suite']];
  return (
    <div className="antenne voix">
      <header className="voix-tete">
        <button onClick={fermer} disabled={enCours || !!attend}>{attend ? 'Envoi…' : 'Mes voix off'}</button>
        <input aria-label="Nom de la voix off" value={p.nom} maxLength={80} onChange={(e) => change({ nom: e.target.value })} />
        {enLigne && <span className="voix-enligne" role="status">{enLigne === 'Gardé en ligne' && L.change(p) ? 'Modifié, envoi dans un instant' : enLigne}</span>}
        <button className="voix-fort" disabled={vide || enCours} onClick={() => { stop(); setEnvoi({ nom: p.nom.trim() || 'Voix off', sorte: 'voiceover', etat: '' }); }}>Ajouter à la radio</button>
      </header>
      <main className="voix-corps">
        {avis && <p role="status" className="voix-avis">{avis}<button onClick={() => setAvis('')}>Fermer</button></p>}
        <section className="voix-piste" aria-label="Montage">
          <div className="voix-pistes" data-plusieurs={p.pistes.length > 1 ? 'oui' : 'non'}>
            {p.pistes.map((x) => {
              const la = x.id === p.active;
              return (
                <div key={x.id} className="piste" data-active={la ? 'oui' : 'non'} data-muette={(solo ? solo !== x.id : x.muette) ? 'oui' : 'non'}>
                  {p.pistes.length > 1 && (
                    <div className="piste-tete">
                      <input aria-label="Nom de la piste" value={x.nom} maxLength={40} onFocus={() => !enCours && prendrePiste(x.id)} onChange={(e) => { memoriser(`nom${x.id}`); changerPiste(x.id, { nom: e.target.value }); }} />
                      <div>
                        <button aria-pressed={x.muette} aria-label={`Couper ${x.nom}`} title="Couper cette piste" onClick={() => { memoriser(); changerPiste(x.id, { muette: !x.muette }); }} disabled={enCours}>M</button>
                        <button aria-pressed={solo === x.id} aria-label={`Écouter ${x.nom} seule`} title="Écouter cette piste seule" onClick={() => setSolo(solo === x.id ? '' : x.id)} disabled={enCours}>S</button>
                        <input type="range" min="0" max="150" value={x.volume} aria-label={`Volume de ${x.nom}`} title={`Volume ${x.volume} %`} onChange={(e) => { memoriser(`volume${x.id}`); changerPiste(x.id, { volume: +e.target.value }); }} />
                        {x.id !== p.pistes[0].id && <button aria-label={`Supprimer ${x.nom}`} title="Supprimer cette piste" onClick={() => retirerPiste(x.id)} disabled={enCours}>×</button>}
                      </div>
                    </div>
                  )}
                  <OndeVoix resume={x.morceaux.length ? rendu?.infos[x.id]?.resume : null} total={p.pistes.length > 1 ? cadre : tout} joints={M.joints(x.morceaux).map((t) => t / FE)} active={la} curseur={curseur} selection={la ? selection : null} vue={vue} lireTete={lireTete} lirePrise={la ? lirePrise : undefined} large={boucle}
                    zones={M.blocs(x.morceaux).map(([a, b]) => [a / FE, b / FE])} surDeplacer={main && !enCours ? (a, b, d) => { memoriser(); const n = M.deplacer(x.morceaux, ech(a), ech(b), ech(a + d)); poserP(M.choisirPiste({ ...p, pistes: p.pistes.map((y) => (y.id === x.id ? { ...y, morceaux: n } : y)) }, x.id)); setPassages(null); setSelection(null); setMode(x.id === p.pistes[0].id ? 'fin' : 'dessus'); } : undefined}
                    surCurseur={(t) => { if (enCours) return; prendrePiste(x.id); const c = p.pistes.length > 1 ? t : Math.min(t, tout); setCurseur(c); if (joue && !boucle) ecouteur.current.jouer(t + (renduInfo.current?.intro || 0)); }}
                    surSelection={(z) => { if (enCours) return; prendrePiste(x.id); setSelection(z); }} />
                </div>
              );
            })}
          </div>
          {vide && !enCours && <p className="voix-vide">{boucle ? 'Glisse ici pour choisir la longueur de la boucle, puis enregistre.' : 'Appuie sur « Enregistrer » et parle. Ta voix se dessinera ici.'}</p>}
          {enCours && !rec && <div className="voix-prise" role="status"><b data-grand={prise.etape === 'compte' ? 'oui' : 'non'}>{prise.etape === 'compte' ? prise.n : { ouverture: 'Le micro s’ouvre…', avant: 'Écoute, puis reprends…', fin: 'Je garde ta prise…' }[prise.etape]}</b></div>}
          {enCours && <div className="voix-entree"><span role="status">{rec ? `Ça enregistre en ${p.stereo ? 'stéréo' : 'mono'}, ${heure(sec)}${boucle ? `, tour ${btour}` : ''}` : 'Prépare-toi'}</span></div>}
          {(enCours || essaiMicro) && <VuMetre micro vu={() => micro.current?.vu() || null} />}
          {!enCours && (
            <div className="voix-ajout">
              <button onClick={() => nouvellePiste('voix')} disabled={p.pistes.length >= M.PISTES_MAX}>+ Piste voix</button>
              <button onClick={() => nouvellePiste('son')} disabled={p.pistes.length >= M.PISTES_MAX}>+ Piste son ou jingle</button>
              {!vide && <button aria-pressed={main} onClick={() => setMain(!main)} title="Prends un son et glisse-le le long de la timeline">Déplacer</button>}
            </div>
          )}
          {loupe.zoom > 1 && tout > 0 && <input className="voix-defile" type="range" min="0" max={Math.max(0.01, cadre - vue.duree)} step="0.01" value={vue.debut} onChange={(e) => setLoupe({ ...loupe, debut: +e.target.value })} aria-label="Avancer dans l’onde" />}
          <div className="voix-commandes">
            {rec || prise?.etape === 'fin' ? <button className="voix-rec" data-rec="oui" onClick={() => finir()} disabled={!rec}>Arrêter</button>
              : enCours ? <button className="voix-rec" onClick={abandonner}>Annuler la prise</button>
                : <button className="voix-rec" onClick={enregistrer}><MicroIcone ouvert taille={26} />{boucle ? 'Enregistrer en boucle' : selection && !vide ? 'Refaire la sélection' : 'Enregistrer'}</button>}
            {rec && <button onClick={abandonner}>Jeter cette prise</button>}
            {!enCours && <>
              <button className="voix-lire" onClick={ecouter} disabled={!rendu}>{joue ? 'Pause' : selection ? 'Écouter la sélection' : 'Écouter'}</button>
              <button className="voix-boucle" onClick={() => { setBoucle(!boucle); if (joue) stop(); }} aria-pressed={boucle} title="Écoute et enregistrement tournent en boucle sur la partie choisie"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11a7 7 0 0 1 7-6h8M16 2l3 3-3 3M20 13a7 7 0 0 1-7 6H5M8 22l-3-3 3-3" /></svg>Boucle</button>
              <button onClick={annuler} disabled={!histo.passe.length}>Annuler</button>
              <button onClick={refaire} disabled={!histo.futur.length}>Rétablir</button>
              <span className="voix-temps">{selection ? `${(sb - sa).toFixed(1).replace('.', ',')} s choisies` : `${heure(curseur)} / ${heure(tout)}`}</span>
              <span className="voix-loupe">
                <button aria-label="Dézoomer" onClick={() => setLoupe({ ...loupe, zoom: Math.max(1, loupe.zoom / 2) })} disabled={loupe.zoom <= 1}>−</button>
                <button aria-label="Zoomer" onClick={() => { const c = selection ? (sa + sb) / 2 : curseur, z = Math.min(64, loupe.zoom * 2); setLoupe({ zoom: z, debut: c - cadre / z / 2 }); }} disabled={vide || tout / loupe.zoom < 1}>+</button>
              </span>
            </>}
            {calcul !== null && !enCours && <span className="voix-calcul" role="status">{calcul > 0 && calcul < 0.9 ? `Nettoyage ${Math.round(calcul * 100)} %` : 'Calcul…'}</span>}
          </div>
          {passages && !enCours && (
            <div className="voix-passages" role="group" aria-label="Tours de la boucle"><b>Garde le meilleur tour</b>{passages.ids.map((x, k) => <button key={x} aria-pressed={passages.choisi === k} onClick={() => passage(k)}>Tour {k + 1}</button>)}</div>
          )}
          {!enCours && !vide && <VuMetre vu={() => ecouteur.current?.vu() || null} niveau={rendu?.niveau} />}
        </section>

        {!enCours && (
          <div className="voix-colonnes">
            <section aria-label="Prises et montage">
              {!vide && (
                <>
                  <h2>Où va la prochaine prise</h2>
                  {selection ? <p>Elle remplacera la partie sélectionnée.</p> : (
                    <div className="voix-choix" role="group">{choixMode.map(([c, n]) => <button key={c} aria-pressed={(mode === c)} onClick={() => setMode(c)}>{n}</button>)}</div>
                  )}
                  {p.pistes.length > 1 && <Case nom="Entendre les autres pistes en parlant" aide="Avec un casque, sinon le micro les reprend." v={casque} change={setCasque} />}
                  <Case nom="M’entendre 3 secondes avant de reprendre" aide="Pour repartir sur le même ton. Mieux avec un casque." v={avant} change={setAvant} />
                  <h2>Couper et ajuster</h2>
                  <p>{selection ? 'Choisis ce que tu fais de la sélection.' : 'Glisse le doigt ou la souris sur l’onde pour choisir une partie.'}</p>
                  <div className="voix-outils">{outils.filter((o) => o[3]).map(([n, aide, agir]) => <button key={n} onClick={agir} title={aide}>{n}</button>)}</div>
                  {principale && p.pistes.length > 1 && <Case nom="Couper aussi les autres pistes" aide="Quand tu supprimes un passage, tout reste calé." v={lier} change={setLier} />}
                  {principale && total > 0 && <button className="voix-large" onClick={sansSilences}>Raccourcir tous les silences</button>}
                </>
              )}
              <h2>Micro</h2>
              <div className="voix-choix" role="group" aria-label="Mono ou stéréo">{[[false, 'Mono'], [true, 'Stéréo']].map(([v, n]) => <button key={n} aria-pressed={!!p.stereo === v} onClick={() => change({ stereo: v })}>{n}</button>)}</div>
              <p>{p.stereo ? 'Garde le côté gauche et le côté droit séparés. Il faut un micro stéréo, ou deux micros sur ta table.' : 'Ta voix est au milieu, dans les deux oreilles. Le bon choix pour une voix off.'}</p>
              <button className="voix-large" aria-pressed={essaiMicro} onClick={testerMicro}>{essaiMicro ? 'Arrêter le test' : 'Tester le micro'}</button>
              <select aria-label="Micro" value={appareil} onChange={(e) => { setAppareil(e.target.value); if (essaiMicro) { micro.current.fermer(); setEssaiMicro(false); } }}>
                <option value="">Micro par défaut</option>
                {micros.filter((m) => m.deviceId && m.deviceId !== 'default').map((m) => <option key={m.deviceId} value={m.deviceId}>{m.label || 'Micro'}</option>)}
              </select>
              <h2>Ajouter un son</h2>
              <select aria-label="Son de la radio" value="" onChange={(e) => prendreSon(e.target.value)}><option value="">Prendre dans la radio…</option>{(biblio || []).map((m) => <option key={m.id} value={m.id}>{m.nom}{m.artiste ? `, ${m.artiste}` : ''}</option>)}</select>
              <label className="voix-import">Importer un son<input type="file" accept="audio/*,video/mp4" onChange={importer} /></label>
              {p.prises.length > 0 && (
                <>
                  <h2>Toutes tes prises</h2>
                  <p>Même coupée ou remplacée, une prise reste ici.</p>
                  <ul className="voix-prises">{p.prises.map((x) => (
                    <li key={x.id}><b>{x.nom}</b><span>{heure(x.n / FE)}{x.stereo ? ', stéréo' : ''}{p.pistes.some((y) => y.morceaux.some((m) => m.prise === x.id)) ? '' : ', pas utilisée'}</span>
                      <button onClick={() => { const m = [{ prise: x.id, de: 0, a: x.n }]; if (principale) monter([...p.morceaux, ...m], total, [total, total + x.n / FE]); else monter(M.poserSur(p.morceaux, ech(curseur), m), curseur, [curseur, curseur + x.n / FE]); }}>{principale ? 'Remettre à la fin' : 'Poser au curseur'}</button></li>
                  ))}</ul>
                </>
              )}
              <h2>Texte à lire</h2>
              <textarea rows={6} aria-label="Texte à lire" placeholder="Colle ton texte ici, il s’affiche en grand pendant que tu parles." value={p.texte} onChange={(e) => change({ texte: e.target.value })} />
              {p.texte && <button onClick={() => setGrandTexte(!grandTexte)} aria-pressed={grandTexte}>{grandTexte ? 'Cacher le texte en grand' : 'Voir le texte en grand'}</button>}
            </section>

            <section aria-label="Son de la voix">
              <div className="voix-ab" role="group" aria-label="Comparer">
                <button aria-pressed={effets} onClick={() => setEffets(true)}>Avec effets</button>
                <button aria-pressed={!effets} onClick={() => setEffets(false)}>Voix d’origine</button>
              </div>
              {p.pistes.length > 1 && <p className="voix-cible">Effets de la piste <b>{piste.nom}</b></p>}
              <div className="voix-retour"><h2>Style</h2><button onClick={annuler} disabled={!histo.passe.length} title="Annule aussi les réglages des effets">Annuler</button><button onClick={refaire} disabled={!histo.futur.length}>Rétablir</button></div>
              <div className="voix-choix" role="group">{Object.keys(STYLES).map((n) => <button key={n} aria-pressed={p.style === n} onClick={() => { memoriser(); setEffets(true); change({ style: n, reglages: { ...NATUREL, bruit: R.bruit, ronflement: R.ronflement, eteint: [], ...STYLES[n] } }); }}>{n}</button>)}</div>
              <RackVoix r={R} regler={reglerTous} mesure={mesure} spectre={() => ecouteur.current?.spectre() || null} suite={[['fond', 'Musique', !!p.fond.id], ['limiteur', 'Limiteur', p.limiteur.actif], ['sortie', 'Sortie', true]]} ouvert={onglet} setOuvert={setOnglet} />
              {onglet === 'limiteur' && <Limiteur l={p.limiteur} regler={(x) => { memoriser(`limiteur${'actif' in x ? maintenant() : Object.keys(x)}`); setEffets(true); change({ limiteur: { ...p.limiteur, ...x } }); }} mesure={() => { const i = renduInfo.current; return { sortie: i?.sortie, resume: i?.melange, tete: ecouteur.current?.position() ?? null }; }} />}
              {onglet === 'sortie' && <div className="module"><header><div><h3>Sortie</h3><p>Le volume final de ta voix off, avant le limiteur.</p></div></header>
                <div className="voix-choix" role="group">{[[-14, 'Fort, réseaux sociaux'], [-16, 'Normal, radio en ligne'], [-19, 'Doux']].map(([v, n]) => <button key={v} aria-pressed={p.cible === v} onClick={() => { memoriser(); change({ cible: v }); }}>{n}</button>)}</div>
              </div>}
              {onglet === 'fond' && <div className="module"><header><div><h3>Musique de fond</h3><p>Elle descend quand tu parles et remonte toute seule.</p></div></header>
                <label className="voix-curseur"><span><b>Musique de fond</b></span>
                  <select value={p.fond.id} onChange={(e) => { const m = biblio?.find((x) => x.id === e.target.value); memoriser(); setP((q) => ({ ...q, fond: { ...q.fond, id: m?.id || '', nom: m?.nom || '', depart: 0 } })); }}>
                    <option value="">Aucune</option>{(biblio || []).map((m) => <option key={m.id} value={m.id}>{m.nom}{m.artiste ? `, ${m.artiste}` : ''}</option>)}
                  </select></label>
                {p.fond.id && <>
                  <Prereglages module="fond" v={p.fond} choisir={(v) => { memoriser(); change({ fond: { ...p.fond, ...v } }); }} />
                  <Curseur nom="Volume de la musique" v={p.fond.volume} change={reglerFond('volume')} />
                  <Curseur nom="Baisse sous la voix" v={p.fond.creux} change={reglerFond('creux')} />
                  <Curseur nom="Musique seule avant la voix" v={p.fond.intro} max={15} pas={0.5} unite=" s" change={reglerFond('intro')} />
                  <Curseur nom="Musique seule après la voix" v={p.fond.fin} max={15} pas={0.5} unite=" s" change={reglerFond('fin')} />
                  <Curseur nom="Partir plus loin dans la musique" v={p.fond.depart} max={120} unite=" s" change={reglerFond('depart')} />
                </>}
              </div>}
              {!vide && <div className="voix-sortie">
                <button onClick={() => telecharger('mp3')}>Télécharger en MP3</button>
                <button onClick={() => telecharger('wav')}>Télécharger en WAV</button>
              </div>}
            </section>
          </div>
        )}
        {p.texte && (enCours || grandTexte) && <section className="voix-texte" aria-label="Texte à lire">{p.texte}</section>}
      </main>
      {envoi && (
        <div className="antenne-voile" role="dialog" aria-modal="true" aria-label="Ajouter à la radio">
          <form className="voix-envoi" onSubmit={ajouter}>
            <h2>Ajouter à la radio</h2>
            {!envoi.fini && <>
              <label>Nom<input required maxLength={120} value={envoi.nom} onChange={(e) => setEnvoi({ ...envoi, nom: e.target.value })} /></label>
              <label>Type<select value={envoi.sorte} onChange={(e) => setEnvoi({ ...envoi, sorte: e.target.value })}><option value="voiceover">Voix</option><option value="jingle">Jingle</option><option value="advertisement">Publicité</option></select></label>
            </>}
            {envoi.etat && <p role="status">{envoi.etat}</p>}
            {!envoi.fini && <button disabled={/…$/.test(envoi.etat)}>Ajouter à la bibliothèque</button>}
            <button type="button" onClick={() => setEnvoi(null)} disabled={/…$/.test(envoi.etat)}>Fermer</button>
          </form>
        </div>
      )}
    </div>
  );
}
