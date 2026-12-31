'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Suivi } from '@/lib/antenne/suivi';
import { Lecteur } from '@/lib/antenne/lecteur';
import { ListenerPresence, listenerId } from '@/lib/afoluku-radio/listener-presence';
import { imagePublique, situer } from '@/lib/antenne/programme';

const BARRES = 30;
const repos = (i) => Math.round(10 + 34 * Math.abs(Math.sin(i * 1.7 + 0.6)));

export default function Ecoute({ lang }) {
  const [vue, setVue] = useState({ pret: false });
  const [joue, setJoue] = useState(false);
  const [bloque, setBloque] = useState(false);
  const [charge, setCharge] = useState(false);
  const [video, setVideo] = useState(false);
  const [volume, setVolume] = useState(80);
  const suivi = useRef(null);
  const lecteur = useRef(null);
  const ecoute = useRef(false);
  const ecran = useRef(null);
  const barres = useRef([]);

  useEffect(() => {
    const s = (suivi.current = new Suivi());
    const l = (lecteur.current = new Lecteur({ programme: () => s.programme, maintenant: s.maintenant, surEtat: (e) => { setBloque(!!e.bloque); setCharge(!!e.charge); } }));
    l.volume = 0.8;
    // Le titre affiché suit l'horloge, même quand l'auditeur n'écoute pas encore.
    const montrer = () => {
      if (!s.programme) { if (s.erreur) setVue({ pret: true, erreur: true }); return; }
      const ici = situer(s.programme, s.maintenant());
      const t = ici?.titres[0];
      setVue((avant) => {
        const suite = (ici?.titres || []).slice(1, 5).map((x) => ({ cle: `${x.uid}:${x.tours || 0}`, nom: x.nom, artiste: x.artiste }));
        const neuve = { pret: true, nom: t?.nom, artiste: t?.artiste, jingle: !!ici?.jingle, pause: !!s.programme.pause, direct: s.programme.direct, image: ici ? imagePublique(s.programme, t) : 'Onde', ecran: s.programme.ecran || null, logo: s.programme.logo, mention: s.programme.mention, suite };
        return JSON.stringify(neuve) === JSON.stringify(avant) ? avant : neuve;
      });
    };
    s.surChangement = montrer;
    s.demarrer();
    // Compteur de la régie : seuls comptent ceux qui ont vraiment lancé le son.
    const presence = new ListenerPresence(listenerId(), '/api/antenne/auditeurs');
    const signaler = () => presence.report(ecoute.current && !!s.programme && !s.programme.pause && !!situer(s.programme, s.maintenant()));
    // Page fermée : sendBeacon part même quand le navigateur coupe tout le reste.
    const partir = () => {
      if (!presence.active) return;
      presence.active = false;
      const depart = { viewerId: presence.viewerId, sessionId: presence.sessionId, sequence: ++presence.sequence, active: false };
      navigator.sendBeacon('/api/antenne/auditeurs', new Blob([JSON.stringify(depart)], { type: 'application/json' }));
    };
    addEventListener('pagehide', partir);
    const horloge = setInterval(() => { montrer(); signaler(); }, 500);
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let image;
    const dessiner = () => {
      image = requestAnimationFrame(dessiner);
      const v = l.spectre(BARRES);
      barres.current.forEach((b, i) => { if (b) b.style.height = `${(v ? 6 + 94 * v[i] : repos(i)).toFixed(1)}%`; });
    };
    if (!calme) dessiner();
    return () => { removeEventListener('pagehide', partir); partir(); s.arreter(); l.detruire(); clearInterval(horloge); cancelAnimationFrame(image); };
  }, []);

  useEffect(() => { ecoute.current = joue; }, [joue]);

  const clip = vue.image === 'Clip';
  const carton = vue.image === 'Écran' && vue.ecran;
  const visible = video && clip;
  useEffect(() => { lecteur.current?.montrer(visible ? ecran.current : null); }, [visible]);
  useEffect(() => { if (lecteur.current) lecteur.current.volume = volume / 100; }, [volume]);

  // Commandes du téléphone verrouillé et du casque.
  useEffect(() => {
    if (!('mediaSession' in navigator) || !vue.nom) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: vue.nom, artist: vue.artiste || 'AFOLUKU Radio', album: 'AFOLUKU Radio', artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  }, [vue.nom, vue.artiste]);

  const basculer = () => {
    if (joue) lecteur.current.arreter();
    else lecteur.current.demarrer();
    setJoue(!joue);
  };
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const jouer = () => { lecteur.current?.demarrer(); setJoue(true); };
    const couper = () => { lecteur.current?.arreter(); setJoue(false); };
    navigator.mediaSession.setActionHandler('play', jouer);
    navigator.mediaSession.setActionHandler('pause', couper);
    return () => { navigator.mediaSession.setActionHandler('play', null); navigator.mediaSession.setActionHandler('pause', null); };
  }, []);

  const muette = vue.pret && !vue.nom;
  const etat = !vue.pret ? 'Connexion…' : vue.erreur ? 'Hors ligne' : muette || vue.pause ? 'La radio est en pause' : joue && charge ? 'Le son charge…' : vue.jingle ? 'Jingle' : 'En ce moment';
  return (
    <div className="antenne">
      <section className="ecoute-haut clair">
        <Link href={`/${lang}`} className="ecoute-marque" aria-label="Retour au site AFOLUKU TV">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/antenne/logo-noir.png" alt="AFOLUKU" />
          <span>RADIO</span>
        </Link>
        <div className="ecoute-corps">
          <div>
            <span className="ecoute-etat" role="status">{etat}</span>
            <h1 className="ecoute-titre">{vue.erreur ? 'La radio ne répond pas' : vue.nom || (vue.pret ? 'De retour bientôt' : 'AFOLUKU Radio')}</h1>
            <p className="ecoute-artiste">{vue.erreur ? 'Nouvel essai dans quelques secondes.' : vue.artiste}</p>
            <div className="ecoute-actions">
              <button className="ecoute-jouer" onClick={basculer} aria-pressed={joue}>
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 26 26"><path d={joue ? 'M5 3H11V23H5ZM15 3H21V23H15Z' : 'M6 2L23 13L6 24Z'} fill="#FCC817" /></svg>
                {joue ? 'Couper le son' : 'Écouter le direct'}
              </button>
              {clip && <button className="ecoute-video" onClick={() => setVideo(!video)} aria-pressed={video}>{video ? 'Couper la vidéo' : 'Voir la vidéo'}</button>}
            </div>
            {bloque && <p role="alert" style={{ margin: '0 0 12px', fontWeight: 600 }}>Ton navigateur a bloqué le son. Appuie encore une fois sur le bouton.</p>}
            <label className="ecoute-volume">
              Volume
              <input type="range" min="0" max="100" value={volume} onChange={(e) => setVolume(+e.target.value)} />
              <span style={{ minWidth: 48 }}>{volume} %</span>
            </label>
          </div>
          <div className="ecoute-cadre" data-image={visible || carton ? 'oui' : 'non'}>
            <div ref={ecran} style={{ position: 'absolute', inset: 0 }} />
            {carton && (
              <div className="ecoute-carton" data-couleur={carton.couleur}>
                <b>{carton.titre}</b>
                <span>{carton.texte}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {vue.logo && <img src={carton.couleur === 'Jaune' ? '/antenne/logo-noir.png' : '/antenne/logo-blanc.png'} alt="" />}
              </div>
            )}
            {!visible && !carton && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="ecoute-fond" src="/antenne/logo-blanc.png" alt="" />
                <div className="ecoute-barres" aria-hidden="true">
                  {Array.from({ length: BARRES }, (_, i) => <i key={i} ref={(e) => { barres.current[i] = e; }} style={{ height: `${repos(i)}%` }} />)}
                </div>
              </>
            )}
            {visible && !joue && <p style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', margin: 0, fontWeight: 600 }}>Appuie sur « Écouter le direct » pour lancer la vidéo.</p>}
            {visible && vue.logo && (
              <div style={{ position: 'absolute', top: '5%', right: '3%', width: '14%', boxSizing: 'border-box', padding: '0.7% 1.4%', borderRadius: 4, background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/antenne/logo-noir.png" alt="Logo AFOLUKU" style={{ display: 'block', width: '100%', height: 'auto' }} />
              </div>
            )}
          </div>
        </div>
      </section>
      {vue.suite?.length > 0 && (
        <section className="ecoute-suite">
          <h2>À suivre</h2>
          <ol>{vue.suite.map((t) => <li key={t.cle}><b>{t.nom}</b><span>{t.artiste}</span></li>)}</ol>
        </section>
      )}
    </div>
  );
}
