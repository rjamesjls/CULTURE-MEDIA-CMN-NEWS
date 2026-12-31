'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/afoluku-radio/audio';
import { analyzeWaveform } from '@/lib/afoluku-radio/track-media';
import { uploadRadioFile } from '@/lib/afoluku-radio/upload';
import { FE, NATUREL, STYLES, reglagesValides } from '@/lib/antenne/voix/traitement';
import * as M from '@/lib/antenne/voix/montage';
import * as P from '@/lib/antenne/voix/projets';
import * as L from '@/lib/antenne/voix/enligne';
import { Atelier, Ecouteur, Micro, convertir, decoder, enMono } from '@/lib/antenne/voix/studio';
import OndeVoix, { resumer } from './onde-voix';
import MicroIcone from './micro-icone';

const maintenant = () => Date.now();
const FOND = { id: '', nom: '', volume: 25, creux: 60, intro: 2, fin: 3, depart: 0 };
const neuf = (nom) => ({ id: crypto.randomUUID(), nom, maj: maintenant(), morceaux: [], prises: [], reglages: NATUREL, style: 'Naturelle', fond: FOND, texte: '' });
const heure = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const jour = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const fichierNom = (n) => n.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'voix-off';

function Curseur({ nom, aide, v, min = 0, max = 100, unite = ' %', pas = 1, change }) {
  return (
    <label className="voix-curseur">
      <span><b>{nom}</b><output>{unite === ' dB' && v > 0 ? '+' : ''}{v}{unite}</output></span>
      <input type="range" min={min} max={max} step={pas} value={v} onChange={(e) => change(+e.target.value)} />
      {aide && <small>{aide}</small>}
    </label>
  );
}
function Case({ nom, aide, v, change }) {
  return <label className="voix-case"><input type="checkbox" checked={v} onChange={(e) => change(e.target.checked)} /><span><b>{nom}</b><small>{aide}</small></span></label>;
}

