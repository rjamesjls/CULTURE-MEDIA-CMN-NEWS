// Lecteur de la radio : joue à la bonne seconde ce que dit le moteur (programme.js).
// Les fondus, les coupes et les bips se font ici, chez l'auditeur : aucun fichier n'est refabriqué.
import { vocalEnCours } from './public';
import { INVITES_MAX, situer, dansLeFichier, estBip, passages } from './programme';

const SILENCE = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';
const PREPARER = 15; // secondes avant la fin pour charger le titre suivant
const ECART = 0.7; // décalage toléré avant de se recaler
const adresse = (id) => `/api/afoluku-radio/audio/${id}`;
const cleDe = (t) => `${t.uid}:${t.tours || 0}`;
const borner = (v) => Math.max(0, Math.min(1, v));

// Sur iPhone et iPad, le volume et l'analyse du son sont gérés par l'appareil.
export const appareilApple = () => typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** Ce qui doit s'entendre à cet instant : fonction pure, testée à part. */
export function voix(prog, maintenant) {
  const ici = situer(prog, maintenant), v = vocalEnCours(prog, maintenant);
  // Vocal d'un auditeur, chargé un peu avant de partir.
  const vocal = v ? [{ cle: `vocal:${v.id}:${v.de}`, url: `/api/antenne/messages/${v.id}`, x: Math.max(0, v.x), gain: 1, titre: null, vocal: true, attente: v.x < 0 }] : [];
  if (!ici || prog.pause) return { ici, voix: vocal };
  const cours = ici.titres[0];
  const suivant = ici.titres[1];
  const liste = [...vocal];
  if (ici.jingle) {
    liste.push({ cle: `jingle:${cleDe(cours)}`, id: ici.jingle.id, x: ici.jingle.pos, gain: 1, titre: null });
  } else {
    const f = ici.avant;
    liste.push({ cle: cleDe(cours), id: cours.id, x: dansLeFichier(cours, ici.pos), gain: f ? borner(1 - f.reste / f.fondu) : 1, titre: cours });
    if (f) liste.push({ cle: cleDe(f.titre), id: f.titre.id, x: dansLeFichier(f.titre, f.pos), gain: borner(f.reste / f.fondu), titre: f.titre });
  }
  if (suivant && prog.boucle !== 2 && ici.finA - maintenant < PREPARER * 1000) {
    const cle = cleDe(suivant);
    if (!liste.some((v) => v.cle === cle)) liste.push({ cle, id: suivant.id, x: dansLeFichier(suivant, 0), gain: 0, titre: suivant, attente: true });
  }
  return { ici, voix: liste };
}

export class Lecteur {
  constructor({ programme, maintenant, surEtat = () => {}, versFlux = false }) {
    // `versFlux` : le son part dans un enregistrement au lieu des haut-parleurs.
    Object.assign(this, { programme, maintenant, surEtat, versFlux });
    this.volume = 1;
    this.baisse = 1; // baisse personnelle, par exemple pendant une préécoute
    this.niveau = 1;
    this.actif = false;
    this.pistes = [];
    this.voix = { hote: {}, ...Object.fromEntries(Array.from({ length: INVITES_MAX }, (_, i) => [`invite${i}`, {}])) };
    this.ecran = null;
  }

  // À appeler pendant un clic : les navigateurs refusent le son sans geste de l'auditeur.
  demarrer() {
    if (this.actif) return;
    this.actif = true;
    if (!this.pistes.length) this.creerPistes();
    this.pistes.forEach((p) => {
      p.el.src = SILENCE;
      p.el.play()?.then(() => { if (!p.cle) p.el.pause(); }).catch(() => {});
    });
    // Ces éléments attendent les voix du direct : lancés pendant le clic, ils pourront jouer plus tard sans nouveau geste.
    for (const v of Object.values(this.voix)) {
      v.el ||= Object.assign(document.createElement('audio'), { playsInline: true });
      if (!v.flux) { v.el.src = SILENCE; v.el.play()?.catch(() => {}); } else this.poserVoix(v);
    }
    this.ctx?.resume();
    this.minuterie = setInterval(() => this.tour(), 100);
    this.tour();
  }

  arreter() {
    this.actif = false;
    clearInterval(this.minuterie);
    this.pistes.forEach((p) => this.liberer(p));
    this.bip(false);
    Object.values(this.voix).forEach((v) => v.el?.pause());
    this.surEtat({ joue: false });
  }

