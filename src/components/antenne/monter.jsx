'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/afoluku-radio/audio';
import Appel from './appel';
import Camera from './icone-camera';
import MicroIcone from './micro-icone';

const memoire = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch { /* navigation privée */ } return ''; };
const dire = (d) => api('/api/antenne/messages', 'POST', d);
const FINS = {
  refusee: 'L’animateur ne peut pas te prendre cette fois. Tu peux lui envoyer un vocal ou un message.',
  fermee: 'La radio ne prend plus d’appel pour le moment.',
  finie: 'Ta demande a expiré. Tu peux redemander.',
};

/** Demander à monter dans l'émission, attendre la réponse, puis entrer. `occuper(oui)` met la radio de côté pendant l'appel. */
export default function Monter({ ouvert, visiteur, occuper }) {
  const [mode, setMode] = useState('video'), [nom, setNom] = useState(() => memoire('afoluku-nom')), [mot, setMot] = useState('');
  const [demande, setDemande] = useState(null); // { id, nom, mode }
  const [etat, setEtat] = useState(''), [message, setMessage] = useState(''); // '', envoi, attente, acceptee
  const actuelle = useRef(null), libre = useRef(occuper);
  useEffect(() => { libre.current = occuper; });
  useEffect(() => { actuelle.current = etat === 'attente' ? demande?.id : null; }, [etat, demande]);
  // Page fermée pendant l'attente : la demande disparaît de la régie.
  useEffect(() => {
    const partir = () => { if (actuelle.current) navigator.sendBeacon('/api/antenne/messages', new Blob([JSON.stringify({ action: 'annulerDemande', demande: actuelle.current })], { type: 'application/json' })); };
    addEventListener('pagehide', partir);
    return () => { removeEventListener('pagehide', partir); partir(); libre.current(false); };
  }, []);

  const id = etat === 'attente' ? demande?.id : null;
  useEffect(() => {
    if (!id) return undefined;
    let fini = false, relance;
    const voir = async () => {
      let e;
      try { e = (await dire({ action: 'suivreDemande', demande: id })).etat; } catch (x) { if (x.status === 404) e = 'finie'; }
      if (fini) return;
      if (e === 'acceptee') { navigator.vibrate?.([200, 100, 200]); return setEtat('acceptee'); }
      if (FINS[e]) { setMessage(FINS[e]); return setEtat(''); }
      relance = setTimeout(voir, 3000);
    };
    relance = setTimeout(voir, 1500);
    return () => { fini = true; clearTimeout(relance); };
  }, [id]);

  const demander = async (e) => {
    e.preventDefault();
    setMessage(''); setEtat('envoi');
    memoire('afoluku-nom', nom.trim());
    try { const r = await dire({ action: 'demander', visiteur, nom, mot, mode }); setDemande({ id: r.demande, nom: nom.trim(), mode }); setEtat('attente'); } catch (x) { setEtat(''); setMessage(x.message); }
  };
  const annuler = () => { dire({ action: 'annulerDemande', demande: demande.id }).catch(() => {}); setEtat(''); };

  if (etat === 'acceptee') return (
    <div className="monter-appel antenne" role="dialog" aria-modal="true" aria-label="Appel avec la radio">
      <Appel demande={demande} occuper={occuper} quitter={(entre) => { if (!entre) annuler(); occuper(false); setEtat(''); setMessage(entre ? 'Merci d’être passé dans l’émission !'.replace(' !', '\u00A0!') : ''); }} />
    </div>
  );
  if (!ouvert && !message) return null;
  return (
    <section className="public-message public-monter" aria-label="Monter dans l’émission">
      <h2>Monte dans l’émission</h2>
      {etat === 'attente' ? (
        <div role="status">
          <p className="public-merci">Ta demande est partie</p>
          <p>L’animateur la voit, {demande.mode === 'audio' ? 'en audio' : 'en vidéo'}. Garde cette page ouverte et l’écran allumé.</p>
          <button onClick={annuler}>Annuler ma demande</button>
        </div>
      ) : ouvert ? (
        <form onSubmit={demander}>
          <div className="public-onglets" role="group" aria-label="Vidéo ou audio">
            <button type="button" aria-pressed={mode === 'video'} onClick={() => setMode('video')}><Camera /> En vidéo</button>
            <button type="button" aria-pressed={mode === 'audio'} onClick={() => setMode('audio')}><MicroIcone ouvert taille={20} /> En audio</button>
          </div>
          <label>Ton nom ou ton pseudo<input required maxLength={40} value={nom} autoComplete="nickname" onChange={(e) => setNom(e.target.value)} /></label>
          <label>De quoi veux-tu parler ?<input maxLength={120} value={mot} onChange={(e) => setMot(e.target.value)} placeholder="Si tu veux" /></label>
          <button className="public-envoyer" disabled={etat === 'envoi'}>{etat === 'envoi' ? 'Envoi…' : 'Demander à monter'}</button>
        </form>
      ) : null}
      {message && <p role="alert" className="public-note">{message}</p>}
      {ouvert && etat !== 'attente' && <small>Si l’animateur accepte, tu arrives d’abord en coulisses. Ensuite, {mode === 'audio' ? 'ta voix et ton nom peuvent' : 'ton image, ta voix et ton nom peuvent'} passer en direct et rester dans la vidéo de l’émission.</small>}
    </section>
  );
}
