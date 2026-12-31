'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/afoluku-radio/audio';
import { EMOJIS, TEXTE_MAX, VOCAL_MAX, colle, parts } from '@/lib/antenne/public';
import { Micro } from '@/lib/antenne/voix/studio';
import MicroIcone from './micro-icone';
import Monter from './monter';

const memoire = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch { /* navigation privée */ } return ''; };

// Voix remise au bon niveau, puis MP3 : lisible sur tous les téléphones, une minute pèse moins de 500 Ko.
async function preparer(pcm) {
  const [{ finir, filtre, passer, FE }, { createMp3Encoder }] = await Promise.all([import('@/lib/antenne/voix/traitement'), import('wasm-media-encoders')]);
  passer(pcm, filtre('haut', 80));
  finir([pcm], -19);
  const e = await createMp3Encoder(), bouts = [];
  e.configure({ sampleRate: FE, channels: 1, bitrate: 64 });
  for (let i = 0; i < pcm.length; i += FE * 5) { bouts.push(e.encode([pcm.subarray(i, i + FE * 5)]).slice()); await new Promise((r) => setTimeout(r)); }
  bouts.push(e.finalize().slice());
  return new Blob(bouts, { type: 'audio/mpeg' });
}

export function Vote({ sondage, votes, visiteur }) {
  const cle = `afoluku-vote-${sondage.id}`;
  const [moi, setMoi] = useState(() => { const v = memoire(cle); return v === '' ? null : +v; });
  const [recus, setRecus] = useState(null), [erreur, setErreur] = useState('');
  const { total, liste } = parts(sondage.choix, votes?.length ? votes : recus || []);
  const voir = moi !== null || !sondage.ouvert;
  const voter = async (i) => {
    const avant = moi;
    setErreur(''); setMoi(i);
    try { setRecus((await api('/api/antenne/messages', 'POST', { action: 'voter', visiteur, sondage: sondage.id, choix: i })).votes); memoire(cle, i); } catch (e) { setMoi(avant); setErreur(e.message); }
  };
  return (
    <section className="public-vote" aria-label="Sondage">
      <h2>{colle(sondage.question)}</h2>
      <div>
        {liste.map((c, i) => (
          <button key={i} onClick={() => voter(i)} disabled={!sondage.ouvert} aria-pressed={moi === i} data-voir={voir ? 'oui' : 'non'}>
            <i aria-hidden="true" style={{ width: voir ? `${c.part}%` : 0 }} /><b>{moi === i ? '✓ ' : ''}{c.nom}</b>{voir && <span>{c.part} %</span>}
          </button>
        ))}
      </div>
      <p role="status">{erreur || (!sondage.ouvert ? `Vote fermé, ${total} vote${total > 1 ? 's' : ''}.` : voir ? `${total} vote${total > 1 ? 's' : ''}. Tu peux changer d’avis.` : 'Appuie sur ton choix.')}</p>
    </section>
  );
}