  // Voix du direct : `hote` pour l'animateur, `invite0` à `invite3` pour les invités. Ailleurs que sur iPhone elles
  // passent par l'analyse, pour animer les ondes.
  brancherVoix(flux, qui = 'hote') {
    const v = this.voix[qui];
    if (v.flux === flux) return;
    v.flux = flux;
    if (v.el) this.poserVoix(v);
  }
  // Chaque invité garde sa place tant qu'il est là : les autres ne sont pas coupés quand l'un part.
  brancherInvites(liste) {
    const places = Object.keys(this.voix).filter((k) => k !== 'hote');
    places.forEach((k) => { const v = this.voix[k]; if (v.id && !liste.some((x) => x.id === v.id)) { v.id = null; this.brancherVoix(null, k); } });
    liste.forEach((x) => {
      const k = places.find((y) => this.voix[y].id === x.id) || places.find((y) => !this.voix[y].id);
      if (!k) return;
      Object.assign(this.voix[k], { id: x.id, volume: x.volume });
      this.brancherVoix(x.flux, k);
    });
  }
  poserVoix(v) {
    v.source?.disconnect();
    v.source = null;
    v.el.removeAttribute('src');
    v.el.srcObject = v.flux;
    if (!v.flux || !this.actif) return;
    if (this.ctx) {
      v.el.muted = true; // Chrome n'ouvre le flux que s'il est aussi posé sur un élément.
      v.gain ||= this.ctx.createGain();
      v.gain.connect(this.analyse);
      v.source = this.ctx.createMediaStreamSource(v.flux);
      v.source.connect(v.gain);
    }
    v.el.play()?.catch(() => { this.bloque = true; });
  }

  detruire() {
    this.arreter();
    this.viderPistes();
    this.brancherVoix(null);
    this.brancherInvites([]);
    this.ctx?.close();
    this.ctx = null;
  }

  // Passer du son à la vidéo : la vidéo porte alors le son, le fichier n'est chargé qu'une fois.
  montrer(ecran) {
    if (this.ecran === ecran) return;
    this.ecran = ecran;
    const jouait = this.actif;
    if (jouait) { clearInterval(this.minuterie); this.actif = false; }
    this.viderPistes();
    if (jouait) this.demarrer();
  }

  // Image du clip posée dans une autre image : une vidéo muette suit le son sans jamais l'interrompre.
  // iPhone refuse un nouvel élément sonore sans geste de l'auditeur ; une vidéo muette passe toujours.
  suivreMiroir(liste) {
    const el = this.miroir;
    if (!el) return;
    const v = liste.find((x) => x.titre && !x.attente);
    const p = v && this.pistes.find((x) => x.cle === v.cle);
    if (!p || !v.titre.mime?.startsWith('video/')) { if (!el.paused) el.pause(); el.style.opacity = '0'; return; }
    el.style.opacity = '1';
    if (this.cleMiroir !== v.cle || !el.src) { this.cleMiroir = v.cle; this.miroirVu = 0; el.src = adresse(v.id); el.currentTime = p.el.currentTime; }
    const t = performance.now();
    if (!el.seeking && Math.abs(el.currentTime - p.el.currentTime) > 0.35 && t - this.miroirVu > 2500) { this.miroirVu = t; el.currentTime = p.el.currentTime + 0.1; }
    if (el.paused) el.play()?.catch(() => {});
  }

  creerPistes() {
    if (!appareilApple() && !this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.analyse = this.ctx.createAnalyser();
        this.analyse.fftSize = 2048;
        this.analyse.smoothingTimeConstant = 0.72;
        this.analyse.minDecibels = -85;
        this.analyse.maxDecibels = -18;
        this.bus = this.versFlux ? this.ctx.createMediaStreamDestination() : this.ctx.destination;
        this.analyse.connect(this.bus);
      } catch { this.ctx = null; }
    }
    this.pistes = [0, 1, 2, 3].map(() => {
      const el = document.createElement(this.ecran ? 'video' : 'audio');
      el.preload = 'auto';
      el.playsInline = true;
      const piste = { el, cle: null, recale: 0 };
      if (this.ctx) {
        el.crossOrigin = 'anonymous';
        piste.source = this.ctx.createMediaElementSource(el);
        piste.source.connect(this.analyse);
      }
      if (this.ecran) {
        el.setAttribute('aria-label', 'Vidéo du titre en cours');
        Object.assign(el.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain', opacity: '0' });
        this.ecran.appendChild(el);
      }
      return piste;
    });
  }

  viderPistes() {
    this.pistes.forEach((p) => { this.liberer(p); p.source?.disconnect(); p.el.remove(); });
    this.pistes = [];
  }

  liberer(p) {
    p.cle = null;
    p.el.pause();
    if (p.el.src) { p.el.removeAttribute('src'); p.el.load(); }
  }

