'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Suivi } from '@/lib/antenne/suivi';
import { Lecteur } from '@/lib/antenne/lecteur';
import { Reception } from '@/lib/antenne/direct';
import Habillage from './habillage';
import Participer from './participer';
import Reactions from './reactions';
import { vocalEnCours } from '@/lib/antenne/public';
import Plateau, { placeClip } from './plateau';
import { ListenerPresence, listenerId } from '@/lib/afoluku-radio/listener-presence';
import { composer, imagePublique, nomsEnAudio, situer } from '@/lib/antenne/programme';

const BARRES = 30;
const repos = (i) => Math.round(10 + 34 * Math.abs(Math.sin(i * 1.7 + 0.6)));

function CameraDirecte({ piste, nom = 'Caméra de l’animateur' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    piste.attach(el);
    return () => { piste.detach(el); };
  }, [piste]);
  return <video ref={ref} className="ecoute-camera" autoPlay muted playsInline aria-label={nom} />;
}

export default function Ecoute({ lang }) {
  const [vue, setVue] = useState({ pret: false });
  const [joue, setJoue] = useState(false);
  const [bloque, setBloque] = useState(false);
  const [charge, setCharge] = useState(false);
  const [video, setVideo] = useState(false);
  const [images, setImages] = useState({}); // caméras reçues : hote, invite-…
  const [vertical, setVertical] = useState(null);
  const [sansCamera, setSansCamera] = useState(false);
  const [parle, setParle] = useState(false);
  const [volume, setVolume] = useState(80);
  const suivi = useRef(null);
  const lecteur = useRef(null);
  const ecoute = useRef(false);
  const ecran = useRef(null);
  const barres = useRef([]);
  const envois = useRef({}); // réactions à envoyer, regroupées
  const miennes = useRef({}); // déjà montrées ici, à ne pas remontrer
  const affiche = useRef({ base: null, max: {} });
  const suspendu = useRef(false);
  const [enAppel, setEnAppel] = useState(false);
  const [visiteur, setVisiteur] = useState('');

  useEffect(() => {
    const s = (suivi.current = new Suivi());
    const l = (lecteur.current = new Lecteur({ programme: () => s.programme, maintenant: s.maintenant, surEtat: (e) => { setBloque(!!e.bloque); setCharge(!!e.charge); } }));
    l.volume = 0.8;
    l.parle = false;
    // Le relais du direct ne s'ouvre que pour ceux qui écoutent, et seulement pendant le direct.
    // On n'entend un invité que si la régie l'a mis à l'antenne, micro ouvert.
    const sons = new Map();
    const voixInvite = () => l.brancherInvites((s.programme?.invites || []).filter((i) => i.micro && sons.has(i.id)).map((i) => ({ id: i.id, volume: i.volume, flux: sons.get(i.id) })));
    const reception = new Reception({
      surVoix: (flux, qui) => {
        if (qui === 'tous') { sons.clear(); l.brancherVoix(null); }
        else if (qui === 'hote') l.brancherVoix(flux);
        else if (flux) sons.set(qui, flux);
        else sons.delete(qui);
        voixInvite();
      },
      surParle: (oui) => { l.parle = oui; setParle(oui); },
      surImage: (piste, qui) => setImages((x) => (qui === 'tous' ? {} : { ...x, [qui]: piste })),
      // Un court délai au hasard évite que tout le public demande au même instant.
      surNouveau: () => setTimeout(() => s.lire(), Math.random() * 250),
    });
    // Le titre affiché suit l'horloge, même quand l'auditeur n'écoute pas encore.
    const montrer = () => {
      if (!s.programme) { if (s.erreur) setVue({ pret: true, erreur: true }); return; }
      const ici = situer(s.programme, s.maintenant());
      const t = ici?.titres[0];
      setVue((avant) => {
        const suite = (ici?.titres || []).slice(1, 5).map((x) => ({ cle: `${x.uid}:${x.tours || 0}`, nom: x.nom, artiste: x.artiste }));
        const neuve = { pret: true, nom: t?.nom, artiste: t?.artiste, jingle: !!ici?.jingle, pause: !!s.programme.pause, direct: s.programme.direct, image: imagePublique(s.programme, t), bande: s.programme.bande || null, montage: s.programme.montage || null, defile: s.programme.defile || '', invites: (s.programme.invites || []).map(({ id, nom, audio }) => ({ id, nom, audio })), enAudio: nomsEnAudio(s.programme, imagePublique(s.programme, t)), aClip: !!t?.mime?.startsWith('video/'), ecran: s.programme.ecran || null, logo: s.programme.logo, mention: s.programme.mention, suite, messages: s.programme.messages !== false, monter: s.programme.monter !== false, vocal: vocalEnCours(s.programme, s.maintenant(), 0)?.nom || null, sondage: s.programme.sondage || null, votes: s.ambiance?.votes || [] };
        return JSON.stringify(neuve) === JSON.stringify(avant) ? avant : neuve;
      });
    };
    s.surChangement = montrer;
    s.demarrer();
    // Compteur de la régie : seuls comptent ceux qui ont vraiment lancé le son.
    const presence = new ListenerPresence(listenerId(), '/api/antenne/auditeurs');
    const signaler = () => presence.report(ecoute.current && !!s.programme && (s.programme.direct || (!s.programme.pause && !!situer(s.programme, s.maintenant()))));
    // Page fermée : sendBeacon part même quand le navigateur coupe tout le reste.
    const partir = () => {
      if (!presence.active) return;
      presence.active = false;
      const depart = { viewerId: presence.viewerId, sessionId: presence.sessionId, sequence: ++presence.sequence, active: false };
      navigator.sendBeacon('/api/antenne/auditeurs', new Blob([JSON.stringify(depart)], { type: 'application/json' }));
    };
    addEventListener('pagehide', partir);
    const horloge = setInterval(() => { montrer(); voixInvite(); signaler(); reception.suivre(ecoute.current && !!s.programme?.direct); }, 500);
    // Sur un téléphone tenu debout, le vertical est proposé d'office.
    const portrait = matchMedia('(max-width: 800px) and (orientation: portrait)').matches;
    setTimeout(() => setVertical((x) => x ?? portrait));
    setTimeout(() => setVisiteur(presence.viewerId));
    // Les réactions partent groupées : dix appuis ne font qu'une demande.
    const envoyer = setInterval(() => {
      const lot = envois.current;
      if (!Object.keys(lot).length) return;
      envois.current = {};
      fetch('/api/antenne/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reagir', visiteur: presence.viewerId, envois: lot }) }).catch(() => {});
    }, 2000);
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let image;
    const dessiner = () => {
      image = requestAnimationFrame(dessiner);
      const v = l.spectre(BARRES);
      barres.current.forEach((b, i) => { if (b) b.style.height = `${(v ? 6 + 94 * v[i] : repos(i)).toFixed(1)}%`; });
    };
    if (!calme) dessiner();
    return () => { removeEventListener('pagehide', partir); partir(); reception.fermer(); s.arreter(); l.detruire(); clearInterval(horloge); clearInterval(envoyer); cancelAnimationFrame(image); };
  }, []);

  useEffect(() => { ecoute.current = joue && !enAppel; }, [joue, enAppel]);

  const clip = vue.image === 'Clip';
  const carton = vue.image === 'Écran' && vue.ecran;
  const camera = images.hote || null;
  const invites = vue.invites || [];
  const uneImage = !!camera || invites.some((x) => images[x.id]);
  const enCamera = vue.image === 'Caméra' && uneImage && !sansCamera;
  // Seules les images en grille changent entre TV et vertical.
  const compose = composer(vue.montage, { ids: invites.map((x) => x.id), clip: vue.aClip });
  const deuxCases = enCamera && compose.grand.length > 1 && !compose.petits.length;
  const debout = deuxCases && vertical;
  const visible = video && clip;
  const incruste = enCamera && placeClip(vue.montage, { ids: invites.map((x) => x.id), clip: vue.aClip, defile: !!vue.defile, bande: !!vue.bande });
  const pastille = vue.vocal ? `Vocal de ${vue.vocal}` : vue.enAudio ? `En audio : ${vue.enAudio}` : null;
  const dessus = { vocal: pastille, sondage: vue.sondage?.image ? vue.sondage : null, votes: vue.votes };
  const mention = vue.direct && vue.mention !== 'Aucune' ? vue.mention : null;
  useEffect(() => { lecteur.current?.montrer(video ? ecran.current : null); }, [video]);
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

  const reagir = (e) => {
    if ((envois.current[e] || 0) >= 15) return;
    envois.current[e] = (envois.current[e] || 0) + 1;
    miennes.current[e] = (miennes.current[e] || 0) + 1;
  };
  // Les miennes s'affichent tout de suite ; quand le serveur les compte à son tour, elles ne remontent pas.
  const lireReactions = () => {
    const r = suivi.current?.ambiance?.reactions, m = miennes.current, v = affiche.current;
    if (!r) return Object.keys(m).length ? { ...m } : null;
    if (!v.base) v.base = { ...r };
    return Object.fromEntries(Object.keys({ ...r, ...m }).map((e) => [e, Math.max(v.max[e] || 0, (v.max[e] = Math.max(v.max[e] || 0, (r[e] || 0) - (v.base[e] || 0), m[e] || 0)))]));
  };
  // Pendant qu'on enregistre un vocal, la radio se tait pour ne pas entrer dans le micro.
  const taire = (oui) => {
    if (oui && joue) { suspendu.current = true; lecteur.current.arreter(); }
    else if (!oui && suspendu.current) { suspendu.current = false; lecteur.current?.demarrer(); }
  };

  // Pendant un appel avec la régie, la radio et sa connexion se mettent de côté.
  const occuper = (oui) => { taire(oui); setEnAppel(oui); };

  const muette = vue.pret && !vue.nom;
  const etat = !vue.pret ? 'Connexion…' : vue.erreur ? 'Hors ligne' : vue.vocal ? `En direct, vocal de ${vue.vocal}` : vue.direct ? (parle ? 'En direct, l’animateur parle' : 'En direct') : muette || vue.pause ? 'La radio est en pause' : joue && charge ? 'Le son charge…' : vue.jingle ? 'Jingle' : 'En ce moment';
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
            <h1 className="ecoute-titre">{vue.erreur ? 'La radio ne répond pas' : vue.nom || (vue.pret && !vue.direct ? 'De retour bientôt' : 'AFOLUKU Radio')}</h1>
            <p className="ecoute-artiste">{vue.erreur ? 'Nouvel essai dans quelques secondes.' : vue.artiste}</p>
            <div className="ecoute-actions">
              <button className="ecoute-jouer" onClick={basculer} aria-pressed={joue}>
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 26 26"><path d={joue ? 'M5 3H11V23H5ZM15 3H21V23H15Z' : 'M6 2L23 13L6 24Z'} fill="#FCC817" /></svg>
                {joue ? 'Couper le son' : 'Écouter le direct'}
              </button>
              {vue.image === 'Caméra' && uneImage && <button className="ecoute-video" onClick={() => setSansCamera(!sansCamera)} aria-pressed={!sansCamera}>{sansCamera ? 'Voir la vidéo' : 'Couper la vidéo'}</button>}
              {deuxCases && (
                <div className="ecoute-format" role="group" aria-label="Format de l’image">
                  <button onClick={() => setVertical(false)} aria-pressed={!vertical}>Mode TV</button>
                  <button onClick={() => setVertical(true)} aria-pressed={!!vertical}>Vertical</button>
                </div>
              )}
              {clip && <button className="ecoute-video" onClick={() => setVideo(!video)} aria-pressed={video}>{video ? 'Couper la vidéo' : 'Voir la vidéo'}</button>}
            </div>
            {bloque && <p role="alert" style={{ margin: '0 0 12px', fontWeight: 600 }}>Ton navigateur a bloqué le son. Appuie encore une fois sur le bouton.</p>}
            <label className="ecoute-volume">
              Volume
              <input type="range" min="0" max="100" value={volume} onChange={(e) => setVolume(+e.target.value)} />
              <span style={{ minWidth: 48 }}>{volume} %</span>
            </label>
          </div>
          <div className="ecoute-cadre" data-format={debout ? 'vertical' : 'tv'} data-image={visible || carton || enCamera ? 'oui' : 'non'}>
            {incruste && !video && <video ref={(el) => { if (lecteur.current) lecteur.current.miroir = el; }} className="clip-place" muted playsInline aria-label="Clip du titre en cours" data-petit={incruste.petit ? 'oui' : 'non'} data-cadre={incruste.cadre} style={{ ...incruste.style, objectFit: 'contain' }} />}
            <div ref={ecran} className="clip-place" data-petit={incruste?.petit ? 'oui' : 'non'} data-cadre={incruste?.cadre || 'Aucun'} style={{ ...(incruste ? incruste.style : { position: 'absolute', inset: 0 }), visibility: video && (visible || incruste) ? 'visible' : 'hidden' }} />
            {enCamera && (
              <Plateau
                montage={vue.montage}
                defile={vue.defile}
                vertical={debout}
                bande={vue.bande}
                clip={vue.aClip}
                camera={camera && <CameraDirecte piste={camera} />}
                invites={invites.map((x) => ({ ...x, image: images[x.id] && <CameraDirecte piste={images[x.id]} nom={`Caméra de ${x.nom}`} /> }))}
              />
            )}
            {enCamera && <Habillage bande={vue.bande} defile={vue.defile} mention={mention} logo={vue.logo} {...dessus} />}
            {carton && (
              <div className="ecoute-carton" data-couleur={carton.couleur}>
                <b>{carton.titre}</b>
                <span>{carton.texte}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {vue.logo && <img src={carton.couleur === 'Jaune' ? '/antenne/logo-noir.png' : '/antenne/logo-blanc.png'} alt="" />}
              </div>
            )}
            {carton && <Habillage mention={mention} defile={vue.defile} {...dessus} />}
            {!visible && !carton && !enCamera && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="ecoute-fond" src="/antenne/logo-blanc.png" alt="" />
                <div className="ecoute-barres" aria-hidden="true">
                  {Array.from({ length: BARRES }, (_, i) => <i key={i} ref={(e) => { barres.current[i] = e; }} style={{ height: `${repos(i)}%` }} />)}
                </div>
              </>
            )}
            {visible && !joue && <p style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', margin: 0, fontWeight: 600 }}>Appuie sur « Écouter le direct » pour lancer la vidéo.</p>}
            {visible && <Habillage mention={mention} logo={vue.logo} defile={vue.defile} {...dessus} />}
            {!visible && !carton && !enCamera && (vue.defile || pastille) && <Habillage defile={vue.defile} vocal={pastille} />}
            {vue.direct && <Reactions lire={lireReactions} />}
          </div>
        </div>
      </section>
      {(vue.direct || enAppel) && visiteur && <Participer ouvert={vue.messages} monter={vue.monter} occuper={occuper} sondage={vue.sondage} votes={vue.votes} visiteur={visiteur} reagir={reagir} taire={taire} />}
      {vue.suite?.length > 0 && (
        <section className="ecoute-suite">
          <h2>À suivre</h2>
          <ol>{vue.suite.map((t) => <li key={t.cle}><b>{t.nom}</b><span>{t.artiste}</span></li>)}</ol>
        </section>
      )}
    </div>
  );
}