/** Réactions, sondage et messages, pendant le direct seulement. `taire(oui)` coupe la radio pendant qu'on parle. */
export default function Participer({ ouvert, monter, occuper, sondage, votes, visiteur, reagir, taire }) {
  const [sorte, setSorte] = useState('vocal'), [nom, setNom] = useState(() => memoire('afoluku-nom')), [pour, setPour] = useState(''), [texte, setTexte] = useState('');
  const [etape, setEtape] = useState(''), [sec, setSec] = useState(0), [vocal, setVocal] = useState(null); // '', ouverture, rec, calcul, envoi, merci
  const [erreur, setErreur] = useState('');
  const micro = useRef(null), barre = useRef(null), tic = useRef(0), essai = useRef(0), fin = useRef(null), coupe = useRef(taire);
  useEffect(() => { fin.current = arreter; coupe.current = taire; });
  useEffect(() => () => { essai.current += 1; clearInterval(tic.current); micro.current?.fermer(); coupe.current(false); }, []);
  const url = vocal?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const parler = async () => {
    const n = (essai.current += 1);
    setErreur(''); setVocal(null); setEtape('ouverture'); setSec(0);
    taire(true);
    const m = (micro.current = new Micro({ surNiveau: (v) => { if (barre.current) barre.current.style.width = `${Math.min(100, Math.sqrt(v) * 100)}%`; }, surFin: () => fin.current(), max: VOCAL_MAX, propre: true }));
    try {
      await m.ouvrir();
      if (essai.current !== n) return m.fermer();
      m.commencer();
      const debut = performance.now();
      tic.current = setInterval(() => setSec(Math.floor((performance.now() - debut) / 1000)), 200);
      setEtape('rec');
    } catch (e) { if (essai.current !== n) return; m.fermer(); taire(false); setEtape(''); setErreur(e.message); }
  };
  async function arreter() {
    if (etape !== 'rec') return;
    const n = (essai.current += 1);
    clearInterval(tic.current); setEtape('calcul');
    try {
      const r = await micro.current.finir();
      taire(false);
      if (!r || r[0].length < 48000) throw new Error('C’est trop court. Appuie, puis parle au moins une seconde.');
      const pcm = r[0].slice(0, VOCAL_MAX * 48000), duree = pcm.length / 48000, blob = await preparer(pcm);
      if (essai.current !== n) return;
      setVocal({ blob, url: URL.createObjectURL(blob), duree }); setEtape('');
    } catch (e) { taire(false); if (essai.current === n) { setEtape(''); setErreur(e.message); } }
  }
  const envoyer = async (e) => {
    e.preventDefault();
    if (sorte === 'vocal' && !vocal) return;
    setErreur(''); setEtape('envoi');
    memoire('afoluku-nom', nom.trim());
    const f = new FormData();
    for (const [k, v] of Object.entries({ visiteur, sorte, nom, pour, texte })) f.append(k, v);
    if (sorte === 'vocal') f.append('son', vocal.blob, 'vocal.mp3');
    try {
      const r = await fetch('/api/antenne/messages', { method: 'POST', body: f }), d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Ton message n’est pas parti. Réessaie.');
      setVocal(null); setTexte(''); setPour(''); setEtape('merci');
    } catch (x) { setEtape(''); setErreur(x.name === 'TypeError' ? 'Pas de connexion. Ton message est gardé, réessaie.' : x.message); }
  };
  const occupe = ['ouverture', 'rec', 'calcul', 'envoi'].includes(etape);
  return (
    <div className="public">
      <div className="public-reactions" role="group" aria-label="Réagir en direct">
        {EMOJIS.map((x, i) => <button key={x} onClick={() => reagir(x)} aria-label={['J’aime', 'Ça chauffe', 'Bravo', 'Drôle', 'Surpris', 'Fête'][i]}>{x}</button>)}
      </div>
      {sondage && <Vote key={sondage.id} sondage={sondage} votes={votes} visiteur={visiteur} />}
      <Monter ouvert={monter} visiteur={visiteur} occuper={occuper} />
      {ouvert && (
        <section className="public-message" aria-label="Envoyer un message à la radio">
          <h2>Parle à la radio</h2>
          {etape === 'merci' ? (
            <div role="status"><p className="public-merci">C’est envoyé, merci {nom.trim()}{'\u00A0'}!</p><p>L’animateur le reçoit maintenant. Reste à l’écoute, il passera peut-être à l’antenne.</p><button onClick={() => setEtape('')}>Envoyer un autre message</button></div>
          ) : (
            <form onSubmit={envoyer}>
              <div className="public-onglets" role="group" aria-label="Type de message">
                {[['vocal', 'Vocal'], ['texte', 'Message'], ['dedicace', 'Dédicace']].map(([k, n]) => <button key={k} type="button" aria-pressed={sorte === k} disabled={occupe} onClick={() => { setSorte(k); setErreur(''); }}>{n}</button>)}
              </div>
              {sorte === 'vocal' && (
                etape === 'rec' ? (
                  <div className="public-rec"><button type="button" onClick={arreter}>Terminer</button><b>0:{String(sec).padStart(2, '0')}</b><span className="public-jauge"><i ref={barre} /></span><p>Parle, on t’écoute. La radio est coupée pendant ce temps. {VOCAL_MAX - sec < 11 ? `Encore ${Math.max(0, VOCAL_MAX - sec)} s.` : 'Une minute maximum.'}</p></div>
                ) : vocal ? (
                  <div className="public-ecoute"><audio controls src={vocal.url} aria-label="Ton vocal" /><button type="button" onClick={parler} disabled={occupe}>Recommencer</button></div>
                ) : (
                  <button type="button" className="public-parler" onClick={parler} disabled={occupe}><MicroIcone ouvert taille={28} />{etape === 'ouverture' ? 'Le micro s’ouvre…' : etape === 'calcul' ? 'Je prépare ton vocal…' : 'Enregistrer un vocal'}</button>
                )
              )}
              {sorte === 'dedicace' && <label>Pour qui ?<input required maxLength={60} value={pour} onChange={(e) => setPour(e.target.value)} placeholder="Ma mère, à Mana" /></label>}
              {sorte !== 'vocal' && <label>{sorte === 'texte' ? 'Ton message' : 'Un petit mot, si tu veux'}<textarea required={sorte === 'texte'} rows={3} maxLength={TEXTE_MAX} value={texte} onChange={(e) => setTexte(e.target.value)} /></label>}
              {(sorte !== 'vocal' || vocal) && <>
                <label>Ton nom ou ton pseudo<input required maxLength={40} value={nom} autoComplete="nickname" onChange={(e) => setNom(e.target.value)} /></label>
                <button className="public-envoyer" disabled={occupe}>{etape === 'envoi' ? 'Envoi…' : 'Envoyer à la radio'}</button>
              </>}
            </form>
          )}
          {erreur && <p role="alert" className="public-erreur">{erreur}</p>}
          <small>Ton message et ton nom peuvent passer à l’antenne et rester dans la vidéo de l’émission. Sinon, ils sont effacés après 7 jours.</small>
        </section>
      )}
    </div>
  );
}
