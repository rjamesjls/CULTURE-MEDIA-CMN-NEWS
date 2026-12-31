// Micro, écoute et liaison avec l'atelier de calcul pour la voix off.
import { FE } from './traitement';

// Niveau d'une entrée : volume moyen et crête, en décibels.
function mesurer(a, w) { a.getFloatTimeDomainData(w); let s = 0, m = 0; for (const x of w) { s += x * x; if (Math.abs(x) > m) m = Math.abs(x); } return { rms: 10 * Math.log10(s / w.length + 1e-10), crete: 20 * Math.log10(m + 1e-6) }; }

/** Demandes numérotées vers l'atelier. Un rendu dépassé rend null. */
export class Atelier {
  constructor(surPart = () => {}) {
    this.w = new Worker(new URL('./voix.worker.js', import.meta.url), { type: 'module' });
    this.attente = new Map(); this.n = 0;
    this.w.onmessage = ({ data: d }) => {
      if (d.part !== undefined) return surPart(d.part);
      const a = this.attente.get(d.n); this.attente.delete(d.n);
      if (!a) return;
      if (d.erreur) a.non(new Error(d.erreur)); else a.ok(d.saute ? null : d);
    };
    this.w.onerror = () => { this.attente.forEach((a) => a.non(new Error('Le calcul s’est arrêté. Recharge la page, ton projet est gardé.'))); this.attente.clear(); };
  }
  dire(quoi, d = {}, passe = []) { return new Promise((ok, non) => { this.attente.set(++this.n, { ok, non }); this.w.postMessage({ quoi, n: this.n, ...d }, passe); }); }
  fermer() { this.w.terminate(); }
}

export async function convertir(canaux, frequence) {
  if (frequence === FE) return canaux;
  const n = Math.max(1, Math.round((canaux[0].length * FE) / frequence)), o = new OfflineAudioContext(canaux.length, n, FE);
  const b = o.createBuffer(canaux.length, canaux[0].length, frequence); canaux.forEach((c, i) => b.copyToChannel(c, i));
  const s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start();
  const r = await o.startRendering(); return canaux.map((_, i) => r.getChannelData(i).slice());
}
export async function decoder(octets) {
  try { const b = await new OfflineAudioContext(2, 1, FE).decodeAudioData(octets); return Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i).slice()); } catch { throw new Error('Ce fichier ne peut pas être lu. Essaie un MP3, un WAV ou un M4A.'); }
}
const energie = (x) => { let s = 0; for (let i = 0; i < x.length; i += 7) s += x[i] * x[i]; return s; };
/** Une voix est en mono : si le micro n'est que d'un côté, on garde ce côté à son vrai niveau. */
export function enMono([a, b]) {
  if (!b) return a;
  const ea = energie(a), eb = energie(b);
  if (ea > eb * 16) return a;
  if (eb > ea * 16) return b;
  return a.map((v, i) => (v + b[i]) / 2);
}

/** Garde les deux côtés s'ils sont vraiment différents, sinon passe en mono. */
export function enStereo([a, b]) {
  if (!b) return [a];
  let d = 0; for (let i = 0; i < a.length; i += 7) d += (a[i] - b[i]) ** 2;
  return d <= (energie(a) + energie(b)) * 1e-5 ? [a] : [a, b];
}
/** Un micro branché d'un seul côté donne une voix dans une seule oreille. */
export const unSeulCote = ([a, b]) => { if (!b) return false; const x = energie(a), y = energie(b); return x > y * 200 || y > x * 200; };

const REFUS = { NotAllowedError: 'Autorise le micro dans ton navigateur, puis réessaie.', NotFoundError: 'Je ne trouve pas de micro sur cet appareil.', NotReadableError: 'Une autre application utilise déjà ce micro. Ferme-la, puis réessaie.', OverconstrainedError: 'Ce micro n’est plus branché. Choisis-en un autre.' };
export const DUREE_MAX = 20 * 60;

