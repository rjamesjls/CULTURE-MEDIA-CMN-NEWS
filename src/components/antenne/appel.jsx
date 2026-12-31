'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import MicroIcone from './micro-icone';
import { api } from '@/lib/afoluku-radio/audio';
import { Participation } from '@/lib/antenne/direct';
import { Suivi } from '@/lib/antenne/suivi';
import { vocalEnCours } from '@/lib/antenne/public';

const REFUS = {
  NotAllowedError: 'Autorise la caméra et le micro dans ton navigateur, puis réessaie.',
  NotFoundError: 'Je ne trouve pas de caméra ou de micro sur cet appareil.',
  NotReadableError: 'Une autre application utilise déjà ta caméra ou ton micro. Ferme-la, puis réessaie.',
};

function Image({ piste }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    piste.attach(el);
    return () => {
      piste.detach(el);
    };
  }, [piste]);
  return <video ref={ref} autoPlay muted playsInline />;
}

const jamais = () => () => {};

/** Sur invitation (`code`), ou après une demande acceptée (`demande` : id, nom, mode), posé alors par-dessus la radio. */
export default function Appel({ code, demande, occuper, quitter }) {
  const audio = demande?.mode === 'audio';
  // Avant la fin du chargement, le formulaire recharge la page et perd l'invitation : le bouton attend.
  const pret = useSyncExternalStore(
    jamais,
    () => true,
    () => false,
  );
  const [nom, setNom] = useState(demande?.nom || '');
  const [etape, setEtape] = useState('nom'); // nom, attente, dedans, connexion, fini
  const [erreur, setErreur] = useState('');
  const [antenne, setAntenne] = useState(false);
  const [micro, setMicro] = useState(true);
  const [permis, setPermis] = useState(true); // faux : la régie a coupé ce micro
  const [images, setImages] = useState({}); // identité -> { piste, nom }
  const flux = useRef(null);
  const appel = useRef(null);
  const suivi = useRef(null);
  const moi = useRef(null);
  const sons = useRef(new Map());
  const son = useRef(null); // débloque le son pendant le clic
  const essai = useRef(0);
  const vocal = useRef(null); // vocal d'un auditeur à l'antenne : l'invité doit l'entendre pour réagir

  useEffect(() => {
    const tic = setInterval(() => {
      const s = suivi.current, x = appel.current && s && vocalEnCours(s.programme, s.maintenant());
      let a = vocal.current;
      if (!x || a?.dataset.id !== x.id) { a?.pause(); a = vocal.current = null; }
      if (!x) return;
      // Chargé un peu avant, il part à l'heure ; un retard de réseau se rattrape.
      if (!a) { a = vocal.current = new Audio(`/api/antenne/messages/${x.id}`); a.dataset.id = x.id; a.preload = 'auto'; }
      if (x.x < 0 || a.ended) return;
      if (a.paused) a.play().catch(() => {});
      if (a.readyState >= 2 && !a.seeking && Math.abs(a.currentTime - x.x) > 0.8) a.currentTime = x.x;
    }, 200);
    return () => { clearInterval(tic); vocal.current?.pause(); };
  }, []);

  useEffect(() => {
    const tous = sons.current;
    return () => {
      essai.current += 1;
      clearTimeout(suivi.current?.relance);
      suivi.current?.arreter();
      appel.current?.sortir();
      flux.current?.getTracks().forEach((t) => t.stop());
      tous.forEach((el) => {
        el.srcObject = null;
      });
    };
  }, []);

  const taire = () => {
    sons.current.forEach((el) => {
      el.srcObject = null;
    });
    sons.current.clear();
  };
  const finir = (message = '') => {
    essai.current += 1;
    clearTimeout(suivi.current?.relance);
    suivi.current?.arreter();
    const a = appel.current;
    appel.current = null;
    a?.sortir();
    flux.current?.getTracks().forEach((t) => t.stop());
    flux.current = null;
    setAntenne(false);
    taire();
    setImages({});
    setErreur(message);
    setEtape(message ? 'nom' : 'fini');
  };

  const connecter = async (n) => {
    try {
      const acces = await api('/api/antenne/direct', 'POST', demande ? { action: 'monter', demande: demande.id } : { action: 'inviter', code, nom: nom.trim() });
      if (essai.current !== n) return;
      const p = (appel.current = new Participation({
        surEtat: (e) => {
          if (appel.current !== p) return;
          if (e === 'parti') finir();
          else setEtape(e);
        },
        surVoix: (v, id) => {
          const el = sons.current.get(id) || (id === 'studio-antenne' ? son.current : Object.assign(document.createElement('audio'), { playsInline: true }));
          sons.current.set(id, el);
          el.srcObject = v;
          if (v) el.play().catch(() => {});
        },
        surImage: (v, id) =>
          setImages((x) => {
            const y = { ...x };
            if (v) y[id] = v;
            else delete y[id];
            return y;
          }),
      }));
      const s = suivi.current;
      const voir = () => {
        setAntenne(p.suivre(s.programme?.invites));
        setPermis(p.permis);
      };
      s.surChangement = voir;
      p.surNouveau = () => s.lire();
      s.demarrer();
      await p.entrer(acces, flux.current);
      voir();
    } catch (e) {
      if (essai.current !== n) return;
      if (e.status === 425 || e.status === 409) {
        setEtape('attente');
        suivi.current.relance = setTimeout(() => connecter(n), 4000);
      } else finir(e.status ? e.message : 'La connexion ne passe pas. Essaie en Wi-Fi ou en 4G, puis réessaie.');
    }
  };

  const entrer = async (e) => {
    e.preventDefault();
    if (etape === 'connexion') return;
    setErreur('');
    setEtape('connexion');
    son.current.play().catch(() => {});
    occuper?.(true); // la radio se tait, pour ne pas revenir dans le micro
    try {
      flux.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: !audio && { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (x) {
      setErreur((audio ? { NotAllowedError: 'Autorise le micro dans ton navigateur, puis réessaie.', NotFoundError: 'Je ne trouve pas de micro sur cet appareil.', NotReadableError: 'Une autre application utilise déjà ton micro. Ferme-la, puis réessaie.' } : REFUS)[x.name] || `Ton navigateur n’ouvre pas ${audio ? 'le micro' : 'la caméra'}. Ouvre cette page dans Safari ou Chrome.`);
      return setEtape('nom');
    }
    if (moi.current) moi.current.srcObject = flux.current;
    setMicro(true);
    setPermis(true);
    suivi.current = new Suivi(() => {}, 3000);
    connecter((essai.current += 1));
  };

  const dedans = etape !== 'nom' && etape !== 'fini';
  return (
    <main className="antenne appel">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/antenne/logo-blanc.png" alt="AFOLUKU Radio" style={{ width: 170, alignSelf: 'flex-start' }} />
      {etape === 'nom' && (
        <>
          <h1>{demande ? 'L’animateur t’a accepté' : 'Tu es invité sur AFOLUKU Radio'}</h1>
          <p>Mets un casque ou des écouteurs si tu peux. Tu arrives d’abord en coulisses : le public ne {audio ? 't’entend' : 'te voit'} pas encore.</p>
          {erreur && (
            <p role="alert" className="appel-etat">
              {erreur}
            </p>
          )}
          <form onSubmit={entrer}>
            {!demande && <label>
              Ton nom ou ton pseudo
              <input required maxLength={40} value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="nickname" />
            </label>}
            <button disabled={!pret}>{pret ? 'Rejoindre l’émission' : 'Chargement…'}</button>
            {demande && <button type="button" className="appel-discret" onClick={() => quitter(false)}>Finalement, non</button>}
          </form>
        </>
      )}
      {etape === 'fini' && (
        <>
          <h1>L’appel est terminé</h1>
          <p>{demande ? 'Merci d’être passé dans l’émission.' : 'Merci d’être passé. Tu peux fermer cette page.'}</p>
          {demande ? <button onClick={() => quitter(true)}>Revenir à la radio</button> : <button onClick={() => setEtape('nom')}>Revenir dans l’émission</button>}
        </>
      )}
      {dedans && (
        <p role="status" className="appel-etat" data-antenne={antenne ? 'oui' : 'non'}>
          {antenne
            ? `Tu es à l’antenne, le public ${audio ? '' : 'te voit et '}t’entend.`
            : etape === 'attente'
              ? 'L’animateur n’est pas encore prêt. Reste ici, tu entreras tout seul.'
              : etape === 'connexion'
                ? 'Connexion…'
                : `Tu es en coulisses. L’animateur ${audio ? 't’entend' : 'te voit'}, pas le public.`}
        </p>
      )}
      <div className="appel-videos" style={dedans ? undefined : { display: 'none' }}>
        <div className="moi">
          {audio ? <div className="appel-voix"><MicroIcone ouvert={micro && permis} taille={56} />En audio</div> : <video ref={moi} autoPlay muted playsInline />}
          <span>{nom}</span>
          {etape === 'dedans' && (
            <i className="appel-micro" data-ouvert={micro && permis ? 'oui' : 'non'}>
              <MicroIcone ouvert={micro && permis} taille={26} />
            </i>
          )}
        </div>
        <div>
          {images['studio-antenne'] ? <Image piste={images['studio-antenne'].piste} /> : 'L’animateur n’a pas mis sa caméra'}
          <span>AFOLUKU Radio</span>
        </div>
        {Object.entries(images)
          .filter(([id]) => id !== 'studio-antenne')
          .map(([id, x]) => (
            <div key={id}>
              <Image piste={x.piste} />
              <span>{x.nom}</span>
            </div>
          ))}
      </div>
      {etape === 'dedans' && (!micro || !permis) && (
        <p role="status">{permis ? 'Ton micro est coupé, personne ne t’entend.' : 'L’animateur a coupé ton micro. Il peut le rouvrir.'}</p>
      )}
      <audio ref={son} autoPlay playsInline />
      {dedans && (
        <div className="appel-boutons">
          {etape === 'dedans' && (
            <button
              aria-pressed={!micro}
              data-coupe={micro ? undefined : ''}
              onClick={() => {
                appel.current?.couper(micro);
                setMicro(!micro);
              }}
            >
              <MicroIcone ouvert={micro} /> {micro ? 'Couper mon micro' : 'Rouvrir mon micro'}
            </button>
          )}
          <button data-rouge="" onClick={() => finir()}>
            Quitter
          </button>
        </div>
      )}
    </main>
  );
}