export default function Voix() {
  const [projets, setProjets] = useState(null);
  const [p, setP] = useState(null); // projet ouvert
  const [rendu, setRendu] = useState(null); // { resume, voixDuree, total, intro, niveau }
  const [curseur, setCurseur] = useState(0);
  const [selection, setSelection] = useState(null);
  const [loupe, setLoupe] = useState({ debut: 0, zoom: 1 });
  const [joue, setJoue] = useState(false);
  const [prise, setPrise] = useState(null); // null, { etape: 'ouverture'|'avant'|'compte'|'rec'|'fin', n }
  const [sec, setSec] = useState(0);
  const [mode, setMode] = useState('fin');
  const [avant, setAvant] = useState(true);
  const [micros, setMicros] = useState([]);
  const [appareil, setAppareil] = useState('');
  const [effets, setEffets] = useState(true);
  const [onglet, setOnglet] = useState('nettoyer');
  const [calcul, setCalcul] = useState(null);
  const [avis, setAvis] = useState('');
  const [biblio, setBiblio] = useState(null);
  const [envoi, setEnvoi] = useState(null); // { nom, sorte, etat }
  const [histo, setHisto] = useState({ passe: [], futur: [] });
  const [grandTexte, setGrandTexte] = useState(false);
  const [enLigne, setEnLigne] = useState(''); // état affiché en haut
  const [attend, setAttend] = useState('');
  const atelier = useRef(null), ecouteur = useRef(null), micro = useRef(null), niveauEl = useRef(null), cible = useRef(null), essai = useRef(0), fondVu = useRef(''), renduInfo = useRef(null), clavier = useRef(null), minuteur = useRef(null), projet = useRef(null), envoiEnCours = useRef(null);

  useEffect(() => {
    const a = (atelier.current = new Atelier((x) => setCalcul(x)));
    const e = (ecouteur.current = new Ecouteur((t) => { setJoue(false); if (t < (renduInfo.current?.total || 0) - 0.05) setCurseur(Math.max(0, t - (renduInfo.current?.intro || 0))); }));
    const m = (micro.current = new Micro({
      surNiveau: (n) => { const el = niveauEl.current; if (!el) return; const v = n > 0.0005 ? Math.max(0, Math.min(100, 100 + (20 * Math.log10(n) * 100) / 54)) : 0; el.style.setProperty('--n', `${v}%`); el.dataset.etat = n > 0.97 ? 'fort' : n < 0.03 ? 'faible' : 'bon'; },
      surFin: (msg) => { setAvis(msg); cible.current?.finir(); },
    }));
    L.lister().then(setProjets).catch((x) => { setProjets([]); setAvis(x.message); });
    return () => { essai.current += 1; clearInterval(minuteur.current); a.fermer(); e.fermer(); m.fermer(); };
  }, []);

  const enCours = !!prise;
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
    if (!q || !q.morceaux.length || !L.change(q)) return;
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

  // Recalcule le son dès que le montage ou un réglage change.
  const cleRendu = p && JSON.stringify([p.id, p.morceaux, p.reglages, effets, p.fond, biblio === null]);
  useEffect(() => {
    if (!p) return;
    if (!p.morceaux.length) { ecouteur.current.charger(null); renduInfo.current = null; const t = setTimeout(() => setRendu(null)); return () => clearTimeout(t); }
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
        const r = await atelier.current.dire('rendre', { morceaux: p.morceaux, reglages: p.reglages, effets, musique: p.fond.id ? p.fond : null });
        if (!r) return;
        const info = { resume: resumer(r.voix), voixDuree: r.voix.length / FE, total: r.canaux[0].length / FE, intro: r.intro, niveau: r.niveau };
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
  const vueDuree = Math.max(0.5, (total || 10) / loupe.zoom);
  const vue = { debut: Math.max(0, Math.min(loupe.debut, (total || 10) - vueDuree)), duree: vueDuree };
  const lireTete = () => { const t = ecouteur.current?.position(); return t === null || t === undefined ? null : t - (renduInfo.current?.intro || 0); };

  // Chaque modification du montage peut être annulée.
  const monter = (morceaux, ou, choix = null) => {
    setHisto((h) => ({ passe: [...h.passe.slice(-99), p.morceaux], futur: [] }));
    change({ morceaux });
    setSelection(choix);
    if (ou !== undefined) setCurseur(Math.max(0, Math.min(ou, M.duree(morceaux) / FE)));
  };
  const annuler = () => { const m = histo.passe.at(-1); if (!m) return; setHisto({ passe: histo.passe.slice(0, -1), futur: [p.morceaux, ...histo.futur] }); change({ morceaux: m }); setSelection(null); setCurseur((c) => Math.min(c, M.duree(m) / FE)); };
  const refaire = () => { const m = histo.futur[0]; if (!m) return; setHisto({ passe: [...histo.passe, p.morceaux], futur: histo.futur.slice(1) }); change({ morceaux: m }); setSelection(null); };

  const choisir = async (q) => {
    if (q.lieu !== 'en-ligne' && q.lieu !== 'plus-recent') return ouvrir(q);
    setAvis(''); setAttend(q.id);
    try { await ouvrir(await L.rapporter(q.id)); } catch (e) { setAvis(e.message); } finally { setAttend(''); }
  };
  const ouvrir = async (q) => {
    setEnLigne(q.sync && !L.change(q) ? 'Gardé en ligne' : '');
    setAvis(''); setRendu(null); setSelection(null); setCurseur(0); setLoupe({ debut: 0, zoom: 1 }); setHisto({ passe: [], futur: [] }); setEnvoi(null); setMode('fin'); fondVu.current = '';
    try {
      await atelier.current.dire('vider');
      for (const x of q.prises) { const pcm = await P.lireSon(x.id); if (!pcm) throw new Error(`Le son de « ${x.nom} » n’est plus sur cet appareil.`); await atelier.current.dire('prise', { id: x.id, pcm }, [pcm.buffer]); }
    } catch (e) { setAvis(e.message); }
    setP({ ...neuf(q.nom), ...q, reglages: reglagesValides(q.reglages), fond: { ...FOND, ...q.fond } });
    api('/api/antenne/regie').then((d) => setBiblio(d.bibliotheque)).catch(() => setBiblio([]));
  };
  const fermer = async () => {
    stop();
    await P.garder({ ...p, maj: maintenant() }).catch(() => {});
    setAttend('fermer');
    await synchroniser();
    setAttend('');
    setP(null); setRendu(null); setProjets(await L.lister());
  };
  const effacer = async (q) => { if (!window.confirm(`Supprimer « ${q.nom} » et toutes ses prises ?`)) return; setAvis(''); try { if (q.lieu !== 'ici' || q.sync) await L.effacer(q.id); if (q.lieu !== 'en-ligne') await P.effacer(q); } catch (e) { setAvis(e.message); } setProjets(await L.lister()); };

  const stop = () => { ecouteur.current.stop(); setJoue(false); };
  const ecouter = () => {
    if (joue) { const t = lireTete(); stop(); if (t !== null) setCurseur(Math.max(0, Math.min(t, total))); return; }
    if (!renduInfo.current) return;
    const i = renduInfo.current.intro;
    if (selection) ecouteur.current.jouer(selection[0] + i, selection[1] + i);
    else ecouteur.current.jouer(curseur < 0.02 || curseur >= total - 0.05 ? 0 : curseur + i);
    setJoue(true);
  };

  /* ----- Enregistrer et reprendre ----- */
  const poser = async (pcm, nom) => {
    const id = crypto.randomUUID(), n = pcm.length;
    await P.garderSon(id, pcm);
    await atelier.current.dire('prise', { id, pcm }, [pcm.buffer]);
    const m = [{ prise: id, de: 0, a: n }], c = cible.current || {}, l = p.morceaux;
    const [morceaux, a] = c.mode === 'selection' ? [M.remplacer(l, ech(c.de), ech(c.a), m), c.de] : c.mode === 'curseur' ? [M.remplacer(l, ech(c.de), M.duree(l), m), c.de] : c.mode === 'inserer' ? [M.remplacer(l, ech(c.de), ech(c.de), m), c.de] : [[...l, ...m], total];
    setHisto((h) => ({ passe: [...h.passe.slice(-99), l], futur: [] }));
    setP((q) => ({ ...q, morceaux, prises: [...q.prises, { id, nom: nom || `Prise ${q.prises.length + 1}`, n }] }));
    setCurseur(a); setSelection([a, a + n / FE]);
  };
  const enregistrer = async () => {
    const tour = (essai.current += 1), vif = () => essai.current === tour;
    stop(); setAvis('');
    ecouteur.current.pret();
    const m = selection ? 'selection' : mode === 'selection' ? 'fin' : mode;
    const de = m === 'selection' ? selection[0] : m === 'fin' ? total : curseur;
    cible.current = { mode: m, de, a: selection?.[1], finir: () => finir(tour) };
    setPrise({ etape: 'ouverture' });
    try {
      await micro.current.ouvrir(appareil);
      if (!vif()) return micro.current.fermer();
      navigator.mediaDevices.enumerateDevices().then((d) => setMicros(d.filter((x) => x.kind === 'audioinput'))).catch(() => {});
      if (avant && de > 0.3 && renduInfo.current) {
        // On réécoute juste avant, pour reprendre sur le même ton.
        setPrise({ etape: 'avant' });
        const i = renduInfo.current.intro, t = Math.max(0, de - 3);
        ecouteur.current.jouer(t + i, de + i);
        await new Promise((r) => setTimeout(r, (de - t) * 1000 + 250));
        if (!vif()) return;
        ecouteur.current.stop();
      } else for (let n = 3; n; n--) { setPrise({ etape: 'compte', n }); await new Promise((r) => setTimeout(r, 750)); if (!vif()) return; }
      micro.current.commencer();
      const debut = maintenant(); setSec(0);
      minuteur.current = setInterval(() => setSec((maintenant() - debut) / 1000), 200);
      setPrise({ etape: 'rec' });
    } catch (e) { if (vif()) { setPrise(null); setAvis(e.message); } }
  };
  const finir = async (tour = essai.current) => {
    if (essai.current !== tour) return;
    essai.current += 1;
    clearInterval(minuteur.current);
    setPrise({ etape: 'fin' });
    try {
      const pcm = await micro.current.finir();
      if (!pcm || pcm.length < FE * 0.15) setAvis('La prise est trop courte, rien n’a été ajouté.');
      else await poser(pcm);
    } catch (e) { setAvis(e.message); }
    setPrise(null);
  };
  const abandonner = () => { essai.current += 1; clearInterval(minuteur.current); micro.current.fermer(); ecouteur.current.stop(); setPrise(null); };
  const importer = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setAvis('');
    try { cible.current = { mode: 'fin' }; const c = await decoder(await f.arrayBuffer()); await poser(enMono(await convertir(c, FE)), f.name.replace(/\.[^.]+$/, '').slice(0, 60)); } catch (x) { setAvis(x.message); }
  };

  /* ----- Montage ----- */
  const [sa, sb] = selection || [0, 0];
  const outils = p && [
    ['Supprimer', 'Enlève la partie sélectionnée', () => monter(M.supprimer(p.morceaux, ech(sa), ech(sb)), sa), !!selection],
    ['Garder seulement ça', 'Enlève tout le reste', () => monter(M.extraire(p.morceaux, ech(sa), ech(sb)), 0), !!selection],
    ['Mettre en silence', 'Coupe le son sans raccourcir', () => monter(M.taire(p.morceaux, ech(sa), ech(sb)), sa, selection), !!selection],
    ['Plus fort', '+3 dB sur la sélection', () => monter(M.volume(p.morceaux, ech(sa), ech(sb), 1.4125), sa, selection), !!selection],
    ['Moins fort', '−3 dB sur la sélection', () => monter(M.volume(p.morceaux, ech(sa), ech(sb), 1 / 1.4125), sa, selection), !!selection],
    ['Fondu au début', 'Le son monte doucement', () => monter(M.fondu(p.morceaux, ech(sa), ech(sb), 'entree'), sa, selection), !!selection],
    ['Fondu à la fin', 'Le son descend doucement', () => monter(M.fondu(p.morceaux, ech(sa), ech(sb), 'sortie'), sa, selection), !!selection],
    ['Couper avant le curseur', 'Enlève le début', () => monter(M.supprimer(p.morceaux, 0, ech(curseur)), 0), !selection && curseur > 0.01],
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

  const regler = (k) => (v) => setP((q) => ({ ...q, style: '', reglages: { ...q.reglages, [k]: v } }));
  const reglerFond = (k) => (v) => setP((q) => ({ ...q, fond: { ...q.fond, [k]: v } }));
  useEffect(() => {
    clavier.current = (e) => {
      if (!p || prise || envoi || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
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
            <button onClick={() => choisir(q)} disabled={!!attend}><b>{q.nom}</b><span>{attend === q.id ? 'Téléchargement… ' : ''}{heure(M.duree(q.morceaux) / FE)}, {q.prises.length} prise{q.prises.length > 1 ? 's' : ''}, modifié le {jour(q.maj)}, {{ ici: 'sur cet appareil', partout: 'sur cet appareil et en ligne', 'en-ligne': 'en ligne', 'plus-recent': 'version plus récente en ligne' }[q.lieu]}</span></button>
            <button onClick={() => effacer(q)} aria-label={`Supprimer ${q.nom}`}>Supprimer</button>
          </div>
        ))}
      </main>
    </div>
  );

  const R = p.reglages, vide = !p.morceaux.length, rec = prise?.etape === 'rec';
  const choixMode = [['fin', 'À la suite'], ['curseur', 'Refaire à partir du curseur'], ['inserer', 'Insérer au curseur']];
  return (
    <div className="antenne voix">
      <header className="voix-tete">
        <button onClick={fermer} disabled={enCours || !!attend}>{attend ? 'Envoi…' : 'Mes voix off'}</button>
        <input aria-label="Nom de la voix off" value={p.nom} maxLength={80} onChange={(e) => change({ nom: e.target.value })} />
        {enLigne && <span className="voix-enligne" role="status">{enLigne}</span>}
        <button className="voix-fort" disabled={vide || enCours} onClick={() => { stop(); setEnvoi({ nom: p.nom.trim() || 'Voix off', sorte: 'voiceover', etat: '' }); }}>Ajouter à la radio</button>
      </header>
      <main className="voix-corps">
        {avis && <p role="status" className="voix-avis">{avis}<button onClick={() => setAvis('')}>Fermer</button></p>}
        <section className="voix-piste" aria-label="Montage">
          <OndeVoix resume={rendu?.resume} total={total} joints={M.joints(p.morceaux).map((x) => x / FE)} curseur={curseur} selection={selection} vue={vue} lireTete={lireTete} surCurseur={(t) => { setCurseur(t); if (joue) { ecouteur.current.jouer(t + (renduInfo.current?.intro || 0)); } }} surSelection={setSelection} />
          {vide && !enCours && <p className="voix-vide">Appuie sur « Enregistrer » et parle. Ta voix s’affichera ici.</p>}
          {enCours && (
            <div className="voix-prise" data-rec={rec ? 'oui' : 'non'} role="status">
              {prise.etape === 'compte' ? <b>{prise.n}</b> : <b>{{ ouverture: 'Le micro s’ouvre…', avant: 'Écoute, puis reprends…', rec: heure(sec), fin: 'Je garde ta prise…' }[prise.etape]}</b>}
              {rec && <span>Ça enregistre</span>}
              <div className="voix-niveau" ref={niveauEl} data-etat="faible"><i /></div>
            </div>
          )}
          {loupe.zoom > 1 && total > 0 && <input className="voix-defile" type="range" min="0" max={Math.max(0.01, total - vue.duree)} step="0.01" value={vue.debut} onChange={(e) => setLoupe({ ...loupe, debut: +e.target.value })} aria-label="Avancer dans l’onde" />}
          <div className="voix-commandes">
            {rec || prise?.etape === 'fin' ? <button className="voix-rec" data-rec="oui" onClick={() => finir()} disabled={!rec}>Arrêter</button>
              : enCours ? <button className="voix-rec" onClick={abandonner}>Annuler la prise</button>
                : <button className="voix-rec" onClick={enregistrer}><MicroIcone ouvert taille={26} />{selection && !vide ? 'Refaire la sélection' : 'Enregistrer'}</button>}
            {rec && <button onClick={abandonner}>Jeter cette prise</button>}
            {!enCours && <>
              <button className="voix-lire" onClick={ecouter} disabled={!rendu}>{joue ? 'Pause' : selection ? 'Écouter la sélection' : 'Écouter'}</button>
              <button onClick={annuler} disabled={!histo.passe.length}>Annuler</button>
              <button onClick={refaire} disabled={!histo.futur.length}>Rétablir</button>
              <span className="voix-temps">{selection ? `${(sb - sa).toFixed(1).replace('.', ',')} s choisies` : `${heure(curseur)} / ${heure(total)}`}</span>
              <span className="voix-loupe">
                <button aria-label="Dézoomer" onClick={() => setLoupe({ ...loupe, zoom: Math.max(1, loupe.zoom / 2) })} disabled={loupe.zoom <= 1}>−</button>
                <button aria-label="Zoomer" onClick={() => { const c = selection ? (sa + sb) / 2 : curseur, z = Math.min(64, loupe.zoom * 2); setLoupe({ zoom: z, debut: c - total / z / 2 }); }} disabled={vide || total / loupe.zoom < 1}>+</button>
              </span>
            </>}
            {calcul !== null && !enCours && <span className="voix-calcul" role="status">{calcul > 0 && calcul < 0.9 ? `Nettoyage ${Math.round(calcul * 100)} %` : 'Calcul…'}</span>}
          </div>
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
                  <Case nom="M’entendre 3 secondes avant de reprendre" aide="Pour repartir sur le même ton. Mieux avec un casque." v={avant} change={setAvant} />
                  <h2>Couper et ajuster</h2>
                  <p>{selection ? 'Choisis ce que tu fais de la sélection.' : 'Glisse le doigt ou la souris sur l’onde pour choisir une partie.'}</p>
                  <div className="voix-outils">{outils.filter((o) => o[3]).map(([n, aide, agir]) => <button key={n} onClick={agir} title={aide}>{n}</button>)}</div>
                  <button className="voix-large" onClick={sansSilences}>Raccourcir tous les silences</button>
                </>
              )}
              <h2>Micro</h2>
              <select aria-label="Micro" value={appareil} onChange={(e) => setAppareil(e.target.value)}>
                <option value="">Micro par défaut</option>
                {micros.filter((m) => m.deviceId && m.deviceId !== 'default').map((m) => <option key={m.deviceId} value={m.deviceId}>{m.label || 'Micro'}</option>)}
              </select>
              <label className="voix-import">Importer un son<input type="file" accept="audio/*,video/mp4" onChange={importer} /></label>
              {p.prises.length > 0 && (
                <>
                  <h2>Toutes tes prises</h2>
                  <p>Même coupée ou remplacée, une prise reste ici.</p>
                  <ul className="voix-prises">{p.prises.map((x) => (
                    <li key={x.id}><b>{x.nom}</b><span>{heure(x.n / FE)}{p.morceaux.some((m) => m.prise === x.id) ? '' : ', pas utilisée'}</span>
                      <button onClick={() => monter([...p.morceaux, { prise: x.id, de: 0, a: x.n }], total, [total, total + x.n / FE])}>Remettre à la fin</button></li>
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
              <h2>Style</h2>
              <div className="voix-choix" role="group">{Object.keys(STYLES).map((n) => <button key={n} aria-pressed={p.style === n} onClick={() => { setEffets(true); change({ style: n, reglages: { ...NATUREL, bruit: R.bruit, ronflement: R.ronflement, cible: R.cible, ...STYLES[n] } }); }}>{n}</button>)}</div>
              <div className="voix-onglets" role="tablist">{[['nettoyer', 'Nettoyer'], ['voix', 'Voix'], ['espace', 'Réverb et écho'], ['fond', 'Musique']].map(([c, n]) => <button key={c} role="tab" aria-selected={onglet === c} onClick={() => setOnglet(c)}>{n}</button>)}</div>
              {onglet === 'nettoyer' && <>
                <Curseur nom="Bruit de fond" aide="Enlève ventilateur, rue, souffle du micro." v={R.bruit} change={regler('bruit')} />
                <Curseur nom="Respirations et petits bruits" aide="Baisse ce qui traîne entre les phrases." v={R.souffles} change={regler('souffles')} />
                <Curseur nom="Dé-esseur" aide="Adoucit les « s » et les « ch » qui sifflent." v={R.deesseur} change={regler('deesseur')} />
                <Case nom="Enlever le grondement" aide="Vent, chocs sur la table, moteur." v={R.grondement} change={regler('grondement')} />
                <Case nom="Enlever le ronflement électrique" aide="Le « mmm » d’un câble ou d’une prise." v={R.ronflement} change={regler('ronflement')} />
              </>}
              {onglet === 'voix' && <>
                <Curseur nom="Compression" aide="Rapproche les mots faibles et les mots forts." v={R.compression} change={regler('compression')} />
                <Curseur nom="Graves" aide="Une voix plus ronde, plus profonde." v={R.graves} min={-12} max={12} unite=" dB" change={regler('graves')} />
                <Curseur nom="Présence" aide="Des mots plus nets, plus proches." v={R.presence} min={-12} max={12} unite=" dB" change={regler('presence')} />
                <Curseur nom="Brillance" aide="De l’air dans la voix." v={R.brillance} min={-12} max={12} unite=" dB" change={regler('brillance')} />
                <Curseur nom="Chaleur" aide="Un grain comme un vieux micro de studio." v={R.chaleur} change={regler('chaleur')} />
                <Case nom="Effet téléphone" aide="La voix passe dans un combiné." v={R.telephone} change={regler('telephone')} />
                <label className="voix-curseur"><span><b>Volume final</b></span><select value={R.cible} onChange={(e) => regler('cible')(+e.target.value)}><option value={-14}>Fort, comme les réseaux sociaux</option><option value={-16}>Normal, pour la radio en ligne</option><option value={-19}>Doux</option></select></label>
              </>}
              {onglet === 'espace' && <>
                <Curseur nom="Réverb" aide="La pièce autour de la voix." v={R.reverb} change={regler('reverb')} />
                <Curseur nom="Taille de la pièce" aide="De la petite chambre à la cathédrale." v={R.reverbTaille} change={regler('reverbTaille')} />
                <Curseur nom="Écho (delay)" aide="La voix se répète, à gauche puis à droite." v={R.echo} change={regler('echo')} />
                <Curseur nom="Temps entre les répétitions" v={R.echoTemps} min={60} max={1000} pas={10} unite=" ms" change={regler('echoTemps')} />
                <Curseur nom="Nombre de répétitions" v={R.echoRetour} max={85} change={regler('echoRetour')} />
              </>}
              {onglet === 'fond' && <>
                <label className="voix-curseur"><span><b>Musique de fond</b></span>
                  <select value={p.fond.id} onChange={(e) => { const m = biblio?.find((x) => x.id === e.target.value); setP((q) => ({ ...q, fond: { ...q.fond, id: m?.id || '', nom: m?.nom || '', depart: 0 } })); }}>
                    <option value="">Aucune</option>{(biblio || []).map((m) => <option key={m.id} value={m.id}>{m.nom}{m.artiste ? `, ${m.artiste}` : ''}</option>)}
                  </select></label>
                {p.fond.id && <>
                  <Curseur nom="Volume de la musique" v={p.fond.volume} change={reglerFond('volume')} />
                  <Curseur nom="Baisse sous la voix" aide="La musique descend quand tu parles et remonte toute seule." v={p.fond.creux} change={reglerFond('creux')} />
                  <Curseur nom="Musique seule avant la voix" v={p.fond.intro} max={15} pas={0.5} unite=" s" change={reglerFond('intro')} />
                  <Curseur nom="Musique seule après la voix" v={p.fond.fin} max={15} pas={0.5} unite=" s" change={reglerFond('fin')} />
                  <Curseur nom="Partir plus loin dans la musique" v={p.fond.depart} max={120} unite=" s" change={reglerFond('depart')} />
                </>}
              </>}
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