export class Micro {
  // `propre` : le téléphone nettoie lui-même le son, pour un auditeur qui parle au milieu du bruit.
  constructor({ surNiveau, surFin, max = DUREE_MAX, propre = false }) { Object.assign(this, { surNiveau, surFin, max, propre }); }
  // À appeler pendant un clic. Le son est pris brut : le nettoyage se fait ensuite, et reste réglable.
  async ouvrir(appareil) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Ce navigateur ne donne pas accès au micro. Ouvre la page dans Safari ou Chrome.');
    this.fermer();
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    void this.ctx.resume();
    try {
      this.flux = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: appareil ? { exact: appareil } : undefined, channelCount: { ideal: 2 }, echoCancellation: this.propre, noiseSuppression: this.propre, autoGainControl: this.propre } });
      await this.ctx.audioWorklet.addModule('/antenne/voix-worklet.js');
    } catch (e) { this.fermer(); throw new Error(REFUS[e.name] || 'Le micro ne s’ouvre pas. Réessaie.'); }
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const s = this.ctx.createMediaStreamSource(this.flux);
    this.noeud = new AudioWorkletNode(this.ctx, 'voix', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'clamped-max', channelInterpretation: 'discrete' });
    this.noeud.port.onmessage = ({ data }) => {
      // Seize crêtes par paquet : assez fin pour dessiner la prise pendant qu'on parle.
      const pics = new Float32Array(16); let m = 0;
      for (const c of data) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]), k = i >> 8; if (v > pics[k]) pics[k] = v; if (v > m) m = v; }
      this.surNiveau(m);
      if (!this.paquets) return;
      for (const v of pics) this.pics.push(v);
      this.paquets.push(data);
      if ((this.paquets.length * 4096) / this.ctx.sampleRate > this.max) this.surFin(`La prise a atteint ${Math.round(this.max / 60)} minute${this.max > 60 ? 's' : ''} : je l’ai arrêtée et gardée.`);
    };
    // Le même vu-mètre que pour l'écoute, sur le micro.
    const d = this.ctx.createChannelSplitter(2); s.connect(d);
    this.vus = Array.from({ length: Math.min(2, s.channelCount) }, (_, c) => { const a = this.ctx.createAnalyser(); a.fftSize = 2048; d.connect(a, c); return a; });
    s.connect(this.noeud).connect(this.ctx.destination); // sortie muette, mais elle garde le nœud en marche
    this.flux.getAudioTracks()[0].onended = () => this.paquets && this.surFin('Le micro a été débranché : j’ai gardé ce qui était enregistré.');
  }
  vu() { if (!this.vus) return null; this.W ||= new Float32Array(2048); const v = this.vus.map((a) => mesurer(a, this.W)); return v[1] ? v : [v[0], v[0]]; }
  /** Une crête toutes les `pas` secondes. */
  get pas() { return 256 / (this.ctx?.sampleRate || FE); }
  commencer() { this.pics = []; this.paquets = []; this.debut = performance.now(); }
  async finir(stereo) {
    // Le dernier paquet est encore en route quand on appuie sur Arrêter.
    await new Promise((r) => setTimeout(r, 110));
    const p = this.paquets || [], fe = this.ctx.sampleRate; this.paquets = null;
    const canaux = [0, 1].map((c) => { const x = new Float32Array(p.length * 4096); p.forEach((q, i) => x.set(q[c], i * 4096)); return x; });
    this.fermer();
    if (!p.length) return null;
    const r = await convertir(canaux, fe);
    return stereo ? enStereo(r) : [enMono(r)];
  }
  fermer() { this.vus = null; this.paquets = null; this.flux?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); void this.ctx?.close().catch(() => {}); this.flux = this.ctx = null; }
}

