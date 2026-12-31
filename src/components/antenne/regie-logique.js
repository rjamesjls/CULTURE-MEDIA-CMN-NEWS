// Logique de la régie : timeline, préécoute, coupes, transitions et enregistrement du programme.
// L'affichage est dans vue-regie.jsx (ordinateur) et vue-regie-telephone.jsx.
import { Component } from 'react';
import { api } from '@/lib/afoluku-radio/audio';
import { analyzeWaveform, fileMime } from '@/lib/afoluku-radio/track-media';
import { uploadRadioFile } from '@/lib/afoluku-radio/upload';
import { INVITES_MAX, nomsEnAudio, veutClip, veutInvite, programmeVide, situer } from '@/lib/antenne/programme';
import { placeClip } from './plateau';
import { Lecteur } from '@/lib/antenne/lecteur';
import { texteImage, vocalEnCours } from '@/lib/antenne/public';
import { Emission, ouvrirCamera } from '@/lib/antenne/direct';
import { Enregistreur } from '@/lib/antenne/enregistreur';

// Ce qui reste à brancher. Tant que c'est faux, les commandes n'apparaissent pas dans la régie.
export const PRET = { voix: true, camera: true, enregistrement: true, messages: true, reseaux: false };

const RIEN = {
  id: 'vide',
  vide: true,
  nom: 'Rien à l’antenne',
  artiste: '',
  info: 'Ajoute un son avec le bouton plus',
  sec: 1,
  total: 1,
  video: false,
  coupes: [],
  bips: [],
};
// Changements à transmettre au public, et réglages personnels à retrouver au prochain passage.
const DIFFUSE = [
  'cours',
  'file',
  'lecture',
  'pos',
  'boucle',
  'alea',
  'trDef',
  'camera',
  'video',
  'direct',
  'parle',
  'bAnt',
  'ecran',
  'montage',
  'defile',
  'plateau',
  'logo',
  'mention',
  'volBip',
  'v',
  'vocal',
  'sondage',
  'recevoir',
  'monter',
];
const MEMO = ['invitation', 'coulisses', 'scenes', 'sAnt', 'listeB', 'bs', 'volPre', 'volDir'];
// Assez long pour ne pas se deviner.
const lienNeuf = () => crypto.randomUUID().replaceAll('-', '');
const ONGLETS = {
  Antenne: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v3',
  Scènes: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  Invités: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6',
  Messages: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  Musique: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0M20 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0',
  Émissions: 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6',
};

const adresse = (id) => '/api/afoluku-radio/audio/' + id;
const jinglesDe = (biblio) =>
  biblio.filter((m) => m.sorte === 'jingle').map((m) => ({ id: m.id, nom: m.nom, total: m.total, sec: Math.max(1, Math.round(m.total)), url: adresse(m.id) }));
const hauteur = (t, x) => {
  const o = t?.ondes || [];
  return Math.round(o.length ? 10 + 90 * o[Math.min(o.length - 1, Math.floor(x * o.length))] : 40) + '%';
};

function numeroAppareil() {
  try {
    const garde = sessionStorage.getItem('antenne-appareil') || crypto.randomUUID();
    sessionStorage.setItem('antenne-appareil', garde);
    return garde;
  } catch {
    return crypto.randomUUID();
  }
}

function dureeFichier(f) {
  return new Promise((oui, non) => {
    const url = URL.createObjectURL(f),
      v = document.createElement('video');
    const finir = (suite) => {
      URL.revokeObjectURL(url);
      suite();
    };
    v.preload = 'metadata';
    v.onloadedmetadata = () => finir(() => (Number.isFinite(v.duration) && v.duration > 0 ? oui(v.duration) : non(new Error('durée illisible.'))));
    v.onerror = () => finir(() => non(new Error('ce fichier ne se lit pas.')));
    v.src = url;
  });
}

export default class RegieLogique extends Component {
  state = {
    pret: false,
    panne: '',
    occupee: false,
    avis: '',
    envoi: '',
    tel: false,
    vue: 'Antenne',
    bas: 'Musique', // onglet ouvert sous les écrans, sur ordinateur
    reg: false,
    regB: false,
    monitor: false,
    relais: '', // '' coupé, 'connexion', 'pret'
    arrive: false, // le public a eu le temps de se connecter
    flux: null, // image de la caméra
    enr: false,
    sec: 0,
    recs: [],
    casque: false,
    msgs: [], // reçus du public
    msgAbsent: false,
    msgVus: 0, // date du dernier message déjà vu
    msgEcoute: null, // vocal écouté au casque
    recevoir: true,
    monter: true, // le public peut demander à monter
    demandes: [],
    vocal: null, // vocal passé à l'antenne
    sondage: null,
    votes: [],
    reactions: {},
    coulisses: false,
    invitation: '',
    aparte: true,
    invites: [], // personnes connectées
    plateau: [], // celles qui sont à l'antenne
    nomsInvites: {},
    microsCoupes: {}, // invités dont la régie a coupé le micro
    ecouteInv: null,
    copie: false,
    montage: null,
    defile: '',
    volMoi: 70,
    avantCam: true,
    retour: '',
    auditeurs: 0,
    direct: false,
    camera: false,
    video: true,
    parle: false,
    v: [100, 100, 100],
    lecture: false,
    pos: 0,
    boucle: 1,
    alea: false,
    ordre: [],
    passes: [],
    jr: null,
    cours: RIEN,
    file: [],
    trDef: { type: 'Fondu', sec: 3 },
    trOuv: null,
    trLit: false,
    trFait: false,
    trVide: false,
    jingles: [],
    biblio: [],
    edit: null,
    tete: null,
    volBip: 25,
    drag: null,
    trim: null,
    alerte: false,
    supprime: null,
    ajout: false,
    cherche: '',
    ajoutes: {},
    note: '',
    prev: 'Clip',
    pre: null,
    posPre: null,
    volPre: 70,
    volDir: 15,
    dep: null,
    scene: null,
    sAnt: null,
    sEdit: false,
    ecran: null,
    scenes: [
      {
        id: 'ouverture',
        nom: 'Ouverture',
        source: 'Écran',
        titre: 'DEN SAMA FU WI',
        texte: 'Ça commence dans un instant',
        couleur: 'Jaune',
        bande: null,
        logo: true,
        mention: 'Aucune',
      },
      { id: 'animateur', nom: 'Animateur', source: 'Caméra', titre: '', texte: '', couleur: 'Jaune', bande: 'animateur', logo: true, mention: 'Direct' },
      {
        id: 'texte',
        nom: 'Caméra et texte',
        source: 'Caméra',
        montage: 'Texte',
        cadre: 'Aucun',
        titre: 'Le sujet du jour',
        texte: 'Écris ici ce que tu veux afficher à côté de ta caméra.',
        couleur: 'Jaune',
        bande: null,
        defile: 'Bienvenue sur AFOLUKU Radio',
        logo: true,
        mention: 'Direct',
      },
      {
        id: 'duo',
        nom: 'Interview',
        source: 'Caméra',
        montage: 'Duo',
        cadre: 'Jaune',
        titre: '',
        texte: '',
        couleur: 'Noir',
        bande: null,
        defile: '',
        logo: true,
        mention: 'Direct',
      },
      {
        id: 'invite',
        nom: 'Invité seul',
        source: 'Caméra',
        montage: 'Invité',
        cadre: 'Aucun',
        titre: '',
        texte: '',
        couleur: 'Noir',
        bande: null,
        defile: '',
        logo: true,
        mention: 'Direct',
      },
      {
        id: 'incrust',
        nom: 'Image dans l’image',
        source: 'Caméra',
        montage: 'Incrust',
        grand: 'Clip',
        petit: 'Moi',
        cadre: 'Jaune',
        coin: 'Bas droite',
        taille: 'Moyen',
        titre: '',
        texte: '',
        couleur: 'Noir',
        bande: null,
        defile: '',
        logo: true,
        mention: 'Direct',
      },
      {
        id: 'reaction',
        nom: 'Clip avec invités',
        source: 'Caméra',
        montage: 'Incrust',
        grand: 'Clip',
        petit: 'Ensemble',
        cadre: 'Jaune',
        coin: 'Bas droite',
        taille: 'Moyen',
        titre: '',
        texte: '',
        couleur: 'Noir',
        bande: null,
        defile: '',
        logo: true,
        mention: 'Direct',
      },
      { id: 'clip', nom: 'Clip', source: 'Clip', titre: '', texte: '', couleur: 'Jaune', bande: null, logo: true, mention: 'Aucune' },
      {
        id: 'pause',
        nom: 'Pause',
        source: 'Écran',
        titre: 'On revient tout de suite',
        texte: 'Reste avec nous, la musique continue',
        couleur: 'Bleu',
        bande: null,
        logo: true,
        mention: 'Aucune',
      },
      {
        id: 'fin',
        nom: 'Fin',
        source: 'Écran',
        titre: 'Merci d’avoir écouté',
        texte: 'À très vite sur AFOLUKU Radio',
        couleur: 'Noir',
        bande: null,
        logo: true,
        mention: 'Aucune',
      },
    ],
    logo: true,
    mention: 'Direct',
    bs: null,
    bAnt: null,
    m: 1,
    listeB: [
      { id: 'animateur', nom: 'Animateur', haut: 'RJ', bas: 'Animateur, AFOLUKU Radio' },
      { id: 'titre', nom: 'Émission', haut: '', bas: '' },
      { id: 'invite', nom: 'Invité', haut: '', bas: '' },
      { id: 'defile', nom: 'Texte défilant', haut: 'INFO', bas: '' },
    ],
  };