  tour() {
    const prog = this.programme();
    if (!prog || !this.actif) return;
    if (prog.debut !== this.debutVu) {
      // La régie a avancé ou reculé dans le titre : on se recale tout de suite.
      this.debutVu = prog.debut;
      this.pistes.forEach((p) => { p.tolere = ECART; p.recale = 0; });
    }
    const { ici, voix: liste } = voix(prog, this.maintenant());
    const cles = new Set(liste.map((v) => v.cle));
    this.pistes.forEach((p) => { if (p.cle && !cles.has(p.cle)) this.liberer(p); });

    // `parle` vient du relais chez l'auditeur (immédiat), du programme dans la régie.
    // `silence` : dans la régie sans casque, les haut-parleurs se taisent quand le micro est ouvert.
    const parole = (this.parle ?? prog.parle) || prog.invites?.some((x) => x.micro);
    this.muetVocal = !!this.silence && !!parole;
    const cible = this.baisse * (parole ? (this.silence ? 0 : 0.15) : liste.some((x) => x.vocal && !x.attente) ? 0.15 : 1);
    this.efface = appareilApple() && cible < 0.5; // iPhone : volume non réglable, la musique se tait
    for (const v of Object.values(this.voix)) {
      if (v.gain) v.gain.gain.value = this.volume * ((v.volume ?? 100) / 100);
      if (v.id && v.el && !this.ctx) v.el.muted = !v.volume;
    }
    this.niveau += (cible - this.niveau) * 0.35;
    if (Math.abs(cible - this.niveau) < 0.01) this.niveau = cible;

    let bip = false;
    for (const v of liste) {
      const p = this.pistes.find((x) => x.cle === v.cle) || this.pistes.find((x) => !x.cle);
      if (!p) continue;
      if (p.cle !== v.cle) {
        p.cle = v.cle;
        p.recale = 0;
        p.avance = 0;
        p.tolere = ECART;
        p.attend = 0;
        p.el.src = v.url || adresse(v.id);
        p.el.currentTime = v.x;
      }
      this.regler(p, v, prog);
      if (v.titre && !v.attente && estBip(v.titre, p.el.currentTime)) bip = true;
    }
    this.bip(bip, prog);
    this.suivreMiroir(liste);
    this.surEtat({ joue: true, ici, bloque: this.bloque, charge: liste.some((v) => !v.attente && this.pistes.find((p) => p.cle === v.cle)?.el.readyState < 3) });
  }

  regler(p, v, prog) {
    const el = p.el;
    if (this.ecran) el.style.opacity = v.attente || !v.titre ? '0' : String(v.gain);
    if (v.attente) { if (!el.paused) el.pause(); return; }
    el.muted = v.vocal ? this.muetVocal || !this.volume : this.efface || (!!v.titre && estBip(v.titre, el.currentTime));
    el.volume = borner(v.vocal ? this.volume * Math.min(1, this.baisse) : v.gain * this.volume * this.niveau * ((prog.musique ?? 100) / 100));
    const t = performance.now();
    // Réseau lent : on vise un peu plus loin, du temps qu'a pris le dernier chargement, et on tolère
    // plus d'écart à chaque essai. Sans cela le lecteur se recalerait sans fin et resterait muet.
    if (p.attend && !el.seeking && el.readyState >= 3) {
      p.avance = Math.min(8, (t - p.attend) / 1000);
      p.attend = 0;
    }
    if (el.readyState >= 1 && !el.seeking && !p.attend) {
      const coupe = v.titre && !passages(v.titre).some((g) => el.currentTime >= g.a - 0.15 && el.currentTime < g.b);
      const ecart = Math.abs(el.currentTime - v.x);
      // Un saut voulu depuis la régie dépasse toujours la tolérance : on repart alors de zéro.
      if (ecart > 15) p.tolere = ECART;
      if (ecart > p.tolere ? t - p.recale > 2500 : coupe && t - p.recale > 400) {
        if (!coupe) p.tolere = Math.min(12, p.tolere * 2);
        p.recale = t;
        p.attend = t;
        const vise = v.x + (coupe ? 0 : p.avance);
        el.currentTime = v.titre && vise > v.titre.total - 1 ? v.x : vise;
      }
      // Petit écart : on rattrape sans coupure, en jouant à peine plus vite ou moins vite.
      const reste = v.x - el.currentTime;
      const vitesse = Math.abs(reste) > 0.04 && Math.abs(reste) < 13 ? 1 + Math.max(-0.05, Math.min(0.05, reste * 0.15)) : 1;
      if (Math.abs(el.playbackRate - vitesse) > 0.004) el.playbackRate = vitesse;
    }
    if (el.paused && !el.ended) {
      el.play()?.then(() => { this.bloque = false; }).catch((e) => { if (e.name === 'NotAllowedError') this.bloque = true; });
    }
  }

  bip(oui, prog) {
    if (oui && !this.osc && this.ctx) {
      const o = this.osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = 1000;
      g.gain.value = 0.3 * ((prog.volBip ?? 25) / 100) * this.volume * this.niveau;
      o.connect(g).connect(this.bus);
      o.start();
    } else if (!oui && this.osc) { this.osc.stop(); this.osc = null; }
  }

  // Hauteurs (0 à 1) pour les ondes, ou null si l'appareil ne permet pas l'analyse.
  spectre(n) {
    if (!this.analyse || !this.actif) return null;
    const F = (this.F ||= new Uint8Array(this.analyse.frequencyBinCount));
    const hz = this.ctx.sampleRate / this.analyse.fftSize;
    this.analyse.getByteFrequencyData(F);
    return Array.from({ length: n }, (_, i) => {
      const a = Math.max(1, Math.round((45 * 260 ** (i / n)) / hz));
      const b = Math.max(a + 1, Math.round((45 * 260 ** ((i + 1) / n)) / hz));
      let v = 0;
      for (let k = a; k < b; k++) v = Math.max(v, F[k] || 0);
      return Math.min(1, (v / 255) ** 1.15 * (1 + (0.6 * i) / n));
    });
  }
}