export class Ecouteur {
  constructor(surFin) { this.surFin = surFin; }
  // À appeler pendant un clic, pour iPhone.
  pret() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AC();
      this.analyse = Object.assign(this.ctx.createAnalyser(), { fftSize: 4096, smoothingTimeConstant: 0.8, minDecibels: -95, maxDecibels: -15 });
      this.analyse.connect(this.ctx.destination);
      // Un vu-mètre par côté
      const d = this.ctx.createChannelSplitter(2); this.entree = this.ctx.createGain(); this.entree.connect(this.analyse); this.entree.connect(d);
      this.vus = [0, 1].map((c) => { const a = this.ctx.createAnalyser(); a.fftSize = 2048; d.connect(a, c); return a; });
    }
    void this.ctx.resume();
    return this.ctx;
  }
  /** Son en cours d'écoute, en dB par fréquence ; null à l'arrêt. */
  spectre() { if (!this.source) return null; this.S ||= new Uint8Array(this.analyse.frequencyBinCount); this.analyse.getByteFrequencyData(this.S); return { v: this.S, hz: this.ctx.sampleRate / this.analyse.fftSize }; }
  vu() { if (!this.source) return null; this.W ||= new Float32Array(2048); return this.vus.map((a) => mesurer(a, this.W)); }
  charger(canaux) {
    if (!canaux?.[0].length) { this.stop(); this.son = null; return; }
    const reprise = this.source && this.position();
    this.canaux = canaux; this.son = null;
    if (reprise !== null && reprise !== undefined && reprise !== false) this.jouer(this.boucle ? Math.max(this.boucle[0], reprise) : reprise, this.fin === Infinity ? undefined : this.fin, !!this.boucle);
  }
  jouer(de = 0, a, boucle = false) {
    const zone = boucle ? this.boucle || [de, a ?? Infinity] : null;
    const ctx = this.pret();
    this.stop();
    if (!this.canaux) return;
    this.boucle = zone;
    if (!this.son) { this.son = ctx.createBuffer(this.canaux.length, this.canaux[0].length, FE); this.canaux.forEach((c, i) => this.son.copyToChannel(c, i)); }
    if (de >= this.son.duration - 0.02) de = 0;
    const s = (this.source = ctx.createBufferSource());
    s.buffer = this.son; s.connect(this.entree);
    if (zone) { s.loop = true; s.loopStart = zone[0]; s.loopEnd = Math.min(zone[1], this.son.duration); }
    this.t0 = ctx.currentTime - de; this.fin = a ?? Infinity;
    s.onended = () => { if (this.source === s) { this.source = null; this.surFin(Math.min(this.fin, this.son?.duration || 0)); } };
    if (zone || a === undefined) s.start(0, de); else s.start(0, de, Math.max(0.02, a - de));
  }
  /** Autres pistes pendant une prise. Rend le retard à rattraper, en secondes. */
  accompagner(canaux, de, boucle) {
    const ctx = this.pret(), b = ctx.createBuffer(2, canaux[0].length, FE); canaux.forEach((c, i) => b.copyToChannel(c, i));
    const s = (this.autre = ctx.createBufferSource()); s.buffer = b; s.connect(this.entree);
    if (boucle) { s.loop = true; s.loopStart = boucle[0]; s.loopEnd = Math.min(boucle[1], b.duration); }
    if (de < b.duration) s.start(0, de);
    return (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
  }
  position() {
    if (!this.source) return null;
    const t = this.ctx.currentTime - this.t0;
    if (this.boucle) { const a = this.boucle[0], n = Math.min(this.boucle[1], this.son.duration) - a; return t < a + n ? Math.max(0, t) : a + ((t - a) % n); }
    return Math.max(0, Math.min(this.son.duration, t));
  }
  stop() { try { this.autre?.stop(); } catch { /* pas lancé */ } this.autre = null; const s = this.source; this.source = null; this.boucle = null; if (s) { s.onended = null; try { s.stop(); } catch { /* déjà arrêté */ } } }
  fermer() { this.stop(); void this.ctx?.close().catch(() => {}); this.ctx = null; }
}