  duree(n) {
    const d = (x) => String(x).padStart(2, '0');
    return (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + d(Math.floor(n / 60) % 60) + ':' + d(n % 60);
  }
  repos(i) {
    return 14 + 16 * Math.abs(Math.sin(i * 1.7 + 0.6));
  }
  prepBarres() {
    if (this.jeux) return;
    const jeu = (n) => {
      const j = { n, els: [], h: [] };
      j.refs = Array.from({ length: n }, (_, i) => (e) => {
        j.els[i] = e;
        if (e && j.h[i]) e.style.height = j.h[i].toFixed(1) + '%';
      });
      return j;
    };
    this.jeux = [jeu(28), jeu(9), jeu(24), jeu(24)];
    this.videos = [];
    this.refVideo = [0, 1].map((i) => (e) => {
      this.videos[i] = e;
      if (e) e.muted = true;
    });
  }
  spectre(x, t) {
    const p = t / 0.15,
      q = Math.floor(p),
      m = Math.floor(q / 16) % 4;
    const env = (l, d) => {
      for (let k = 0; k < 16; k++) if (l.includes((((q - k) % 16) + 16) % 16)) return Math.exp((-(p - q + k) * 0.15) / d);
      return 0;
    };
    const g = (c, l) => Math.exp(-Math.pow((x - c) / l, 2));
    return Math.min(
      1,
      env([0, 6, 10], 0.16) * g(0.03, 0.14) +
        0.75 * env([0, 3, 6, 11, 14], 0.2) * g(0.2, 0.1) +
        0.8 * env([0, 3, 7, 10, 13], 0.16) * g(0.36 + 0.05 * ((q + m) % 5), 0.09) +
        0.75 * env([4, 12], 0.14) * g(0.68, 0.18) +
        0.6 * env([0, 2, 4, 6, 8, 10, 12, 14], 0.06) * g(0.94, 0.12) +
        0.1 +
        0.05 * Math.sin(x * 40 + t * 5),
    );
  }
  temps(t, pos) {
    let r = pos;
    for (const g of this.gardes(t.total || t.sec, t.coupes || [])) {
      if (r < g.b - g.a) return g.a + r;
      r -= g.b - g.a;
    }
    return t.total || t.sec;
  }
  dessiner() {
    this.image = requestAnimationFrame(() => this.dessiner());
    const s = this.state,
      on = s.lecture && !s.cours.vide,
      t = performance.now() / 1000,
      T = this.titrePre(),
      arret = this.arretPre(),
      ici = T.id === s.cours.id,
      casque = s.tete !== null,
      onP = casque || (ici && on && arret === null);
    if (!this.calme && this.jeux)
      for (const j of this.jeux) {
        const vrai = j !== this.jeux[2] && on ? this.lecteur?.spectre(j.n) : null;
        for (let i = 0; i < j.n; i++) {
          const but = (j === this.jeux[2] ? onP : on) ? 8 + 92 * (vrai ? vrai[i] : this.spectre(i / (j.n - 1), t)) : this.repos(i),
            h = j.h[i] === undefined ? this.repos(i) : j.h[i],
            v = h + (but - h) * (but > h ? 0.55 : 0.16);
          j.h[i] = v;
          if (j.els[i] && Math.abs(v - h) > 0.05) j.els[i].style.height = v.toFixed(1) + '%';
        }
      }
    [
      [this.videos?.[0], this.lieuPre(), onP],
      [this.videos?.[1], this.temps(s.cours, s.pos), on],
    ].forEach(([e, x, marche]) => {
      if (!e || !e.currentSrc) return;
      if (e.readyState && !e.seeking && Math.abs(e.currentTime - x) > (marche ? 1.6 : 0.3)) e.currentTime = x;
      if (marche && e.paused) e.play()?.catch(() => {});
      else if (!marche && !e.paused) e.pause();
    });
    if (this.lecteur) {
      this.lecteur.baisse = casque || s.trLit || s.msgEcoute ? s.volDir / 100 : 1;
    }
  }
  componentDidMount() {
    this.calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.appareil = numeroAppareil();
    this.largeur = matchMedia('(max-width: 760px)');
    this.surLargeur = () => this.setState({ tel: this.largeur.matches });
    this.largeur.addEventListener('change', this.surLargeur);
    this.surLargeur();
    this.lecteur = new Lecteur({
      programme: () => this.versProgramme(),
      maintenant: this.maintenant,
      surEtat: (e) => {
        const retour = e.bloque ? 'bloque' : e.charge ? 'charge' : '';
        if (retour !== this.state.retour) this.setState({ retour });
      },
    });
    this.lecteur.silence = !this.state.casque;
    this.emission = new Emission({
      surEtat: (relais) => this.setState({ relais }),
      surCoupure: (ailleurs) => {
        // Une autre régie a pris le direct : on s'efface. Sinon le réseau a lâché, on revient.
        if (ailleurs) {
          this.rendre();
          return this.setState({ avis: 'Le direct a été repris sur un autre appareil.' });
        }
        this.setState({ relais: 'connexion' });
        this.retour = setTimeout(() => (this.state.direct || this.state.coulisses) && this.ouvrirDirect(), 1500);
      },
      surInvites: (invites) => {
        const s = this.state;
        // Invité parti alors qu'il était à l'antenne : l'image revient sur l'animateur.
        const plateau = s.plateau.filter((x) => invites.some((y) => y.id === x.id));
        this.setState({ invites, ...(plateau.length < s.plateau.length ? this.sansEux(plateau) : {}) });
      },
    });
    this.dessiner();
    this.charger();
    this.tic = setInterval(() => this.horloge(), 250);
    this.vie = setInterval(() => this.signeDeVie(), 10000);
    this.courrier = setInterval(() => this.releverMessages(), 4000);
    this.avantDepart = (e) => {
      if (this.aPublier || this.state.direct || this.state.enr) e.preventDefault();
    };
    addEventListener('beforeunload', this.avantDepart);
    // Barre d'espace : parler, où que soit le curseur, sauf dans un champ de texte.
    this.espace = (e) => {
      if (e.code !== 'Space' || !this.state.pret || this.state.occupee) return;
      if (
        e.target.isContentEditable ||
        /^(TEXTAREA|SELECT)$/.test(e.target.tagName) ||
        (e.target.tagName === 'INPUT' && !/^(range|checkbox)$/.test(e.target.type))
      )
        return;
      e.preventDefault();
      if (e.type === 'keyup') this.lacher(false);
      else if (!e.repeat) this.prendre();
    };
    this.lacheTout = () => this.lacher(true);
    addEventListener('keydown', this.espace);
    addEventListener('keyup', this.espace);
    addEventListener('blur', this.lacheTout);
  }
  maintenant = () => Date.now() + this.decalage;
  decalage = 0;
  debut = 0;
  pause = 0;
  revision = 0;

  // L'état change tout de suite ; ce qui concerne le public est ensuite envoyé au serveur.
  setState(x) {
    const avant = this.state,
      p = typeof x === 'function' ? x(avant) : x;
    if (!p) return;
    // eslint-disable-next-line react/no-direct-mutation-state -- plusieurs changements s'enchaînent dans le même geste : chacun doit voir le précédent.
    this.state = { ...avant, ...p };
    super.setState(this.state);
    if (this.interne || !this.state.pret) return;
    const change = (k) => k in p && p[k] !== avant[k];
    const heure = this.maintenant();
    if (change('lecture')) {
      if (this.state.lecture) {
        this.debut = this.debut && this.pause ? this.debut + heure - this.pause : heure - this.state.pos * 1000;
        this.pause = 0;
      } else this.pause = heure;
    }
    if ('pos' in p && (p.pos !== avant.pos || this.state.cours.id !== avant.cours.id || ('jr' in p && avant.jr))) {
      // Musique arrêtée : elle attend à cet endroit, elle ne démarre pas toute seule.
      if (!this.state.lecture) this.pause = this.pause || heure;
      this.debut = (this.pause || heure) - this.state.pos * 1000;
    }
    if (DIFFUSE.some(change) || MEMO.some(change)) this.publier();
    if (change('lecture') && this.state.lecture && !this.retourCoupe) this.ouvrirRetour();
    if (change('occupee') && this.state.occupee && this.state.direct) return this.rendre();
    if (change('direct') || change('coulisses')) {
      this.emission.reserver(!this.state.direct);
      if (this.state.direct || this.state.coulisses) this.ouvrirDirect(change('direct') && this.state.direct);
      else this.fermerDirect();
    }
    if (['parle', 'direct', 'coulisses', 'aparte'].some(change)) this.emission.parler(this.microOuvert());
    if (change('casque')) this.lecteur.silence = !this.state.casque;
    if (change('casque') || change('volMoi')) this.emission.entendre(this.state.casque ? this.state.volMoi / 100 : 0);
    if (change('v')) this.emission.regler(this.state.v[0] / 100);
    if (['invites', 'coulisses', 'prev', 'camera', 'direct', 'video', 'ecran', 'avantCam', 'flux'].some(change)) this.suivreCamera();
  }

  // ---- Enregistrement, dans le navigateur
  async enregistrer() {
    if (this.finEnr) return;
    if (!this.state.enr) {
      if (!Enregistreur.possible())
        return this.setState({ avis: 'L’enregistrement ne marche pas sur iPhone, iPad ni Safari. Ouvre la régie dans Chrome, sur ordinateur ou Android.' });
      this.enregistreur = new Enregistreur({
        programme: () => this.versProgramme(),
        maintenant: this.maintenant,
        direct: () => ({
          micro: this.emission.micro || null,
          parle: this.state.parle,
          volume: this.state.v[0] / 100,
          camera: this.state.camera && this.state.direct ? this.state.flux : null,
          votes: this.state.votes,
          invites: this.state.invites,
        }),
      });
      try {
        this.enregistreur.demarrer();
      } catch (e) {
        console.error('Enregistrement', e);
        this.enregistreur = null;
        return this.setState({ avis: 'L’enregistrement n’a pas démarré. Réessaie dans Chrome.' });
      }
      const depart = Date.now();
      this.chrono = setInterval(() => this.setState({ sec: Math.floor((Date.now() - depart) / 1000) }), 1000);
      return this.setState({ enr: true, sec: 0 });
    }
    this.finEnr = true;
    clearInterval(this.chrono);
    const { sec, video, audio } = await this.enregistreur.arreter();
    this.enregistreur = null;
    this.finEnr = false;
    const emission = this.state.listeB.find((b) => b.id === 'titre')?.haut.trim() || 'Émission';
    const rec = {
      id: Date.now(),
      nom: emission + ' ' + new Date().toLocaleDateString('fr-FR').replaceAll('/', '-'),
      sec,
      taille: video.blob.size,
      video: URL.createObjectURL(video.blob),
      audio: URL.createObjectURL(audio.blob),
      ev: video.ext,
      ea: audio.ext,
    };
    this.setState({ enr: false, sec: 0, recs: [rec, ...this.state.recs] });
    // Tout de suite à l'abri : une page fermée par erreur ne fait pas perdre l'émission.
    Object.assign(document.createElement('a'), { href: rec.video, download: rec.nom + '.' + rec.ev }).click();
  }

  // ---- Direct : le micro, puis la caméra
  // Hors antenne, le micro sert à parler avec l'invité ; à l'antenne, seul le bouton Parler l'ouvre.
  microOuvert() {
    const s = this.state;
    return s.direct ? s.parle : s.coulisses && s.aparte;
  }
  // Un même MediaStream par piste : la vidéo ne se recharge pas à chaque affichage.
  fluxInvite(piste) {
    this.fluxs ||= new WeakMap();
    if (!this.fluxs.has(piste)) this.fluxs.set(piste, new MediaStream([piste]));
    return this.fluxs.get(piste);
  }
  async ouvrirDirect(antenne) {
    if (antenne) {
      clearTimeout(this.attente);
      this.attente = setTimeout(() => this.setState({ arrive: true }), 8000);
    }
    this.emission.regler(this.state.v[0] / 100);
    this.emission.parler(this.microOuvert());
    navigator.wakeLock
      ?.request('screen')
      .then((v) => (this.state.direct || this.state.coulisses ? (this.veille?.release(), (this.veille = v)) : v.release()))
      .catch(() => {});
    try {
      await this.emission.ouvrir(this.appareil);
      this.suivreCamera();
    } catch (e) {
      this.rendre();
      this.setState({ coulisses: false, avis: e.message || 'Le direct ne s’ouvre pas. Réessaie.' });
    }
  }
  fermerDirect() {
    [this.attente, this.retour].forEach(clearTimeout);
    this.veille?.release();
    this.veille = null;
    this.emission.fermer();
    this.setState({ arrive: false });
  }
  // Quand il ne reste personne pour une image à plusieurs, elle revient sur l'animateur.
  sansEux(plateau) {
    const { montage } = this.state;
    return { plateau, ...(!plateau.length && veutInvite(montage) ? { montage: null, sAnt: null } : {}) };
  }
  // Scène envoyée au public d'un seul appui. Preview garde ce qui s'y préparait, et le titre en cours continue.
  envoyerScene(x) {
    const vrai = this.state;
    /* eslint-disable react/no-direct-mutation-state -- calcul à blanc, comme si la scène était dans Preview */
    this.state = { ...vrai, scene: x.id, prev: x.source, pre: null, posPre: null, ...(x.source === 'Caméra' ? { bs: x.bande } : {}) };
    const { passerVite } = this.renderVals();
    this.state = vrai;
    /* eslint-enable react/no-direct-mutation-state */
    passerVite();
  }
  sortirInvite(identite) {
    api('/api/antenne/direct', 'POST', { action: 'sortir', identite }).catch((e) => this.setState({ avis: e.message }));
  }
  rendre() {
    const s = this.state;
    this.t0 = 0;
    clearTimeout(this.attente);
    this.setState({
      arrive: false,
      montage: null,
      defile: '',
      plateau: [],
      direct: false,
      parle: false,
      vocal: null,
      camera: false,
      bAnt: null,
      ...(s.scenes.some((x) => x.id === s.sAnt && x.source === 'Caméra') ? { sAnt: null } : {}),
    });
  }
  // Appui long : le micro se ferme au relâchement. Appui court : il reste ouvert jusqu'au prochain appui.
  prendre() {
    if (this.t0) return;
    this.avantParle = this.state.parle;
    this.t0 = Date.now();
    this.setState({ direct: true, parle: true });
  }
  lacher(forcer) {
    if (!this.t0) return;
    const long = Date.now() - this.t0 > 400;
    this.t0 = 0;
    this.setState({ parle: this.state.direct && !(forcer || long || this.avantParle) });
  }
  // La caméra ne s'allume que si Preview ou l'antenne la montre.
  async suivreCamera() {
    const enCoulisses = () => !this.state.direct && this.state.coulisses && this.state.invites.length > 0;
    // En direct, la caméra reste prête : revenir dessus est immédiat. Le public ne la reçoit que si elle est à l'antenne.
    const besoin = () => this.state.prev === 'Caméra' || (this.state.direct && (this.state.camera || !!this.state.flux)) || enCoulisses();
    if (!besoin()) {
      this.emission.montrer(null);
      if (this.state.flux) {
        this.state.flux.getTracks().forEach((t) => t.stop());
        this.setState({ flux: null });
      }
      return;
    }
    const s = this.state;
    if ((!s.flux || this.sens !== s.avantCam) && !this.camOuvre) {
      this.camOuvre = true;
      const sens = s.avantCam;
      // Le téléphone n'ouvre qu'une caméra à la fois : on ferme l'ancienne d'abord.
      s.flux?.getTracks().forEach((t) => t.stop());
      try {
        const flux = await ouvrirCamera(sens);
        this.sens = sens;
        this.camOuvre = false;
        if (this.parti) return flux.getTracks().forEach((t) => t.stop());
        this.setState({ flux });
        return this.suivreCamera();
      } catch (e) {
        this.camOuvre = false;
        return this.setState({ flux: null, camera: false, scene: null, prev: 'Clip', avis: e.message });
      }
    }
    if (this.camOuvre) return;
    this.emission.montrer((s.camera && s.direct && s.video && !s.ecran) || enCoulisses() ? s.flux.getVideoTracks()[0] : null);
  }
  // ---- Messages du public
  async releverMessages(force) {
    const s = this.state, ouvert = ['Messages', 'Invités'].includes(s.tel ? s.vue : s.bas);
    if (!s.pret || s.occupee || document.hidden && !s.direct || this.releve || !(force || s.direct || s.sondage || ouvert)) return;
    this.releve = true;
    try {
      const d = await api('/api/antenne/messages');
      if (this.parti) return;
      this.setState({ msgs: d.messages, msgAbsent: !!d.absent, reactions: d.reactions || {}, votes: d.votes || [], demandes: d.demandes || [] });
      this.voirMessages();
    } catch { /* prochain passage dans quatre secondes */ } finally { this.releve = false; }
  }
  // Ce qui est sous les yeux de l'animateur n'est plus « nouveau ».
  voirMessages() {
    const s = this.state, dernier = Math.max(0, ...s.msgs.map((m) => m.cree));
    if ((s.tel ? s.vue === 'Messages' : s.bas === 'Messages') && dernier > s.msgVus) this.setState({ msgVus: dernier });
  }
  agirMessage(action, id) {
    return api('/api/antenne/messages', 'POST', { action, id }).then(() => this.releverMessages(true)).catch((e) => this.setState({ avis: e.message }));
  }
  ecouterMessage(id) {
    this.sonMsg?.pause();
    this.sonMsg = null;
    if (!id || this.state.msgEcoute === id) return this.setState({ msgEcoute: null });
    this.finEcoute();
    const a = (this.sonMsg = new Audio('/api/antenne/messages/' + id)), fin = () => this.sonMsg === a && ((this.sonMsg = null), this.setState({ msgEcoute: null }));
    a.volume = Math.max(0.05, this.state.volPre / 100);
    a.onended = fin;
    a.onerror = () => { fin(); this.setState({ avis: 'Ce vocal ne se charge pas. Réessaie.' }); };
    this.setState({ msgEcoute: id });
    a.play().catch(() => {});
  }
  passerVocal(m) {
    if (this.state.vocal?.id === m.id) return this.setState({ vocal: null });
    if (this.state.msgEcoute) this.ecouterMessage(null);
    // Un court délai : tous les téléphones ont le temps de charger le vocal et partent ensemble.
    this.setState({ vocal: { id: m.id, nom: m.nom, de: Math.round(this.maintenant() + 2500), duree: m.duree } });
    this.agirMessage('passe', m.id);
  }
  valsMessages() {
    const s = this.state, set = (x) => this.setState(x);
    const v = vocalEnCours({ vocal: s.vocal, direct: s.direct }, this.maintenant());
    const enAudio = nomsEnAudio({ direct: s.direct, montage: s.montage, invites: s.plateau }, s.camera && s.video && !s.ecran ? 'Caméra' : '');
    return {
      absent: s.msgAbsent, ouverts: s.recevoir, direct: s.direct, reactions: s.reactions, sondage: s.sondage, votes: s.votes,
      vocal: v && v.x >= 0 ? `Vocal de ${v.nom}` : (enAudio && `En audio : ${enAudio}`) || null,
      nouveaux: s.msgs.filter((m) => m.cree > s.msgVus && m.etat === 'nouveau').length,
      basculer: () => set({ recevoir: !s.recevoir }),
      vider: () => window.confirm('Effacer tous les messages du public ?') && this.agirMessage('vider'),
      lancer: (question, choix) => { set({ votes: [], sondage: { id: crypto.randomUUID(), question, choix, ouvert: true, image: false } }); },
      majSondage: (x) => set({ sondage: { ...s.sondage, ...x } }),
      finSondage: () => set({ sondage: null, votes: [] }),
      liste: s.msgs.map((m) => {
        const vocal = m.sorte === 'vocal', antenne = vocal ? s.vocal?.id === m.id : s.defile === texteImage(m);
        return {
          ...m, antenne, enEcoute: s.msgEcoute === m.id,
          possible: antenne || (s.direct && !(vocal && s.vocal)),
          reste: !v || !antenne ? '' : v.x < 0 ? `Dans ${Math.ceil(-v.x)} s.` : `Encore ${Math.ceil(v.duree - v.x)} s.`,
          ecouter: () => this.ecouterMessage(m.id),
          passer: () => {
            if (vocal) return this.passerVocal(m);
            if (antenne) return set({ defile: '' });
            set({ defile: texteImage(m) });
            this.agirMessage('passe', m.id);
          },
          effacer: () => { if (antenne) set(vocal ? { vocal: null } : { defile: '' }); if (s.msgEcoute === m.id) this.ecouterMessage(null); this.agirMessage('effacer', m.id); },
          bloquer: () => window.confirm(`Bloquer ${m.nom} ? Ses messages sont effacés et les prochains n’arriveront plus pendant 30 jours.`) && this.agirMessage('bloquer', m.id),
        };
      }),
    };
  }
  // Le son de l'antenne dans la régie. Il part avec « Lire », sauf si l'animateur l'a coupé lui-même.
  ouvrirRetour() {
    if (this.state.monitor) return;
    this.lecteur.demarrer();
    this.setState({ monitor: true });
  }
  enInterne(travail) {
    const avant = this.interne;
    this.interne = true;
    try {
      travail();
    } finally {
      this.interne = avant;
    }
  }

  versProgramme() {
    const s = this.state,
      titres = [s.cours, ...s.file].filter((t) => !t.vide);
    return {
      ...programmeVide(),
      titres: titres.map((t) => ({
        uid: t.id,
        id: t.media,
        mime: t.mime,
        total: t.total,
        coupes: t.coupes || [],
        bips: t.bips || [],
        tr: t.tr,
        garder: t.sel !== false,
        tours: t.tours || 0,
      })),
      debut: s.cours.vide ? 0 : Math.round(this.debut),
      pause: s.lecture ? 0 : Math.round(this.pause),
      boucle: s.boucle,
      melange: s.alea,
      trDef: s.trDef,
      jingles: s.jingles.map((j) => ({ id: j.id, nom: j.nom, total: j.total })),
      musique: s.v[1],
      volBip: s.volBip,
      direct: s.direct,
      camera: s.camera,
      video: s.video,
      parle: s.parle,
      bande: s.bAnt,
      ecran: s.ecran,
      montage: s.montage,
      defile: s.defile,
      invites: s.plateau,
      logo: s.logo,
      mention: s.mention,
      messages: s.recevoir,
      monter: s.monter,
      vocal: s.vocal,
      sondage: s.sondage,
    };
  }

  titreDe(m, plus = {}) {
    const t = {
      id: plus.uid || crypto.randomUUID(),
      media: m.id,
      nom: m.nom,
      artiste: m.artiste,
      mime: m.mime,
      total: m.total,
      ondes: m.ondes,
      url: adresse(m.id),
      video: m.mime.startsWith('video/'),
      coupes: plus.coupes || [],
      bips: plus.bips || [],
      tr: plus.tr,
      sel: plus.garder !== false,
      tours: plus.tours || 0,
    };
    t.sec = Math.max(1, Math.round(this.gardes(t.total, t.coupes).reduce((n, g) => n + g.b - g.a, 0)));
    t.info = (m.artiste ? m.artiste + ', ' : '') + this.format(t.sec);
    return t;
  }

  // Les scènes déjà enregistrées reçoivent les nouvelles, une seule fois.
  nouvellesScenes(anciennes, version = 1) {
    const ids = [...(version < 2 ? ['texte', 'duo', 'invite'] : []), 'incrust', 'reaction'];
    const neuves = this.state.scenes.filter((x) => ids.includes(x.id));
    const gardees = anciennes.filter((x) => !ids.includes(x.id));
    const rang = gardees.findIndex((x) => x.id === 'animateur') + 1;
    return [...gardees.slice(0, rang), ...neuves, ...gardees.slice(rang)].slice(0, 24);
  }

  async charger(silencieux) {
    const depart = Date.now();
    try {
      const d = await api('/api/antenne/regie?appareil=' + this.appareil);
      this.decalage = d.maintenant - (depart + Date.now()) / 2;
      this.revision = d.revision;
      const par = new Map(d.bibliotheque.map((m) => [m.id, m])),
        prog = d.programme;
      const titres = prog.titres.filter((t) => par.has(t.id)).map((t) => this.titreDe(par.get(t.id), t));
      this.debut = prog.debut;
      this.pause = prog.pause;
      const { micro, invitation, versionScenes, scenes, sAnt, listeB, bs, volPre, volDir } = d.reglages;
      this.enInterne(() =>
        this.setState({
          pret: true,
          panne: '',
          occupee: d.occupee,
          auditeurs: d.auditeurs,
          biblio: d.bibliotheque,
          jingles: jinglesDe(d.bibliotheque),
          cours: titres[0] || RIEN,
          file: titres.slice(1),
          lecture: !!titres.length && !!prog.debut && !prog.pause,
          pos: 0,
          jr: null,
          boucle: prog.boucle,
          alea: prog.melange,
          trDef: prog.trDef,
          v: [micro ?? 100, prog.musique, 100],
          volBip: prog.volBip,
          direct: prog.direct,
          camera: prog.camera,
          video: prog.video,
          bAnt: prog.bande,
          ecran: prog.ecran || null,
          montage: prog.montage || null,
          defile: prog.defile || '',
          invitation: invitation || '',
          logo: prog.logo,
          mention: prog.mention,
          recevoir: prog.messages !== false,
          monter: prog.monter !== false,
          vocal: prog.vocal || null,
          sondage: prog.sondage || null,
          ...(silencieux ? { edit: null, pre: null, trOuv: null } : {}),
          ...(listeB ? { listeB } : {}),
          ...(scenes ? { scenes: versionScenes >= 3 ? scenes : this.nouvellesScenes(scenes, versionScenes), sAnt: sAnt ?? null } : {}),
          ...(bs !== undefined ? { bs } : {}),
          ...(volPre !== undefined ? { volPre } : {}),
          ...(volDir !== undefined ? { volDir } : {}),
        }),
      );
      this.horloge();
      // Direct resté ouvert par une page fermée ou un autre appareil : il ne continue pas sans animateur.
      if (!d.occupee && prog.direct && !this.emission.ouverte && !this.emission.enCours) this.rendre();
      if (!d.occupee) this.signeDeVie();
    } catch (e) {
      this.setState({ panne: e.message || 'La régie ne répond pas.' });
    }
  }

  // Attend la fin d'un glissement, regroupe les petits changements, puis envoie.
  publier() {
    if (this.state.occupee) return;
    this.aPublier = true;
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.envoyer(), 350);
  }
  async envoyer() {
    if (this.enCours || this.state.trim || this.state.drag) {
      this.minuteur = setTimeout(() => this.envoyer(), 200);
      return;
    }
    this.enCours = true;
    this.aPublier = false;
    const s = this.state;
    try {
      const r = await fetch('/api/antenne/regie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enregistrer',
          appareil: this.appareil,
          revision: this.revision,
          programme: this.versProgramme(),
          reglages: {
            versionScenes: 3,
            invitation: s.invitation,
            coulisses: s.coulisses,
            micro: s.v[0],
            scenes: s.scenes,
            sAnt: s.sAnt,
            listeB: s.listeB,
            bs: s.bs,
            volPre: s.volPre,
            volDir: s.volDir,
          },
        }),
      });
      const d = await r.json();
      if (r.ok) {
        this.revision = d.revision;
        this.emission.prevenir();
        if (this.avisEnvoi) this.setState({ avis: '' });
        this.avisEnvoi = false;
      } else if (r.status === 423) this.setState({ occupee: true });
      else if (r.status === 409) {
        await this.charger(true);
        this.setState({ avis: 'Le programme avait changé ailleurs : la régie a été remise à jour. Refais ta dernière action.' });
      } else {
        this.avisEnvoi = true;
        this.setState({ avis: d.error || 'Ton changement n’a pas été enregistré.' });
      }
    } catch {
      this.avisEnvoi = true;
      this.setState({ avis: 'Connexion perdue. Je réessaie, garde cette page ouverte.' });
      this.aPublier = true;
      clearTimeout(this.minuteur);
      this.minuteur = setTimeout(() => this.envoyer(), 3000);
    } finally {
      this.enCours = false;
    }
  }
  async signeDeVie(prendre) {
    if (!this.state.pret) return;
    try {
      const d = await api('/api/antenne/regie', 'POST', { action: 'presence', appareil: this.appareil, prendre: !!prendre });
      if (prendre) return this.charger(true);
      if (d.occupee !== this.state.occupee || d.auditeurs !== this.state.auditeurs) this.setState({ occupee: d.occupee, auditeurs: d.auditeurs });
      if (d.revision > this.revision && !this.aPublier && !this.enCours) this.charger(true);
    } catch {
      /* L'envoi suivant signalera la panne. */
    }
  }

  // Suit la musique : même calcul que chez les auditeurs.
  horloge() {
    const s = this.state;
    if (s.vocal && this.maintenant() > s.vocal.de + s.vocal.duree * 1000 + 300) this.setState({ vocal: null });
    if (!s.pret || s.cours.vide || !this.debut || s.trim) return;
    const ici = situer(this.versProgramme(), this.maintenant());
    this.enInterne(() => {
      if (!ici) {
        this.debut = 0;
        this.pause = 0;
        return this.setState({ lecture: false, pos: 0, jr: null });
      }
      const [un] = ici.titres,
        jr = ici.jingle ? { nom: ici.jingle.nom, reste: Math.ceil(ici.jingle.total - ici.jingle.pos) } : null,
        pos = Math.floor(ici.pos);
      if (un.uid !== s.cours.id || un.tours !== (s.cours.tours || 0)) {
        const par = new Map([s.cours, ...s.file].map((t) => [t.id, t])),
          liste = ici.titres.map((t) => ({ ...par.get(t.uid), tours: t.tours }));
        this.debut = ici.debut;
        return this.setState({ cours: liste[0], file: liste.slice(1), passes: [...s.passes, s.cours].slice(-20), pos, jr });
      }
      if (ici.debut !== this.debut && s.boucle === 2) this.debut = ici.debut;
      if (pos !== s.pos || jr?.reste !== s.jr?.reste) this.setState({ pos, jr });
    });
  }
  trDe(t) {
    return (t && t.tr) || this.state.trDef;
  }
  jingleDe(x) {
    return this.state.jingles.find((j) => j.id === x.id) || null;
  }
  fonduDe(t) {
    const x = this.trDe(t);
    return x.type === 'Fondu' ? Math.min(x.sec, Math.floor(t.sec / 3)) : 0;
  }
  ecart(t) {
    const x = this.trDe(t);
    return x.type === 'Jingle' ? this.jingleDe(x)?.sec || 0 : -this.fonduDe(t);
  }
  trPoser(x) {
    this.finTr();
    const s = this.state,
      id = s.trOuv,
      m = (t) => (t.id === id ? { ...t, tr: x } : t);
    this.setState({ cours: m(s.cours), file: s.file.map(m), trFait: false, trVide: false });
  }
  finTr() {
    clearInterval(this.trTic);
    this.trTic = 0;
    (this.trSons || []).forEach((a) => {
      a.pause();
      a.removeAttribute('src');
    });
    this.trSons = [];
    if (this.state.trLit) this.setState({ trLit: false });
  }
  // Fait entendre la fin du premier titre, la transition, puis le début du suivant.
  ecouterTr(A, B) {
    if (this.trTic) return this.finTr();
    this.finEcoute();
    const x = this.trDe(A),
      f = this.fonduDe(A),
      j = x.type === 'Jingle' ? this.jingleDe(x) : null,
      av = 4,
      debB = av + (j ? j.total : 0),
      fin = debB + f + 4;
    const finA = this.gardes(A.total, A.coupes || []).pop().b,
      borne = (n) => Math.max(0, Math.min(1, n));
    const plan = [
      { url: A.url, de: Math.max(0, finA - av - f), d0: 0, d1: av + f, env: (q) => (f ? borne(1 - (q - av) / f) : 1) },
      { url: B.url, de: this.temps(B, 0), d0: debB, d1: fin, env: (q) => (f ? borne((q - av) / f) : 1) },
      ...(j ? [{ url: j.url, de: 0, d0: av, d1: debB, env: () => 1 }] : []),
    ];
    this.trSons = plan.map((k) => {
      k.a = new Audio(k.url);
      k.a.preload = 'auto';
      k.a.currentTime = k.de;
      k.a.muted = true;
      k.a
        .play()
        ?.then(() => {
          if (!k.parti) k.a.pause();
        })
        .catch(() => {});
      return k.a;
    });
    this.setState({ trLit: true });
    // On attend que les fichiers soient prêts pour que la transition soit fidèle.
    let t0 = 0;
    const demande = Date.now();
    this.trTic = setInterval(() => {
      if (!t0) {
        if (plan.every((k) => k.a.readyState >= 3) || Date.now() - demande > 6000) t0 = Date.now();
        else return;
      }
      const q = (Date.now() - t0) / 1000;
      if (q >= fin) return this.finTr();
      for (const k of plan) {
        if (q >= k.d0 && q < k.d1) {
          k.a.volume = borne((this.state.volPre / 100) * k.env(q));
          if (!k.parti) {
            k.parti = true;
            k.a.muted = false;
            k.a.currentTime = k.de;
            k.a.play()?.catch(() => {});
          }
        } else if (k.parti) k.a.pause();
      }
    }, 50);
  }
  avancer(seul) {
    const s = this.state;
    if (!s.cours || (seul && s.boucle === 2)) return this.setState({ pos: 0 });
    const f = s.file.slice();
    if (s.boucle === 1 && s.cours.sel !== false) f.splice(s.alea && f.length > 1 ? 1 + Math.floor(Math.random() * f.length) : f.length, 0, s.cours);
    if (!f.length) return this.setState({ pos: 0, lecture: false });
    this.setState({ cours: f[0], file: f.slice(1), passes: [...s.passes, s.cours].slice(-20), pos: 0, jr: null });
  }
  format(n) {
    return n >= 60 ? Math.floor(n / 60) + ' min ' + String(n % 60).padStart(2, '0') : n + ' s';
  }
  maj(id, x) {
    const s = this.state,
      m = (t) => (t.id === id ? { ...t, ...x, info: t.info.replace(/, (\d+ min \d+|\d+ s|Ajouté.*)$/, '') + ', ' + this.format(x.sec) } : t);
    const cours = m(s.cours);
    this.setState({ cours, file: s.file.map(m), pos: Math.min(s.pos, cours.sec - 1) });
  }
  fusion(cs) {
    const r = [];
    cs.slice()
      .sort((x, y) => x.a - y.a)
      .forEach((c) => {
        const d = r[r.length - 1];
        if (d && c.a <= d.b) d.b = Math.max(d.b, c.b);
        else r.push({ a: c.a, b: c.b });
      });
    return r;
  }
  gardes(total, cs) {
    const r = [];
    let p = 0;
    this.fusion(cs).forEach((c) => {
      if (c.a > p) r.push({ a: p, b: c.a });
      p = Math.max(p, c.b);
    });
    if (p < total) r.push({ a: p, b: total });
    return r;
  }
  titreEdite() {
    const s = this.state,
      e = s.edit;
    return e && [s.cours, ...s.file].find((x) => x.id === e.id);
  }
  poser(cs, sel) {
    const e = this.state.edit;
    if (!e) return;
    const f = this.fusion(cs),
      sec = Math.round(e.total - f.reduce((n, c) => n + c.b - c.a, 0));
    if (sec < 5) return this.setState({ alerte: true });
    this.maj(e.id, { sec, total: e.total, coupes: f });
    this.setState({ edit: { ...e, sel, curseur: null, dernier: f.length ? { a: e.a, b: e.b } : null }, alerte: false });
  }
  poserBips(bips, sel) {
    const e = this.state.edit,
      t = this.titreEdite();
    if (!t) return;
    this.maj(e.id, { sec: t.sec, total: e.total, bips: this.fusion(bips) });
    this.setState({ edit: { ...e, sel, curseur: null, dernier: bips.length ? { a: e.a, b: e.b } : null }, alerte: false });
  }
  son(oui) {
    try {
      if (oui && !this.osc) {
        const c = (this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)());
        c.resume();
        this.osc = c.createOscillator();
        this.gainBip = c.createGain();
        this.osc.frequency.value = 1000;
        this.gainBip.gain.value = ((0.3 * this.state.volBip) / 100) * (this.casque ? this.state.volPre / 70 : 1);
        this.osc.connect(this.gainBip);
        this.gainBip.connect(c.destination);
        this.osc.start();
      } else if (!oui && this.osc) {
        this.osc.stop();
        this.osc = null;
      }
    } catch (x) {
      this.osc = null;
    }
  }
  testerBip() {
    clearTimeout(this.finBip);
    this.son(false);
    this.son(true);
    this.finBip = setTimeout(() => this.son(false), 700);
  }
  ondeBas(e) {
    const d = this.state.edit;
    if (!d || e.button) return;
    const q = e.currentTarget.getBoundingClientRect(),
      t = (x) => Math.round(Math.max(0, Math.min(1, (x - q.left) / q.width)) * d.total * 10) / 10,
      x = t(e.clientX);
    const px = (v) => q.left + (v / d.total) * q.width,
      da = Math.abs(e.clientX - px(d.a)),
      db = Math.abs(e.clientX - px(d.b)),
      z = Math.min(24, q.width * 0.06);
    let m = 'neuf';
    if (d.sel) {
      if (Math.min(da, db) <= z) m = da < db || (da === db && e.clientX < px(d.a)) ? 'a' : 'b';
      else if (x > d.a && x < d.b) m = 'tout';
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (y) {}
    this.o = { m, t, x, cx: e.clientX, avant: d, bouge: false };
  }
  ondeBouge(e) {
    const o = this.o;
    if (!o) return;
    if (!o.bouge && Math.abs(e.clientX - o.cx) < 5) return;
    o.bouge = true;
    const x = o.t(e.clientX),
      d = o.avant;
    let a = d.a,
      b = d.b;
    if (o.m === 'neuf') {
      a = Math.min(o.x, x);
      b = Math.max(o.x, x);
    } else if (o.m === 'tout') {
      const k = Math.max(-d.a, Math.min(d.total - d.b, x - o.x));
      a = d.a + k;
      b = d.b + k;
    } else {
      const fixe = o.m === 'a' ? d.b : d.a;
      a = Math.min(fixe, x);
      b = Math.max(fixe, x);
    }
    if (b - a < 0.2) {
      b = Math.min(d.total, a + 0.2);
      a = b - 0.2;
    }
    const f = (v) => Math.round(v * 10) / 10;
    this.setState({ alerte: false, edit: { ...d, a: f(a), b: f(b), sel: true, curseur: null } });
  }
  ondeHaut(ok) {
    const o = this.o;
    this.o = null;
    if (!o) return;
    if (!ok) return this.setState({ edit: o.avant });
    if (o.bouge) return;
    const d = o.avant;
    if (d.sel) return this.setState({ alerte: false, edit: { ...d, sel: false, curseur: null } });
    const l = Math.round(d.total * 0.15),
      a = Math.min(o.x, d.total - l);
    this.setState({ alerte: false, edit: { ...d, a, b: Math.round((a + l) * 10) / 10, sel: true, curseur: o.x } });
  }
  bouger(k, d) {
    const e = this.state.edit;
    if (!e) return;
    const v = Math.round((e[k] + d) * 10) / 10;
    this.setState({ edit: { ...e, curseur: null, [k]: k === 'a' ? Math.max(0, Math.min(v, e.b - 0.2)) : Math.min(e.total, Math.max(v, e.a + 0.2)) } });
  }
  dixieme(x) {
    const n = Math.round(x * 10);
    return this.duree(Math.floor(n / 10)) + ',' + (n % 10);
  }
  zone(total, cs) {
    const g = this.gardes(total, cs).reduce((m, x) => (x.b - x.a > m.b - m.a ? x : m)),
      l = g.b - g.a;
    return { a: Math.round(g.a + l * 0.4), b: Math.round(g.a + l * 0.6) };
  }
  ouvrir(id) {
    const s = this.state,
      t = [s.cours, ...s.file].find((x) => x.id === id);
    if (!t) return;
    if (t.vide) return this.setState({ ajout: true, trOuv: null });
    const total = t.total || t.sec,
      cs = t.coupes || [];
    this.setState({
      edit: { id, total, ...this.zone(total, [...cs, ...(t.bips || [])]), sel: false },
      alerte: false,
      ajout: false,
      trOuv: null,
      prev: 'Clip',
      pre: null,
      posPre: null,
    });
  }
  rogner(debut) {
    const e = this.state.edit,
      t = this.titreEdite();
    if (!t) return;
    const cs = t.coupes || [],
      g = this.gardes(e.total, cs);
    this.poser([...cs, debut ? { a: 0, b: Math.min(e.total, g[0].a + 10) } : { a: Math.max(0, g[g.length - 1].b - 10), b: e.total }], e.sel);
  }
  titrePre() {
    const s = this.state,
      p = s.pre,
      f = p && [s.cours, ...s.file].find((t) => t.id === p.id);
    return f || (p && p.bib ? p : this.titreEdite() || s.cours);
  }
  arretPre() {
    const s = this.state;
    return s.posPre && s.posPre.id === this.titrePre().id ? s.posPre.x : null;
  }
  lieuPre() {
    const s = this.state,
      t = this.titrePre(),
      x = this.arretPre();
    return s.tete !== null ? s.tete : x !== null ? x : t.id === s.cours.id ? this.temps(t, s.pos) : this.temps(t, 0);
  }
  // Lit des passages d'un fichier au casque ; la tête de lecture suit le son réel.
  casqueLire(t, parts, encore, fin) {
    const a = (this.audio ||= new Audio());
    let i = 0;
    a.preload = 'auto';
    if (this.audioUrl !== t.url) {
      a.src = t.url;
      this.audioUrl = t.url;
    }
    a.currentTime = parts[0].a;
    a.volume = this.state.volPre / 100;
    a.play()?.catch((e) => {
      if (e.name !== 'AbortError') {
        this.finEcoute();
        this.setState({ avis: 'Impossible de lire « ' + t.nom + ' ».' });
      }
    });
    this.setState({ tete: parts[0].a });
    this.casque = setInterval(() => {
      if (!encore()) return this.finEcoute();
      a.volume = this.state.volPre / 100;
      if (a.seeking || a.readyState < 2) return;
      let x = a.currentTime;
      if (x >= parts[i].b - 0.03 || a.ended) {
        if (++i >= parts.length) return fin();
        x = a.currentTime = parts[i].a;
        if (a.paused) a.play()?.catch(() => {});
      }
      const bip = (t.bips || []).some((c) => x >= c.a && x <= c.b);
      a.muted = bip;
      this.son(bip);
      this.setState({ tete: Math.max(parts[i].a, x) });
    }, 50);
  }
  taire() {
    this.audio?.pause();
  }
  preLire() {
    if (this.casque) {
      const x = this.lieuPre(),
        id = this.titrePre().id;
      this.finEcoute();
      return this.setState({ posPre: { id, x } });
    }
    const t = this.titrePre(),
      total = t.total || t.sec;
    let x = this.lieuPre();
    if (x >= total - 0.5) x = 0;
    this.lancerPre(t, x);
  }
  lancerPre(t, x) {
    const parts = this.gardes(t.total, t.coupes || [])
      .map((g) => ({ a: Math.max(g.a, x), b: g.b }))
      .filter((g) => g.b > g.a);
    if (!parts.length || !t.url) return;
    this.setState({ posPre: null });
    this.casqueLire(
      t,
      parts,
      () => this.titrePre().id === t.id,
      () => {
        this.finEcoute();
        this.setState({ posPre: { id: t.id, x: this.temps(t, 0) } });
      },
    );
  }
  preAller(x) {
    const t = this.titrePre(),
      lit = !!this.casque;
    if (lit) this.finEcoute();
    if (lit) this.lancerPre(t, x);
    else this.setState({ posPre: { id: t.id, x } });
  }
  depart(x) {
    const t = this.titrePre();
    if (t.id === this.state.cours.id) return;
    const total = t.total || t.sec,
      cs = t.coupes || [],
      fin = this.gardes(total, cs).pop().b;
    x = Math.round(Math.max(0, Math.min(fin - 5, x)));
    const y = this.fusion([...cs.filter((c) => c.a > 0 && c.b > x), { a: 0, b: x }].filter((c) => c.b > c.a)),
      sec = Math.round(total - y.reduce((k, c) => k + c.b - c.a, 0));
    if (sec < 5) return this.setState({ dep: null });
    if (t.bib) this.setState({ pre: { ...t, sec, total, coupes: y } });
    else this.maj(t.id, { sec, total, coupes: y });
    this.setState({ dep: null });
    if (!this.casque) this.setState({ posPre: { id: t.id, x } });
  }
  depValider() {
    const d = this.state.dep;
    if (d === null) return;
    const m = d.trim().match(/^(?:(\d+)\s*[:.,hm ]\s*)?(\d+)\s*s?$/i);
    if (m) this.depart((+m[1] || 0) * 60 + +m[2]);
    else this.setState({ dep: null });
  }
  preRang(t) {
    const s = this.state;
    if (this.casque && this.titrePre().id === t.id) return this.preLire();
    if (this.casque) this.finEcoute();
    this.setState({ pre: t, prev: 'Clip', posPre: null });
    this.lancerPre(t, this.temps(t, 0));
  }
  finEcoute() {
    if (this.trTic) this.finTr();
    this.taire();
    clearInterval(this.casque);
    this.casque = 0;
    this.son(false);
    this.setState({ tete: null });
  }
  ecouter() {
    if (this.casque) return this.finEcoute();
    const e = this.state.edit,
      t = this.titreEdite();
    if (!t) return;
    const cs = t.coupes || [];
    let parts = this.gardes(e.total, e.sel ? [...cs, e] : cs);
    const w = e.sel ? e : e.dernier,
      ici = e.curseur != null;
    if (ici)
      parts = this.gardes(e.total, cs)
        .map((g) => ({ a: Math.max(g.a, e.curseur), b: g.b }))
        .filter((g) => g.b > g.a);
    else if (w) parts = parts.map((g) => ({ a: Math.max(g.a, w.a - 5), b: Math.min(g.b, w.b + 5) })).filter((g) => g.b > g.a);
    if (!parts.length) return;
    this.setState({ pre: null, posPre: null });
    this.casqueLire(
      t,
      parts,
      () => this.state.edit === e && !this.state.pre,
      () => this.finEcoute(),
    );
  }
  placer(id, rang) {
    const f = this.state.file.slice(),
      i = f.findIndex((t) => t.id === id);
    if (i < 0) return;
    const [t] = f.splice(i, 1);
    f.splice(rang > i ? rang - 1 : rang, 0, t);
    this.setState({ file: f });
  }
  defiler(e, k) {
    let p = e.currentTarget,
      q = null;
    while (!q && (p = p.parentElement)) q = p.querySelector('[aria-label="Timeline des titres"]');
    if (q) q.scrollBy({ left: k * q.clientWidth * 0.8, behavior: 'smooth' });
  }
  bout() {
    setTimeout(() => {
      const q = this.piste;
      if (q) q.scrollLeft = q.scrollWidth;
    }, 60);
  }
  ajouter(m) {
    const s = this.state,
      q = s.pre,
      plus = q && q.id === 'b-' + m.id && q.coupes ? { coupes: q.coupes } : {},
      t = this.titreDe(m, plus);
    this.setState({
      ...(s.cours.vide ? { cours: t, pos: 0, lecture: false } : { file: [...s.file, t] }),
      ajoutes: { ...s.ajoutes, [m.id]: true },
      note: m.nom + ' ajouté à la fin de la timeline',
    });
    this.bout();
  }
  // Envoie les fichiers dans la bibliothèque, un par un, puis les place dans la timeline.
  async importer(liste, fini) {
    for (const f of Array.from(liste || [])) {
      const nom = f.name
        .replace(/\.[^.]+$/, '')
        .replace(/_+/g, ' ')
        .trim();
      const dire = (note) => this.setState({ note, envoi: note });
      try {
        const mime = fileMime(f);
        dire('Lecture de ' + nom + '…');
        const duration = await dureeFichier(f);
        dire('Envoi de ' + nom + '…');
        const { id } = await uploadRadioFile(f, { purpose: 'track', title: nom.slice(0, 180), mime, duration });
        if (fini) await api('/api/antenne/titres', 'PATCH', { id, nom: nom.slice(0, 120), artiste: '', sorte: 'jingle' });
        // La forme d'onde est un plus : si l'appareil ne sait pas la calculer, le titre reste utilisable.
        try {
          await api('/api/afoluku-radio/tracks/' + id + '/waveform', 'PUT', { peaks: await analyzeWaveform(f, duration) });
        } catch {
          /* sans onde */
        }
        const { bibliotheque } = await api('/api/antenne/regie?appareil=' + this.appareil);
        this.setState({ biblio: bibliotheque, jingles: jinglesDe(bibliotheque), envoi: '', note: nom + ' est dans ta bibliothèque' });
        const media = bibliotheque.find((m) => m.id === id);
        if (fini) fini(media);
        else this.ajouter(media);
      } catch (e) {
        this.setState({ envoi: '', note: nom + ' : ' + (e.message || 'import impossible.') });
      }
    }
  }
  supprimer(id) {
    const s = this.state,
      i = s.file.findIndex((t) => t.id === id);
    if (i < 0) return;
    this.finEcoute();
    clearTimeout(this.oubli);
    this.setState({ file: s.file.filter((t) => t.id !== id), supprime: { t: s.file[i], i }, edit: null, alerte: false });
    this.oubli = setTimeout(() => this.setState({ supprime: null }), 10000);
  }
  remettre() {
    const s = this.state,
      x = s.supprime;
    if (!x) return;
    clearTimeout(this.oubli);
    const f = s.file.slice();
    f.splice(x.i, 0, x.t);
    this.setState({ file: f, supprime: null });
  }
  prise(e, id, i) {
    if (e.button) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (x) {}
    const s = this.state,
      t = i ? s.file.find((x) => x.id === id) : s.cours,
      q = e.currentTarget.getBoundingClientRect(),
      w = e.currentTarget.offsetWidth,
      z = q.width / w || 1,
      x = (e.clientX - q.left) / z,
      m = Math.min(s.tel ? 12 : 16, w * 0.3);
    const bord = i && x <= m ? 'a' : x >= w - m ? 'b' : '';
    const tot = [s.cours, ...s.file].reduce((n, y) => n + y.sec, 0);
    this.g = {
      id,
      i,
      bord,
      t,
      z,
      k: e.currentTarget.parentElement.offsetWidth / tot,
      tot,
      x: e.clientX,
      bouge: false,
      rects: Array.from(e.currentTarget.parentElement.children).map((c) => c.getBoundingClientRect()),
      w,
    };
  }
  glisse(e) {
    const g = this.g;
    if (g && g.bord) return this.tirer(e);
    if (!g || !g.i) return;
    const dx = e.clientX - g.x;
    if (!g.bouge && Math.abs(dx) < 7) return;
    g.bouge = true;
    let r = 0;
    for (let k = 1; k < g.rects.length; k++) if (e.clientX > g.rects[k].left + g.rects[k].width / 2) r = k;
    g.rang = r;
    const z = g.rects[g.i].width / g.w || 1;
    this.setState({ drag: { id: g.id, dx: dx / z, rang: r } });
  }
  tirer(e) {
    const g = this.g,
      dx = (e.clientX - g.x) / g.z;
    if (!g.bouge && Math.abs(dx) < 4) return;
    g.bouge = true;
    const t = g.t,
      total = t.total || t.sec,
      cs = t.coupes || [],
      v = this.gardes(total, cs),
      a = v[0].a,
      b = v[v.length - 1].b,
      d = dx / g.k;
    const milieu = cs.filter((c) => c.a > a && c.b < b);
    const mini = g.i ? 5 : Math.max(5, Math.ceil(this.state.pos) + 5);
    const essai = (x) => {
      const y = this.fusion(
        [
          ...milieu,
          ...(g.bord === 'a'
            ? [
                { a: 0, b: x },
                { a: b, b: total },
              ]
            : [
                { a: 0, b: a },
                { a: x, b: total },
              ]),
        ].filter((c) => c.b > c.a),
      );
      return { coupes: y, sec: Math.round(total - y.reduce((n, c) => n + c.b - c.a, 0)) };
    };
    let x = Math.round(Math.max(0, Math.min(total, (g.bord === 'a' ? a : b) + d))),
      y = essai(x);
    while (y.sec < mini && (g.bord === 'a' ? x > 0 : x < total)) {
      x += g.bord === 'a' ? -1 : 1;
      y = essai(x);
    }
    this.maj(g.id, { sec: y.sec, total, coupes: y.coupes });
    this.setState({ alerte: false, trim: { id: g.id, bord: g.bord, k: g.k, avant: t.sec, tot: g.tot, total } });
  }
  lache(ok) {
    const g = this.g;
    this.g = null;
    if (!g) return;
    if (g.bord && g.bouge) {
      if (!ok) this.maj(g.id, { sec: g.t.sec, total: g.t.total || g.t.sec, coupes: g.t.coupes || [] });
      return this.setState({ trim: null });
    }
    if (g.bouge) {
      if (ok) this.placer(g.id, g.rang);
      this.setState({ drag: null });
    } else if (ok) this.ouvrir(g.id);
  }
  jouer(id, neuf) {
    const s = this.state,
      t = neuf || s.file.find((x) => x.id === id);
    if (!t) return;
    const f = s.file.filter((x) => x.id !== id);
    if (s.boucle === 1 && s.cours.sel !== false && !s.cours.vide) f.push(s.cours);
    this.setState({ cours: t, file: f, passes: s.cours.vide ? s.passes : [...s.passes, s.cours].slice(-20), pos: 0, lecture: true, jr: null });
  }
  melanger() {
    const s = this.state,
      f = s.file.slice();
    if (s.alea) {
      const o = (t) => {
        const i = s.ordre.indexOf(t.id);
        return i < 0 ? 999 : i;
      };
      return this.setState({ alea: false, file: f.sort((a, b) => o(a) - o(b)) });
    }
    for (let i = f.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [f[i], f[j]] = [f[j], f[i]];
    }
    if (f.length > 1 && f.every((t, i) => t.id === s.file[i].id)) f.push(f.shift());
    this.setState({ alea: true, ordre: [s.cours, ...s.file].map((t) => t.id), file: f });
  }
  reculer() {
    const s = this.state;
    if (s.pos > 3 || !s.passes.length) return this.setState({ pos: 0 });
    const p = s.passes[s.passes.length - 1];
    this.setState({ cours: p, passes: s.passes.slice(0, -1), pos: 0, file: [s.cours, ...s.file.filter((t) => t.id !== p.id)] });
  }
  componentWillUnmount() {
    if (this.aPublier) this.envoyer();
    this.finEcoute();
    this.finTr();
    this.lecteur?.detruire();
    this.parti = true;
    clearInterval(this.chrono);
    this.enregistreur?.arreter();
    this.state.recs.forEach((r) => [r.video, r.audio].forEach((u) => URL.revokeObjectURL(u)));
    this.emission?.fermer();
    this.state.flux?.getTracks().forEach((t) => t.stop());
    this.veille?.release();
    [this.attente, this.retour].forEach(clearTimeout);
    removeEventListener('keydown', this.espace);
    removeEventListener('keyup', this.espace);
    removeEventListener('blur', this.lacheTout);
    cancelAnimationFrame(this.image);
    [this.tic, this.vie, this.courrier].forEach(clearInterval);
    this.sonMsg?.pause();
    [this.minuteur, this.finBip, this.oubli].forEach(clearTimeout);
    this.largeur?.removeEventListener('change', this.surLargeur);
    removeEventListener('beforeunload', this.avantDepart);
    this.ctx?.close();
  }
  renderVals() {
    const s = this.state,
      set = (x) => this.setState(x),
      msg = this.valsMessages(),
      attend = s.monter ? s.demandes.filter((x) => x.etat === 'attente').length : 0;
    const noir = '#030304',
      blanc = '#FFFFFF',
      jaune = '#FCC817',
      rouge = '#E30613';
    const tous = [s.cours, ...s.file],
      liste = tous,
      total = liste.reduce((a, t) => a + t.sec, 0),
      entier = tous.reduce((a, t, i) => a + t.sec + (i < tous.length - 1 ? this.ecart(t) : 0), 0),
      E = s.edit,
      eT = E && tous.find((t) => t.id === E.id),
      ed = E && eT ? E : null;
    this.prepBarres();
    const clip = s.cours.video !== false,
      P = !s.video ? 'Onde' : s.ecran ? 'Écran' : s.camera && s.direct ? 'Caméra' : clip ? 'Clip' : 'Onde';
    const T = this.titrePre(),
      ici = T.id === s.cours.id,
      clipT = T.video !== false,
      prev = s.prev === 'Clip' && !clipT ? 'Onde' : s.prev;
    const CAMERA = PRET.camera,
      LOGONOIR = '/antenne/logo-noir.png',
      LOGOBLANC = '/antenne/logo-blanc.png';
    // Une scène garde une image, une bande, le logo et la mention. Elle se prépare dans Preview.
    const sc = s.scenes.find((x) => x.id === s.scene && x.source === s.prev) || null;
    const ecrP = s.prev === 'Écran' && sc ? { titre: sc.titre, texte: sc.texte, couleur: sc.couleur } : null;
    const pLogo = sc ? sc.logo : s.logo;
    const teinte = (x) =>
      ({ Noir: { fond: '#030304', encre: '#FCC817', img: LOGOBLANC }, Bleu: { fond: '#0D069B', encre: '#FFFFFF', img: LOGOBLANC } })[x && x.couleur] || {
        fond: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
        encre: '#030304',
        img: LOGONOIR,
      };
    const aideMicro = (clavier) =>
      s.relais === 'connexion'
        ? 'Le micro s’ouvre, attends un instant.'
        : s.direct && !s.arrive
          ? 'Le public se connecte. Attends quelques secondes avant de parler.'
          : s.parle
            ? clavier
              ? 'La musique est baissée. Relâche, ou appuie encore pour couper le micro.'
              : 'Relâche ou appuie pour couper.'
            : clavier
              ? 'Maintiens ce bouton ou la touche espace. Un appui court garde le micro ouvert.'
              : 'Un appui court garde le micro ouvert.';
    const majS = (x, plus) => sc && set({ scenes: s.scenes.map((y) => (y.id === sc.id ? { ...y, ...x } : y)), ...plus });
    const puce = (nom, actif, choisir, non = false) => ({
      nom,
      actif,
      choisir,
      non,
      fond: actif ? blanc : '#3A3B48',
      texte: actif ? noir : non ? '#A9ABBD' : blanc,
    });
    // Montage de la scène : une ou deux caméras, texte à côté, cadres.
    const monNom = s.listeB.find((b) => b.id === 'animateur')?.haut || '';
    const mP =
      sc && prev === 'Caméra' && (sc.montage || (sc.cadre && sc.cadre !== 'Aucun'))
        ? {
            type: sc.montage || 'Seul',
            titre: sc.montage === 'Texte' ? sc.titre : '',
            texte: sc.montage === 'Texte' ? sc.texte : '',
            couleur: sc.couleur,
            nom: monNom,
            cadre: sc.cadre || 'Aucun',
            ...(sc.montage === 'Incrust' ? { grand: sc.grand, petit: sc.petit, coin: sc.coin, taille: sc.taille } : {}),
          }
        : null;
    const dP = (sc?.defile || '').trim();
    const nomDe = (x) => s.nomsInvites[x.id] ?? x.nom;
    // Preview montre exactement qui passera : ceux déjà à l'antenne, sinon tous ceux des coulisses.
    const regleDe = (x) => ({ id: x.id, nom: nomDe(x), micro: !s.microsCoupes[x.id], volume: 100, ...(x.audio ? { audio: true } : {}) });
    const plateauP = veutInvite(mP) && !s.plateau.length ? s.invites.slice(0, INVITES_MAX).map(regleDe) : s.plateau;
    const sansInvite = veutInvite(mP) && !plateauP.length;
    const avecClip = veutClip(mP);
    const fluxDe = (x) => (x?.image ? this.fluxInvite(x.image) : null);
    const pareil =
      JSON.stringify(mP) === JSON.stringify(s.montage) &&
      dP === s.defile &&
      (prev === 'Écran'
        ? P === prev && !!ecrP && ['titre', 'texte', 'couleur'].every((k) => ecrP[k] === s.ecran[k])
        : prev === P && ((prev === 'Caméra' && !avecClip) || ici)) &&
      (!sc ||
        prev === 'Onde' ||
        (sc.logo === s.logo &&
          sc.mention === s.mention &&
          (prev !== 'Caméra' || (s.bAnt ? s.bAnt.id : null) === (sc.bande && s.listeB.some((b) => b.id === sc.bande && b.haut.trim()) ? sc.bande : null))));
    const vuesDe = (liste) =>
      liste.map((x) => {
        const la = s.invites.find((y) => y.id === x.id);
        return { id: x.id, nom: x.nom, audio: x.audio, flux: fluxDe(la) };
      });
    const pInvites = sansInvite ? [{ id: 'attendu', nom: 'Invité', flux: null, vide: 'Ton invité' }] : vuesDe(plateauP),
      aInvites = vuesDe(s.plateau);
    const boite = (m, invites, aClip, defile, bande) => {
      const k = placeClip(m, { ids: invites.map((x) => x.id), clip: aClip, defile: !!defile, bande: !!bande });
      return k && { ...k, style: { ...k.style, zIndex: k.petit ? undefined : -1 } };
    };
    const lit = s.tete !== null,
      rang = (t) => {
        const l = lit && T.id === t.id;
        return {
          ecouter: () => this.preRang(t),
          lit: l,
          casque: l ? 'M8 5V19M16 5V19' : 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z',
          aideCasque: (l ? 'Mettre en pause ' : 'Préécouter ') + t.nom,
        };
      };
    const icones = {
        Fondu: 'M3 6C12 6 12 18 21 18M3 18C12 18 12 6 21 6',
        Coupe: 'M12 4V20M6 9V15M18 9V15',
        Jingle: 'M9 18V6L19 4V16M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0M19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0',
      },
      nomTr = (x) =>
        x.type === 'Fondu' ? 'fondu de ' + x.sec + ' secondes' : x.type === 'Coupe' ? 'coupe sèche' : 'jingle ' + (this.jingleDe(x)?.nom || 'supprimé');
    const iA = tous.findIndex((t) => t.id === s.trOuv),
      A = iA >= 0 && iA < tous.length - 1 ? tous[iA] : null,
      Bt = A ? tous[iA + 1] : null,
      xT = A ? this.trDe(A) : s.trDef;
    const bB = s.listeB.find((b) => b.id === s.bs) || null,
      emi = s.listeB.find((b) => b.id === 'titre').haut,
      bAEmi = !!bB && (bB.id === 'animateur' || bB.id === 'invite'),
      bP = bB && bB.haut.trim() ? { id: bB.id, haut: bB.haut, bas: bB.bas, emi: bAEmi ? emi.trim() : '' } : null,
      bMeme = !!bP && !!s.bAnt && ['id', 'haut', 'bas', 'emi'].every((k) => bP[k] === s.bAnt[k]);
    const pPlace = prev === 'Caméra' ? boite(mP, pInvites, clipT, dP, bP) : null,
      aPlace = P === 'Caméra' ? boite(s.montage, aInvites, clip, s.defile, s.bAnt) : null;
    const bMaj = (x) => set({ listeB: s.listeB.map((b) => (b.id === s.bs ? { ...b, ...x } : b)) });
    const barres = (k, c) => this.jeux[k].refs.map((ref, i) => ({ ref, h: this.repos(i) + '%', c: k !== 1 && i % 5 === 2 ? blanc : c }));
    const debut = this.temps(T, 0),
      des = debut ? 'à partir de ' + this.duree(Math.floor(debut)) + ', ' : '';
    const effet = sansInvite
      ? 'Ton invité n’est pas encore là. Envoie-lui un lien depuis « Invités ».'
      : pareil
        ? 'Preview et antenne montrent la même chose.'
        : prev === 'Écran'
          ? 'Le public verra ton carton. La musique continue.'
          : prev === 'Caméra'
            ? avecClip && !clipT
              ? T.nom + ' n’a pas de vidéo : le public verra les caméras seules.'
              : avecClip
                ? 'Le public verra les caméras et le clip de ' + T.nom + '.'
                : 'Le public verra ta caméra. La musique continue.'
            : ici
              ? prev === 'Clip'
                ? 'Le public verra le clip de ' + T.nom + '.'
                : 'Le public gardera la musique, sans image.'
              : T.nom + ' démarrera tout de suite, ' + des + (prev === 'Clip' ? 'avec son clip.' : 'sans image.');
    const cle = (x) =>
        x
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase(),
      trouves = s.biblio.filter((b) => cle(b.nom + ' ' + b.artiste).includes(cle(s.cherche.trim())));
    const pc = (v) => (ed ? (100 * v) / ed.total : 0).toFixed(3) + '%';
    const dans = (c, x) => (x >= c.a && x <= c.b) || Math.abs((c.a + c.b) / 2 - x) <= ed.total / 120;
    const cs = (ed && eT.coupes) || [],
      bs = (ed && eT.bips) || [];
    // `vite` : la scène part au public sans toucher à Preview.
    const passer = (vite) => {
      if (pareil || sansInvite) return;
      if (!vite) this.finEcoute();
      const sansTitre = (prev === 'Caméra' && !(avecClip && clipT)) || prev === 'Écran';
      if (!sansTitre && !ici) this.jouer(T.id, T.bib && { ...T, id: crypto.randomUUID(), bib: false });
      // Preview reprend ce qui était à l'antenne, avec sa scène.
      const avant = s.scenes.find((x) => x.id === s.sAnt && x.source === P);
      // Scène en cours de modification : elle reste ouverte, prête à être changée pendant le direct.
      const garder = !!sc && (s.sEdit || sc.id === s.sAnt);
      this.setState({
        ...(vite
          ? {}
          : {
              prev: garder ? prev : P === 'Écran' && !avant ? 'Clip' : P,
              scene: garder ? sc.id : avant ? avant.id : null,
              sEdit: garder && s.sEdit,
              edit: null,
              pre: null,
              posPre: null,
            }),
        m: s.m + 1,
        sAnt: sc ? sc.id : null,
        ecran: ecrP,
        montage: mP,
        defile: dP,
        plateau: plateauP,
        ...(sc ? { logo: sc.logo, mention: sc.mention } : {}),
        ...(prev === 'Caméra'
          ? { camera: true, video: true, direct: true, bAnt: bP }
          : prev === 'Écran'
            ? { video: true }
            : prev === 'Clip'
              ? { camera: false, video: true }
              : { camera: false, video: false }),
      });
    };
    return {
      videoPublic: s.video,
      basculerVideo: () => set({ video: !s.video }),
      vNom: s.video ? 'Public : musique et vidéo' : 'Public : musique seule',
      vFond: s.video ? jaune : '#3A3B48',
      vTexte: s.video ? noir : blanc,
      vRail: s.video ? noir : '#8C8FA6',
      vCote: s.video ? 'flex-end' : 'flex-start',
      marche: s.lecture ? 'running' : 'paused',
      barres: barres(0, jaune),
      petites: barres(1, noir),
      pBarres: barres(2, jaune),
      aBarres: barres(3, jaune),
      pCam: prev === 'Caméra',
      pExemple: (prev === 'Clip' || !!pPlace) && !T.url,
      pPlace,
      aPlace,
      pReelle: (prev === 'Clip' || !!pPlace) && !!T.url,
      pUrl: T.url || '',
      pOnde: prev === 'Onde',
      pRef: this.refVideo[0],
      pMarche: s.tete !== null || (ici && s.lecture && this.arretPre() === null) ? 'running' : 'paused',
      aCam: P === 'Caméra',
      aExemple: (P === 'Clip' || !!aPlace) && !s.cours.url,
      aReelle: (P === 'Clip' || !!aPlace) && !!s.cours.url,
      aUrl: s.cours.url || '',
      aOnde: P === 'Onde',
      aRef: this.refVideo[1],
      aMarche: s.lecture ? 'running' : 'paused',
      sources: ['Caméra', 'Clip', 'Onde'].map((nom) => ({
        nom,
        actif: prev === nom,
        non: (nom === 'Clip' && !clipT) || (nom === 'Caméra' && !PRET.camera),
        fond: prev === nom ? blanc : '#3A3B48',
        texte: prev === nom ? noir : (nom === 'Clip' && !clipT) || (nom === 'Caméra' && !PRET.camera) ? '#A9ABBD' : blanc,
        choisir: () => set({ prev: nom, scene: null }),
      })),
      pEcr: prev === 'Écran',
      pEcrTitre: ecrP ? ecrP.titre : '',
      pEcrTexte: ecrP ? ecrP.texte : '',
      pEcrFond: teinte(ecrP).fond,
      pEcrEncre: teinte(ecrP).encre,
      pEcrLogo: pLogo,
      pEcrImg: teinte(ecrP).img,
      aEcr: P === 'Écran',
      aEcrTitre: s.ecran ? s.ecran.titre : '',
      aEcrTexte: s.ecran ? s.ecran.texte : '',
      aEcrFond: teinte(s.ecran).fond,
      aEcrEncre: teinte(s.ecran).encre,
      aEcrLogo: s.logo,
      aEcrImg: teinte(s.ecran).img,
      scenes: s.scenes.map((x) => {
        const non = x.source === 'Caméra' && !CAMERA,
          antenne = x.id === s.sAnt && x.source === P,
          actif = !!sc && sc.id === x.id,
          t = x.source === 'Écran' ? teinte(x) : { fond: '#030304', encre: '#FCC817' };
        return {
          id: x.id,
          antenne,
          envoyer: () => this.envoyerScene(x),
          // Une scène d'interview ne part pas sans invité.
          sans: non || (x.source === 'Caméra' && !s.invites.length && veutInvite({ ...x, type: x.montage })),
          nom: x.nom || 'Sans nom',
          non,
          actif,
          cadre: antenne ? rouge : actif ? blanc : '#2A2B36',
          fond: t.fond,
          encre: t.encre,
          dessin: x.source !== 'Écran',
          icone:
            x.source === 'Caméra' && x.montage
              ? {
                  Texte: 'M3 5h8v14H3zM14 7h7M14 11h7M14 15h5',
                  Duo: 'M3 5h8v14H3zM13 5h8v14h-8zM7 13.5a2 2 0 1 0 0-4a2 2 0 0 0 0 4M17 13.5a2 2 0 1 0 0-4a2 2 0 0 0 0 4',
                  Invité: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
                  Incrust: 'M3 5h18v14H3zM12 12h7v5h-7z',
                }[x.montage]
              : { Caméra: 'M3 7h11v10H3zM14 11l7-4v10l-7-4', Clip: 'M4 5h16v14H4zM10 9l5 3-5 3z', Onde: 'M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4', Écran: '' }[
                  x.source
                ],
          titre: x.source === 'Écran' ? x.titre : '',
          etat: non
            ? 'Bientôt, avec ta caméra'
            : antenne
              ? 'À l’antenne'
              : actif
                ? 'Dans Preview'
                : x.montage
                  ? { Texte: 'Caméra et texte', Duo: 'Moi et invités', Invité: 'Invités', Incrust: 'Image dans l’image' }[x.montage]
                  : { Caméra: 'Caméra', Clip: 'Clip', Onde: 'Onde', Écran: 'Carton' }[x.source],
          etatC: antenne ? '#FCC817' : '#D6D7E0',
          aide: 'Préparer la scène ' + (x.nom || 'sans nom') + (antenne ? ', à l’antenne' : ''),
          choisir: () => {
            this.finEcoute();
            set({ scene: x.id, prev: x.source, sEdit: s.bas === 'Scène' || (s.sEdit && s.scene === x.id), ...(x.source === 'Caméra' ? { bs: x.bande } : {}) });
          },
        };
      }),
      sNouvelle: () => {
        if (s.scenes.length >= 24) return set({ sEdit: false });
        // Elle part de ce qui est dans Preview.
        const id = 's' + Date.now().toString(36),
          x = sc
            ? { ...sc }
            : {
                source: prev,
                montage: null,
                cadre: 'Aucun',
                defile: '',
                titre: '',
                texte: '',
                couleur: 'Jaune',
                bande: s.bs,
                logo: s.logo,
                mention: s.mention,
              };
        set({ scenes: [...s.scenes, { ...x, id, nom: 'Scène ' + (s.scenes.length + 1) }], scene: id, prev: x.source, sEdit: true, bas: 'Scène' });
      },
      sAModif: !!sc && !s.sEdit,
      sModifier: () => set({ sEdit: true, bas: 'Scène' }),
      sFermer: () => set({ sEdit: false }),
      sEdition: !!sc && s.sEdit,
      sSupprimer: () => set({ scenes: s.scenes.filter((x) => x.id !== sc.id), scene: null, sEdit: false, prev: s.prev === 'Écran' ? 'Clip' : s.prev }),
      sNom: sc ? sc.nom : '',
      sEcrireNom: (e) => majS({ nom: e.target.value }),
      sTitre: sc ? sc.titre : '',
      sEcrireTitre: (e) => majS({ titre: e.target.value }),
      sTexte: sc ? sc.texte : '',
      sEcrireTexte: (e) => majS({ texte: e.target.value }),
      sEcranOui: !!sc && sc.source === 'Écran',
      sTexteOui: !!sc && (sc.source === 'Écran' || (sc.source === 'Caméra' && sc.montage === 'Texte')),
      sDuoOui: !!sc && sc.source === 'Caméra' && sc.montage === 'Duo',
      sCouleurOui: !!sc && (sc.source === 'Écran' || (sc.source === 'Caméra' && (sc.montage === 'Texte' || (sc.cadre && sc.cadre !== 'Aucun')))),
      sCadres: ['Aucun', 'Jaune', 'Blanc', 'Rouge'].map((n) => puce(n, !!sc && (sc.cadre || 'Aucun') === n, () => majS({ cadre: n }))),
      sDefile: sc?.defile || '',
      sEcrireDefile: (e) => majS({ defile: e.target.value }),
      sMonNom: monNom,
      sEcrireMonNom: (e) => set({ listeB: s.listeB.map((b) => (b.id === 'animateur' ? { ...b, haut: e.target.value } : b)) }),
      pMontage: mP,
      pDefileT: dP,
      pBandeO: prev === 'Caméra' ? bP : null,
      aMontage: s.montage,
      aDefileT: s.defile,
      aBandeO: P === 'Caméra' ? s.bAnt : null,
      pInvites,
      aInvites,
      pClipOk: clipT,
      aClipOk: clip,
      sIncrustOui: !!sc && sc.source === 'Caméra' && sc.montage === 'Incrust',
      sGrands: ['Clip', 'Moi', 'Invités'].map((n) =>
        puce(n, sc?.grand === n, () =>
          majS({ grand: n, ...(sc.petit === n || (sc.petit === 'Ensemble' && n !== 'Clip') ? { petit: n === 'Clip' ? 'Moi' : 'Clip' } : {}) }),
        ),
      ),
      sPetits: [
        ['Moi', 'Moi'],
        ['Invités', 'Invités'],
        ['Moi et invités', 'Ensemble'],
        ['Clip', 'Clip'],
      ].map(([nom, n]) => puce(nom, sc?.petit === n, () => majS({ petit: n }), n === sc?.grand || (n === 'Ensemble' && sc?.grand !== 'Clip'))),
      sCoins: ['Haut gauche', 'Haut droite', 'Bas gauche', 'Bas droite'].map((n) => puce(n, sc?.coin === n, () => majS({ coin: n }))),
      sTailles: ['Petit', 'Moyen', 'Grand'].map((n) => puce(n, sc?.taille === n, () => majS({ taille: n }))),
      sInverser: sc?.petit === 'Ensemble' ? null : () => majS({ grand: sc.petit, petit: sc.grand }),
      // Échange le grand et le petit tout de suite, chez le public.
      inverser:
        P === 'Caméra' && s.montage?.type === 'Incrust' && s.montage.petit !== 'Ensemble'
          ? () => {
              const x = { grand: s.montage.petit, petit: s.montage.grand };
              set({ montage: { ...s.montage, ...x }, scenes: s.scenes.map((y) => (y.id === s.sAnt ? { ...y, ...x } : y)) });
            }
          : null,
      // ---- Demandes du public
      monter: s.monter,
      monterAbsent: s.msgAbsent,
      monterBascule: () => set({ monter: !s.monter }),
      demandes: s.demandes.filter((x) => x.etat === 'acceptee' || s.monter).map((x) => ({
        ...x,
        possible: s.invites.length < INVITES_MAX,
        accepter: () => {
          set({ coulisses: true, invitation: s.invitation || lienNeuf(), demandes: s.demandes.map((y) => (y.id === x.id ? { ...y, etat: 'acceptee' } : y)) });
          this.agirMessage('accepter', x.id);
        },
        refuser: () => { set({ demandes: s.demandes.filter((y) => y.id !== x.id) }); this.agirMessage('refuser', x.id); },
        bloquer: () => {
          if (!window.confirm(`Bloquer ${x.nom} ? Ses demandes et ses messages n’arriveront plus pendant 30 jours.`)) return;
          set({ demandes: s.demandes.filter((y) => y.id !== x.id) });
          this.agirMessage('bloquerDemande', x.id);
        },
      })),
      // ---- Invités
      coulisses: s.coulisses,
      ouvrirCoulisses: () => set({ coulisses: true, invitation: s.invitation || lienNeuf() }),
      fermerCoulisses: () => {
        s.invites.forEach((x) => this.sortirInvite(x.id));
        set({ coulisses: false, ...this.sansEux([]) });
      },
      nouveauLien: () => set({ invitation: lienNeuf(), copie: false }),
      lienInvite: location.origin + '/fr/radio-invite?code=' + s.invitation,
      partagerNom: s.copie ? 'Lien copié' : navigator.share && s.tel ? 'Envoyer le lien' : 'Copier le lien',
      partager: async () => {
        const url = location.origin + '/fr/radio-invite?code=' + s.invitation;
        try {
          if (navigator.share && s.tel) return await navigator.share({ title: 'AFOLUKU Radio', text: 'Rejoins-moi en vidéo sur AFOLUKU Radio', url });
          await navigator.clipboard.writeText(url);
          this.setState({ copie: true });
          setTimeout(() => this.setState({ copie: false }), 3000);
        } catch {
          /* Partage annulé, ou copie refusée : le lien reste affiché à côté. */
        }
      },
      aparte: s.aparte,
      aparteBascule: () => set({ aparte: !s.aparte }),
      invitesAttente: s.relais === 'pret' ? 'Personne pour l’instant. Envoie le lien, ton invité apparaîtra ici.' : 'Ouverture des coulisses…',
      invites: s.invites.map((x) => {
        const regle = s.plateau.find((y) => y.id === x.id),
          antenne = !!regle,
          micro = !s.microsCoupes[x.id],
          maj = (z) => (antenne ? { plateau: s.plateau.map((y) => (y.id === x.id ? { ...y, ...z } : y)) } : {});
        return {
          id: x.id,
          nom: nomDe(x),
          son: x.son,
          muet: x.muet,
          flux: fluxDe(x),
          audio: x.audio,
          antenne,
          micro,
          sonne: micro && !x.muet,
          etatMicro: !micro ? 'micro coupé par toi' : x.muet ? 'il a coupé son micro' : 'micro ouvert',
          volume: antenne ? regle.volume : 100,
          complet: !antenne && s.plateau.length >= INVITES_MAX,
          ecoute: s.ecouteInv === x.id,
          entendu: micro && (antenne || !s.direct || s.ecouteInv === x.id),
          renommer: (e) => set({ nomsInvites: { ...s.nomsInvites, [x.id]: e.target.value }, ...maj({ nom: e.target.value }) }),
          basculer: () =>
            set(antenne ? this.sansEux(s.plateau.filter((y) => y.id !== x.id)) : { direct: true, plateau: [...s.plateau, regleDe(x)].slice(0, INVITES_MAX) }),
          couper: () => set({ microsCoupes: { ...s.microsCoupes, [x.id]: micro }, ...maj({ micro: !micro }) }),
          regler: (e) => set(maj({ volume: +e.target.value })),
          ecouter: () => set({ ecouteInv: s.ecouteInv === x.id ? null : x.id }),
          sortir: () => this.sortirInvite(x.id),
        };
      }),
      sCameraOui: !!sc && sc.source === 'Caméra',
      sImageOui: !!sc && sc.source !== 'Onde',
      sImages: [
        ['Caméra', 'Caméra', null],
        ['Caméra et texte', 'Caméra', 'Texte'],
        ['Moi et invités', 'Caméra', 'Duo'],
        ['Invités seuls', 'Caméra', 'Invité'],
        ['Image dans l’image', 'Caméra', 'Incrust'],
        ['Clip', 'Clip', null],
        ['Onde', 'Onde', null],
        ['Carton', 'Écran', null],
      ].map(([nom, n, montage]) =>
        puce(
          nom,
          !!sc && sc.source === n && (sc.montage || null) === montage,
          () =>
            majS(
              {
                source: n,
                montage,
                ...(montage === 'Incrust' && !sc.grand ? { grand: 'Clip', petit: 'Moi', coin: 'Bas droite', taille: 'Moyen' } : {}),
                ...((n === 'Écran' || montage === 'Texte') && !sc.titre ? { titre: 'AFOLUKU Radio' } : {}),
              },
              { prev: n },
            ),
          n === 'Caméra' && !CAMERA,
        ),
      ),
      sCouleurs: ['Jaune', 'Noir', 'Bleu'].map((n) => puce(n, !!sc && sc.couleur === n, () => majS({ couleur: n }))),
      sBandes: [{ id: null, nom: 'Aucune' }, ...s.listeB].map((b) =>
        puce(b.perso ? b.haut || 'Nouvelle' : b.nom, !!sc && sc.bande === b.id, () => majS({ bande: b.id }, { bs: b.id })),
      ),
      sLogos: [true, false].map((n) => puce(n ? 'Affiché' : 'Caché', !!sc && sc.logo === n, () => majS({ logo: n }))),
      sMentions: ['Direct', 'Live', 'Aucune'].map((n) => puce(n, !!sc && sc.mention === n, () => majS({ mention: n }))),
      preLire: () => this.preLire(),
      preLit: lit,
      preNom: lit ? 'Pause' : 'Préécouter',
      preIcone: lit ? 'M8 5V19M16 5V19' : 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z',
      preTotal: T.total || T.sec,
      prePos: Math.round(this.lieuPre() * 10) / 10,
      preTemps: this.duree(Math.floor(this.lieuPre())) + (s.tel ? '' : ' / ' + this.duree(Math.floor(T.total || T.sec))),
      preAller: (e) => this.preAller(+e.target.value),
      preStop: () => {
        this.finEcoute();
        set({ posPre: { id: T.id, x: this.temps(T, 0) } });
      },
      pBande: prev === 'Caméra' && !!bP && bP.id !== 'defile' && !!bP.haut,
      pDefile: prev === 'Caméra' && !!bP && bP.id === 'defile',
      pHaut: bP ? bP.haut : '',
      pBas: bP ? bP.bas : '',
      pGrand: bP ? bP.emi || bP.haut : '',
      pQui: bP && bP.emi ? bP.haut : '',
      pAQui: !!bP && !!bP.emi,
      pABas: !!bP && !!(bP.bas || bP.emi),
      aBande: P === 'Caméra' && !!s.bAnt && s.bAnt.id !== 'defile' && !!s.bAnt.haut,
      aDefile: P === 'Caméra' && !!s.bAnt && s.bAnt.id === 'defile',
      aHaut: s.bAnt ? s.bAnt.haut : '',
      aBas: s.bAnt ? s.bAnt.bas : '',
      aGrand: s.bAnt ? s.bAnt.emi || s.bAnt.haut : '',
      aQui: s.bAnt && s.bAnt.emi ? s.bAnt.haut : '',
      aAQui: !!s.bAnt && !!s.bAnt.emi,
      aABas: !!s.bAnt && !!(s.bAnt.bas || s.bAnt.emi),
      aMention: s.direct && s.mention !== 'Aucune' && P !== 'Onde',
      mentionTexte: s.mention.toUpperCase(),
      mentionAide: 'Mention : ' + s.mention,
      mentionSuivante: () => set({ mention: { Direct: 'Live', Live: 'Aucune', Aucune: 'Direct' }[s.mention] }),
      mentions: ['Direct', 'Live', 'Aucune'].map((nom) => ({
        nom,
        actif: s.mention === nom,
        fond: s.mention !== nom ? '#3A3B48' : nom === 'Aucune' ? blanc : rouge,
        texte: s.mention === nom && nom === 'Aucune' ? noir : blanc,
        choisir: () => set({ mention: nom }),
      })),
      logoOui: s.logo,
      logoBascule: () => set({ logo: !s.logo }),
      logoFond: s.logo ? jaune : '#3A3B48',
      logoTexte: s.logo ? noir : blanc,
      logoRail: s.logo ? noir : '#8C8FA6',
      logoCote: s.logo ? 'flex-end' : 'flex-start',
      pLogoBlanc: pLogo && prev !== 'Onde' && prev !== 'Écran',
      aLogoBlanc: s.logo && P !== 'Onde' && P !== 'Écran',
      bandes: [{ id: null, nom: 'Aucune' }, ...s.listeB].map((b) => ({
        nom: b.perso ? b.haut || 'Nouvelle' : b.nom,
        actif: s.bs === b.id,
        fond: s.bs === b.id ? blanc : '#3A3B48',
        texte: s.bs === b.id ? noir : blanc,
        choisir: () => set({ bs: b.id }),
      })),
      bAEmi,
      bEmi: emi,
      bEcrireEmi: (e) => set({ listeB: s.listeB.map((b) => (b.id === 'titre' ? { ...b, haut: e.target.value } : b)) }),
      bUne: !!bB,
      bPerso: !!bB && !!bB.perso,
      bHaut: bB ? bB.haut : '',
      bBas: bB ? bB.bas : '',
      bEcrireHaut: (e) => bMaj({ haut: e.target.value }),
      bEcrireBas: (e) => bMaj({ bas: e.target.value }),
      bLHaut: !bB
        ? ''
        : bB.id === 'defile'
          ? 'Étiquette'
          : bB.id === 'titre'
            ? 'Nom de l’émission'
            : bB.id === 'invite'
              ? 'Nom de l’invité'
              : bB.perso
                ? 'Première ligne'
                : 'Nom',
      bLBas: !bB ? '' : bB.id === 'defile' ? 'Texte qui défile' : bB.id === 'titre' ? 'Sous-titre' : bB.perso ? 'Deuxième ligne' : 'Fonction',
      bAjouter: () => {
        const id = 'b' + s.m;
        set({ m: s.m + 1, bs: id, listeB: [...s.listeB, { id, perso: true, haut: '', bas: '' }] });
      },
      bSupprimer: () => set({ bs: null, listeB: s.listeB.filter((b) => b.id !== s.bs) }),
      bVoir: prev !== 'Caméra' && !!bB,
      bPreview: () => {
        this.finEcoute();
        set({ prev: 'Caméra' });
      },
      bAttend: P !== 'Caméra' || (!bP && !s.bAnt),
      bFond: P !== 'Caméra' || (!bP && !s.bAnt) ? '#3A3B48' : bMeme || !bP ? '#030304' : rouge,
      bNom:
        P !== 'Caméra'
          ? bP
            ? 'Sortira avec ta caméra'
            : 'Aucune bande'
          : !bP
            ? s.bAnt
              ? 'Retirer de l’antenne'
              : 'Aucune bande'
            : bMeme
              ? 'Retirer de l’antenne'
              : s.bAnt && s.bAnt.id === bP.id
                ? 'Mettre à jour à l’antenne'
                : 'Afficher à l’antenne',
      bAntenne: () => {
        if (P === 'Caméra') set({ bAnt: bMeme || !bP ? null : bP });
      },
      bEtat: P === 'Caméra' && s.bAnt ? 'À l’antenne : ' + s.bAnt.haut : P === 'Caméra' ? 'Aucune bande à l’antenne' : 'Ta caméra n’est pas à l’antenne',
      bEtatC: P === 'Caméra' && s.bAnt ? jaune : '#D6D7E0',
      volDir: s.volDir,
      casque: s.casque,
      volMoi: s.volMoi,
      reglerMoi: (e) => set({ volMoi: +e.target.value }),
      casqueBascule: () => set({ casque: !s.casque }),
      volDirNom: s.volDir ? s.volDir + ' %' : 'Coupé',
      reglerDir: (e) => set({ volDir: +e.target.value }),
      dirEtat: !lit && !s.trLit ? 'Volume normal' : s.volDir ? 'Baissé à ' + s.volDir + ' %' : 'Coupé',
      dirTexte: lit || s.trLit ? jaune : '#D6D7E0',
      volPre: s.volPre,
      reglerPre: (e) => {
        const v = +e.target.value;
        set({ volPre: v });
      },
      depOk: !ici,
      depNon: ici,
      depTexte: s.dep !== null ? s.dep : this.duree(Math.floor(debut)),
      depEcrire: (e) => set({ dep: e.target.value }),
      depValider: () => this.depValider(),
      depTouche: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.depValider();
        }
      },
      depIci: () => this.depart(this.lieuPre()),
      prevNom: sc ? 'scène ' + sc.nom : prev === 'Caméra' ? 'caméra' : T.nom,
      antNom: P === 'Écran' ? 'carton' : P === 'Caméra' ? 'caméra' : P === 'Clip' ? 'clip' : 'son seul',
      prevInfo: sc
        ? 'Scène ' + sc.nom
        : T.vide
          ? 'Rien à préécouter'
          : prev === 'Caméra'
            ? 'Ta caméra'
            : (prev === 'Clip' ? 'Clip de ' : 'Son de ') + T.nom + (ici ? '' : ', pas encore lancé'),
      pareil,
      passerNom: pareil
        ? 'Déjà à l’antenne'
        : sansInvite
          ? 'Invite quelqu’un d’abord'
          : sc && sc.id === s.sAnt && P === sc.source
            ? 'Mettre à jour à l’antenne'
            : 'Passer à l’antenne',
      passerFond: pareil || sansInvite ? '#3A3B48' : rouge,
      passerTexte: blanc,
      passerAide: pareil ? 'Déjà à l’antenne' : 'Passer à l’antenne. ' + effet,
      effet,
      passerVite: () => passer(true),
      passer: () => passer(false),
      vu:
        P === 'Écran'
          ? 'Le public voit ton carton'
          : P === 'Caméra'
            ? 'Le public voit ta caméra'
            : P === 'Clip'
              ? 'Le public voit le clip'
              : 'Le public a le son, sans image',
      cNom: s.cours.nom,
      cInfo: s.cours.info.replace(/, (\d+ min \d+|\d+ s)$/, ''),
      cSec: s.cours.sec,
      pos: s.pos,
      cPos: this.duree(s.pos),
      cDuree: this.duree(s.cours.sec),
      deplacer: (e) => set({ jr: null, pos: Math.min(+e.target.value, s.cours.sec - 1) }),
      lire: () => (s.cours.vide ? set({ ajout: true, bas: 'Musique' }) : set({ lecture: !s.lecture })),
      stop: () => set({ lecture: false, pos: 0 }),
      suivant: () => this.avancer(false),
      precedent: () => this.reculer(),
      lNom: s.lecture ? 'Mettre en pause' : 'Lire',
      lIcone: s.lecture ? 'M5 3H11V23H5ZM15 3H21V23H15Z' : 'M6 2L23 13L6 24Z',
      silence: !s.lecture,
      alea: s.alea,
      melanger: () => this.melanger(),
      aNom: s.alea ? 'Aléatoire : oui' : 'Aléatoire : non',
      aFond: s.alea ? noir : jaune,
      aTexte: s.alea ? jaune : noir,
      jonctions:
        s.trim || s.drag
          ? []
          : liste.slice(0, -1).map((t, i) => {
              const x = this.trDe(t),
                o = s.trOuv === t.id;
              return {
                x: ((100 * liste.slice(0, i + 1).reduce((a, y) => a + y.sec, 0)) / total).toFixed(2) + '%',
                icone: icones[x.type],
                ouvert: o,
                fond: o ? blanc : x.type === 'Jingle' ? jaune : '#3A3B48',
                trait: o || x.type === 'Jingle' ? noir : blanc,
                aide: 'Transition entre ' + t.nom + ' et ' + liste[i + 1].nom + ' : ' + nomTr(x),
                ouvrir: () => {
                  this.finEcoute();
                  set({ trOuv: o ? null : t.id, trFait: false, edit: null, ajout: false });
                },
              };
            }),
      trOuvert: !!A,
      trEntre: A ? 'Entre ' + A.nom + ' et ' + Bt.nom : '',
      trFermer: () => {
        this.finTr();
        set({ trOuv: null });
      },
      trTypes: [
        ['Fondu', { type: 'Fondu', sec: 3 }],
        ['Coupe', { type: 'Coupe' }],
        ['Jingle', s.jingles[0] ? { type: 'Jingle', id: s.jingles[0].id } : null],
      ].map(([k, v]) => ({
        nom: k === 'Coupe' ? 'Coupe sèche' : k,
        icone: icones[k],
        actif: s.trVide ? k === 'Jingle' : xT.type === k,
        fond: xT.type === k ? jaune : '#030304',
        texte: xT.type === k ? noir : blanc,
        choisir: () => {
          if (!v) set({ trVide: true });
          else if (xT.type !== k || s.trVide) this.trPoser(v);
        },
      })),
      trFondu: xT.type === 'Fondu',
      trJingle: xT.type === 'Jingle' || s.trVide,
      trSec: xT.sec || 3,
      trRegler: (e) => this.trPoser({ type: 'Fondu', sec: +e.target.value }),
      jingles: s.jingles.map((j) => {
        const o = xT.type === 'Jingle' && xT.id === j.id;
        return {
          nom: j.nom + ', ' + j.sec + ' s',
          actif: o,
          fond: o ? blanc : '#030304',
          texte: o ? noir : blanc,
          choisir: () => this.trPoser({ type: 'Jingle', id: j.id }),
        };
      }),
      importerJingle: (e) => {
        this.importer(e.target.files, (m) => this.trPoser({ type: 'Jingle', id: m.id }));
        e.target.value = '';
      },
      trPhrase: !A
        ? ''
        : s.trVide
          ? s.envoi || 'Tu n’as pas encore de jingle. Importe le premier.'
          : xT.type === 'Fondu'
            ? A.nom + ' baisse pendant que ' + Bt.nom + ' monte.'
            : xT.type === 'Coupe'
              ? Bt.nom + ' démarre dès que ' + A.nom + ' se termine.'
              : 'Le jingle passe entre les deux chansons.',
      trLit: s.trLit,
      trEcouterNom: s.trLit ? 'Arrêter' : 'Écouter au casque',
      trEcouter: () => this.ecouterTr(A, Bt),
      trPartoutNom: s.trFait ? 'Mis partout' : 'Mettre partout',
      trPartout: () => {
        const v = (t) => ({ ...t, tr: undefined });
        set({ trDef: xT, cours: v(s.cours), file: s.file.map(v), trFait: true });
      },
      largeur: (s.tel ? (liste.length > 5 ? liste.length * 64 : 0) : Math.max(640, liste.length * 118)) + 'px',
      longue: liste.length > 5,
      versDebut: (e) => this.defiler(e, -1),
      versFin: (e) => this.defiler(e, 1),
      ajout: s.ajout,
      ouvrirAjout: (e) => {
        this.piste = e.currentTarget.parentElement.firstElementChild;
        this.finEcoute();
        set({ ajout: !s.ajout, trOuv: null, edit: null, cherche: '', note: '', ajoutes: {} });
      },
      fermerAjout: () => set({ ajout: false }),
      cherche: s.cherche,
      chercher: (e) => set({ cherche: e.target.value }),
      importer: (e) => {
        this.importer(e.target.files);
        e.target.value = '';
      },
      aNote: !!s.note,
      note: s.note,
      biblio: trouves.map((m) => {
        const t = { ...this.titreDe(m, { uid: 'b-' + m.id }), bib: true },
          mis = s.ajoutes[m.id];
        return {
          ...rang(t),
          nom: m.nom,
          info: t.info,
          bouton: mis ? 'Ajouté' : 'Ajouter',
          fond: mis ? noir : '#FCC817',
          texte: mis ? '#FCC817' : noir,
          aide: (mis ? 'Ajouter encore ' : 'Ajouter ') + m.nom,
          ajouter: () => this.ajouter(m),
        };
      }),
      biblioVide: !trouves.length,
      supprimer: () => this.supprimer(ed.id),
      aSupprime: !!s.supprime,
      nomSupprime: s.supprime ? s.supprime.t.nom : '',
      remettre: () => this.remettre(),
      reste: s.trim
        ? liste
            .filter((t) => t.id === s.trim.id)
            .map(
              (t) =>
                t.nom + ' : ' + this.format(t.sec) + (t.sec === Math.round(s.trim.total) ? ', titre entier' : ' sur ' + this.format(Math.round(s.trim.total))),
            )[0]
        : s.jr
          ? 'Jingle à l’antenne : ' + s.jr.nom
          : s.boucle === 2
            ? 'Cette chanson tourne en boucle'
            : s.cours.vide
              ? 'La timeline est vide : ajoute un premier son avec le bouton plus'
              : Math.ceil((entier - s.pos) / 60) + ' min de musique' + (s.boucle ? ', puis les chansons cochées recommencent' : ' avant le silence'),
      aiguille: ((100 * s.pos) / (s.trim ? s.trim.tot : total)).toFixed(2) + '%',
      blocs: liste
        .filter((t) => !t.vide)
        .map((t, i) => {
          const d = i
            ? Math.max(
                0,
                liste.slice(0, i).reduce((a, x) => a + x.sec + this.ecart(x), 0) -
                  s.pos -
                  (s.jr ? (this.jingleDe(this.trDe(s.cours))?.sec || 0) - s.jr.reste : 0),
              )
            : 0;
          const tr = s.trim && s.trim.id === t.id;
          return {
            taille: s.trim ? '0 0 ' + (t.sec * s.trim.k).toFixed(1) + 'px' : t.sec + ' 1 0',
            recul: tr && s.trim.bord === 'a' ? ((s.trim.avant - t.sec) * s.trim.k).toFixed(1) + 'px' : '0px',
            gauche: i > 0,
            droite: true,
            nom: t.nom,
            quand: tr ? this.duree(t.sec) : i ? 'dans ' + this.duree(d) : s.jr ? 'jingle' : s.lecture ? 'en cours' : 'arrêté',
            choisi: !!ed && ed.id === t.id,
            fond: ed && ed.id === t.id ? blanc : i ? '#3A3B48' : jaune,
            texte: i && !(ed && ed.id === t.id) ? blanc : noir,
            aide: t.nom + (i ? ', déplacer, couper ou lancer' : ', titre en cours, couper'),
            z: tr || (s.drag && s.drag.id === t.id) ? 2 : 'auto',
            t: s.drag && s.drag.id === t.id ? 'translateX(' + s.drag.dx + 'px)' : 'none',
            curseur: i ? 'grab' : 'pointer',
            prise: (e) => this.prise(e, t.id, i),
            glisse: (e) => this.glisse(e),
            lache: () => this.lache(true),
            annule: () => this.lache(false),
            clavier: (e) => {
              if (e.detail === 0) this.ouvrir(t.id);
            },
          };
        }),
      glisseEnCours: !!s.drag,
      insertion: (s.drag ? (100 * liste.slice(0, s.drag.rang + 1).reduce((a, t) => a + t.sec, 0)) / total : 0).toFixed(2) + '%',
      edition: !!ed,
      morceau: ed ? eT.nom : '',
      eTotal: ed ? ed.total : 1,
      eA: ed ? ed.a : 0,
      eB: ed ? ed.b : 1,
      eDebut: this.dixieme(ed ? ed.a : 0),
      eFin: this.dixieme(ed ? ed.b : 0),
      eLancable: !!ed && ed.id !== s.cours.id,
      eInfo: !ed
        ? ''
        : s.alerte
          ? 'Il resterait moins de 5 secondes : coupe un peu moins.'
          : eT.sec === Math.round(ed.total)
            ? 'Titre entier, ' + this.format(eT.sec) + (bs.length ? ', ' + bs.length + ' bip' + (bs.length > 1 ? 's' : '') : '')
            : 'Coupé : ' + this.format(eT.sec) + ' au lieu de ' + this.format(Math.round(ed.total)),
      setA: (e) => set({ edit: { ...ed, curseur: null, a: Math.min(+e.target.value, ed.b - 0.2) } }),
      setB: (e) => set({ edit: { ...ed, curseur: null, b: Math.max(+e.target.value, ed.a + 0.2) } }),
      onde: Array.from({ length: 60 }, (_, i) => {
        const x = ed ? ((i + 0.5) / 60) * ed.total : 0;
        return {
          h: hauteur(eT, i / 60),
          c: ed && ed.sel && dans(ed, x) ? blanc : cs.some((c) => dans(c, x)) ? rouge : bs.some((c) => dans(c, x)) ? '#A5A2FF' : jaune,
        };
      }),
      enEcoute: s.tete !== null,
      tete: (s.tete !== null && ed ? (100 * s.tete) / ed.total : 0).toFixed(2) + '%',
      ecouter: () => this.ecouter(),
      cFond: s.tete !== null ? blanc : '#0D069B',
      cTexte: s.tete !== null ? noir : blanc,
      cBouton:
        s.tete !== null
          ? 'Arrêter l’écoute, ' + this.duree(Math.floor(s.tete))
          : ed && ed.curseur != null
            ? 'Écouter à partir de ' + this.dixieme(ed.curseur)
            : ed && ed.sel
              ? 'Écouter sans la partie blanche'
              : cs.length + bs.length
                ? 'Écouter le résultat'
                : 'Écouter le titre',
      moinsDebut: () => this.rogner(true),
      moinsFin: () => this.rogner(false),
      enSel: !!ed && ed.sel,
      pA: pc(ed ? ed.a : 0),
      pB: pc(ed ? ed.b : 0),
      pL: pc(ed ? ed.b - ed.a : 0),
      aCurseur: !!ed && ed.curseur != null,
      pC: pc(ed ? ed.curseur || 0 : 0),
      ondeBas: (e) => this.ondeBas(e),
      ondeBouge: (e) => this.ondeBouge(e),
      ondeHaut: () => this.ondeHaut(true),
      ondeAnnule: () => this.ondeHaut(false),
      aCoupes: cs.length + bs.length > 0,
      aBips: bs.length > 0,
      volBip: s.volBip,
      testerBip: () => this.testerBip(),
      reglerBip: (e) => {
        set({ volBip: +e.target.value });
        if (this.osc) this.gainBip.gain.value = (0.3 * e.target.value) / 100;
      },
      biper: () => this.poserBips([...bs, { a: ed.a, b: ed.b }], false),
      aMoins: () => this.bouger('a', -0.1),
      aPlus: () => this.bouger('a', 0.1),
      bMoins: () => this.bouger('b', -0.1),
      bPlus: () => this.bouger('b', 0.1),
      appliquer: () =>
        ed.sel
          ? this.poser([...cs, { a: ed.a, b: ed.b }], false)
          : set({ edit: { ...ed, ...this.zone(ed.total, [...cs, ...bs]), sel: true, curseur: null }, alerte: false }),
      apNom: ed && ed.sel ? 'Couper la partie blanche' : cs.length + bs.length ? 'Choisir un autre passage' : 'Choisir un passage',
      coupes: [
        ...cs.map((c, i) => ({
          c,
          q: 'Coupé ',
          fond: rouge,
          texte: blanc,
          rendre: () =>
            this.poser(
              cs.filter((_, j) => j !== i),
              ed.sel,
            ),
        })),
        ...bs.map((c, i) => ({
          c,
          q: 'Bip ',
          fond: '#A5A2FF',
          texte: noir,
          rendre: () =>
            this.poserBips(
              bs.filter((_, j) => j !== i),
              ed.sel,
            ),
        })),
      ]
        .sort((x, y) => x.c.a - y.c.a)
        .map((x) => ({
          ...x,
          nom: x.q + this.dixieme(x.c.a) + ' à ' + this.dixieme(x.c.b),
          aide: 'Remettre le passage de ' + this.dixieme(x.c.a) + ' à ' + this.dixieme(x.c.b),
        })),
      entier: () => {
        this.maj(ed.id, { sec: Math.round(ed.total), total: ed.total, coupes: [], bips: [] });
        set({ edit: { ...ed, ...this.zone(ed.total, []), sel: false, curseur: null, dernier: null }, alerte: false });
      },
      eLancer: () => {
        this.jouer(ed.id);
        this.setState({ edit: null });
      },
      fermer: () => set({ edit: null }),
      parSelection: s.boucle === 1,
      cCoche: s.cours.sel !== false,
      cCocher: () => set({ cours: { ...s.cours, sel: s.cours.sel === false } }),
      boucles: [
        ['Non', 0, 1],
        ['Cette chanson', 2, 2],
        ['Chansons cochées', 1, 2.4],
      ].map((b) => ({
        nom: b[0],
        l: b[2],
        actif: s.boucle === b[1],
        fond: s.boucle === b[1] ? noir : jaune,
        texte: s.boucle === b[1] ? jaune : noir,
        choisir: () => set({ boucle: b[1] }),
      })),
      bandeau: s.direct || s.parle ? rouge : jaune,
      bandeauTexte: s.direct || s.parle ? blanc : noir,
      toucheBas: undefined,
      toucheHaut: undefined,
      perteFocus: undefined,
      direct: s.direct,
      niveau: this.emission?.niveau,
      micOuvert: s.parle && s.relais === 'pret',
      enr: s.enr,
      enregistrer: () => this.enregistrer(),
      eFond: s.enr ? rouge : blanc,
      eTexte: s.enr ? blanc : noir,
      eRond: s.enr ? blanc : rouge,
      eIcone: s.enr ? 'M4 4H18V18H4Z' : 'M11 3A8 8 0 1 1 11 19A8 8 0 1 1 11 3Z',
      eNom: s.enr ? 'Arrêter, ' + this.duree(s.sec) : s.tel ? 'Enregistrer' : 'Enregistrer l’émission',
      eCourt: s.enr ? this.duree(s.sec) : 'Enregistrer',
      eAide: Enregistreur.possible()
        ? 'Elles apparaîtront ici dès que tu arrêtes l’enregistrement, en vidéo et en son.'
        : 'L’enregistrement ne marche pas sur iPhone, iPad ni Safari. Ouvre la régie dans Chrome, sur ordinateur ou Android.',
      recs: s.recs.map((e) => {
        const maj = (x) => set({ recs: s.recs.map((o) => (o.id === e.id ? { ...o, ...x } : o)) });
        const propre = e.nom.replace(/[^\p{L}\d ._-]+/gu, ' ').trim() || 'Emission';
        return {
          ...e,
          fVideo: propre + '.' + e.ev,
          fAudio: propre + '.' + e.ea,
          info: this.duree(e.sec) + ', vidéo de ' + Math.max(1, Math.round(e.taille / 1e6)) + ' Mo',
          renommer: (x) => maj({ nom: x.target.value }),
          sNom: e.sur ? 'Confirmer la suppression' : 'Retirer de la liste',
          supprimer: () => {
            if (!e.sur) return maj({ sur: true });
            [e.video, e.audio].forEach((u) => URL.revokeObjectURL(u));
            set({ recs: s.recs.filter((o) => o.id !== e.id) });
          },
        };
      }),
      parle: s.parle,
      pFond: s.parle ? rouge : blanc,
      pTexte: s.parle ? blanc : noir,
      pNom: s.parle && s.relais === 'pret' ? 'Tu es à l’antenne' : s.direct && s.relais !== 'pret' ? 'Connexion…' : 'Parler',
      pAide: aideMicro(true),
      rond: s.parle ? rouge : jaune,
      rondTrait: s.parle ? blanc : noir,
      tNom: s.parle && s.relais === 'pret' ? 'À l’antenne' : s.direct && s.relais !== 'pret' ? 'Connexion…' : 'Maintiens pour parler',
      tAide: aideMicro(false),
      boutonBas: (e) => {
        if (e.button) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* Vieux navigateur : l'appui marche quand même. */
        }
        this.prendre();
      },
      boutonHaut: () => this.lacher(false),
      boutonAnnule: () => this.lacher(true),
      boutonClavier: (e) => {
        if (e.detail === 0) set(s.parle ? { parle: false } : { direct: true, parle: true });
      },
      retourner: () => set({ avantCam: !s.avantCam }),
      camNom: s.avantCam ? 'Caméra avant' : 'Caméra arrière',
      mCourt: !s.monitor || s.retour === 'bloque' ? 'Écouter' : s.retour === 'charge' && s.lecture ? 'Charge…' : 'Couper',
      mFond: s.monitor && s.retour !== 'bloque' ? '#030304' : '#0D069B',
      statut: s.tel
        ? s.direct
          ? 'En direct'
          : s.lecture
            ? 'Musique'
            : 'Arrêtée'
        : s.direct
          ? 'En direct'
          : s.parle
            ? 'Tu parles sur la musique'
            : s.lecture
              ? 'Musique automatique'
              : 'Musique arrêtée',
      antenneNom: s.direct ? 'Rendre l’antenne' : 'Prendre l’antenne',
      antenne: () => (s.direct ? this.rendre() : set({ direct: true })),
      file: s.file.map((t, i) => ({
        ...t,
        ...rang(t),
        champ: 'coche-' + t.id,
        coche: t.sel !== false,
        cocher: () => set({ file: s.file.map((x) => (x.id === t.id ? { ...x, sel: x.sel === false } : x)) }),
        aideCoche: 'Garder ' + t.nom + ' dans la boucle',
        monter: () => {
          if (!i) return;
          const f = s.file.slice();
          [f[i - 1], f[i]] = [f[i], f[i - 1]];
          set({ file: f });
        },
        retirer: () => set({ file: s.file.filter((x) => x.id !== t.id) }),
      })),
      auditeurs: `${s.auditeurs} auditeur${s.auditeurs > 1 ? 's' : ''}`,
      pret: PRET,
      sansSon: PRET.voix ? 'Musique arrêtée : le public n’entend que ton micro.' : 'Musique arrêtée : le public n’entend plus rien.',
      pistes: ['Micro', 'Musique'].map((nom, i) => ({
        nom,
        id: 'piste-' + i,
        v: s.v[i],
        regler: (e) => set({ v: s.v.map((x, j) => (j === i ? +e.target.value : x)) }),
      })),
      pasVoix: !PRET.voix,
      bEtatVu: PRET.camera ? (P === 'Caméra' && s.bAnt ? 'À l’antenne : ' + s.bAnt.haut : 'Aucune bande à l’antenne') : '',
      flux: s.flux,
      volM: s.v[1],
      reglerM: (e) => set({ v: [100, +e.target.value, 100] }),
      monitor: s.monitor,
      mNom: !s.monitor
        ? 'Écouter le retour'
        : s.retour === 'bloque'
          ? 'Son bloqué, appuie ici'
          : s.retour === 'charge' && s.lecture
            ? 'Le son charge…'
            : 'Couper le retour',
      mIcone:
        s.monitor && s.retour !== 'bloque'
          ? 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'
          : 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5',
      mBascule: () => {
        this.retourCoupe = s.monitor && s.retour !== 'bloque';
        if (s.monitor) this.lecteur.arreter();
        if (!this.retourCoupe) this.lecteur.demarrer();
        this.setState({ monitor: !this.retourCoupe, retour: '' });
      },
      envoi: s.envoi,
      avis: s.avis,
      fermerAvis: () => set({ avis: '' }),
      msg,
      lireReactions: () => (this.state.direct ? this.state.reactions : null),
      bas: s.bas,
      ongletsBas: [
        ['Musique', 'Musique'],
        ['Invités', attend ? `Invités, ${attend} demande${attend > 1 ? 's' : ''}` : s.invites.length ? `Invités (${s.invites.length})` : 'Invités'],
        ['Messages', msg.nouveaux ? `Messages (${msg.nouveaux})` : 'Messages'],
        ['Scène', 'Modifier la scène'],
        ['Bandes', 'Bandes et logo'],
        ['Son', 'Son'],
        ['Émissions', 'Émissions'],
      ].map(([cle, nom]) => ({ cle, nom, actif: s.bas === cle, choisir: () => { set({ bas: cle, ...(cle === 'Scène' && sc ? { sEdit: true } : {}) }); if (cle === 'Messages') this.releverMessages(true); } })),
      onglets: Object.keys(ONGLETS).map((n) => ({
        nom: n,
        d: ONGLETS[n],
        actif: s.vue === n,
        c: s.vue === n ? jaune : '#D6D7E0',
        plus: n === 'Messages' ? msg.nouveaux : n === 'Invités' ? attend : 0,
        aller: () => { set({ vue: n }); if (n === 'Messages') this.releverMessages(true); },
      })),
      vA: s.vue === 'Antenne',
      vS: s.vue === 'Scènes',
      vI: s.vue === 'Invités',
      vM: s.vue === 'Musique',
      vP: s.vue === 'Messages',
      vE: s.vue === 'Émissions',
      fileVide: !s.file.length,
      regPre: s.reg,
      pasRegPre: !s.reg,
      regB: false,
      ouvrirReg: () => set({ reg: !s.reg }),
      regFond: s.reg ? blanc : '#3A3B48',
      regTrait: s.reg ? noir : blanc,
    };
  }
}
