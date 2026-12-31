// Voix et caméra en direct, par LiveKit. La musique n'y passe pas : elle reste lue par chaque auditeur,
// le relais ne sert donc que pendant que l'animateur a pris l'antenne.
import { api } from '@/lib/afoluku-radio/audio';

const REFUS = {
  NotAllowedError: (quoi) => `Le navigateur n’a pas le droit d’utiliser ${quoi}. Autorise-le dans ses réglages, puis réessaie.`,
  NotFoundError: (quoi) => `Je ne trouve pas ${quoi} sur cet appareil.`,
  NotReadableError: (quoi) => `Une autre application utilise déjà ${quoi}. Ferme-la, puis réessaie.`,
};
const expliquer = (e, quoi) => new Error(REFUS[e.name]?.(quoi) || e.message);

// Quand la connexion échoue, le serveur dit pourquoi.
async function raisonRelais(e) {
  const { relais } = await api('/api/antenne/direct').catch(() => ({}));
  return {
    absent: 'LiveKit n’est pas réglé dans Vercel.',
    cle: 'LiveKit refuse la clé enregistrée dans Vercel. Il faut la renouveler.',
    adresse: 'L’adresse LiveKit enregistrée dans Vercel n’existe plus.',
    quota: 'Le forfait LiveKit du mois est épuisé.',
    ok: `Ton réseau bloque la connexion du direct. Essaie en Wi-Fi ou en 4G. (${e?.message || 'connexion'})`,
  }[relais] || 'Le relais du direct ne répond pas. La musique continue, réessaie dans un instant.';
}

export async function ouvrirCamera(avant) {
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { facingMode: avant ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    throw expliquer(e, 'la caméra');
  }
}

/** Côté régie : envoie le micro et la caméra. */
export class Emission {
  constructor({ surEtat = () => {}, surCoupure = () => {}, surInvites = () => {} }) {
    Object.assign(this, { surEtat, surCoupure, surInvites });
    this.reserve = true; // hors direct, seuls les invités reçoivent l'animateur
    this.volume = 1;
    this.parle = false;
    this.piste = null; // image voulue à l'antenne
  }

  get ouverte() { return !!this.salle; }

  // `essai` change à chaque ouverture et fermeture : une ouverture dépassée s'arrête d'elle-même.
  async ouvrir(appareil) {
    if (this.salle || this.enCours) return;
    this.enCours = true;
    const essai = (this.essai = {});
    const valable = () => this.essai === essai;
    let salle;
    this.surEtat('connexion');
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx ||= new Ctx();
      void this.ctx.resume();
      if (!this.micro) {
        let micro;
        try {
          micro = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        } catch (e) { throw expliquer(e, 'le micro'); }
        if (!valable()) { micro.getTracks().forEach((t) => t.stop()); return; }
        this.micro = micro;
        this.source = this.ctx.createMediaStreamSource(micro);
        this.gain = this.ctx.createGain();
        this.gain.gain.value = this.volume;
        this.sortie = this.ctx.createMediaStreamDestination();
        this.mesure = this.ctx.createAnalyser();
        this.mesure.fftSize = 1024;
        this.source.connect(this.gain).connect(this.sortie);
        this.gain.connect(this.mesure);
        this.moi = this.ctx.createGain();
        this.moi.gain.value = 0;
        this.gain.connect(this.moi).connect(this.ctx.destination);
        this.appliquerEcoute();
      }
      const acces = await api('/api/antenne/direct', 'POST', { action: 'parler', appareil });
      const { Room, RoomEvent, Track, DisconnectReason } = await import('livekit-client');
      if (!valable()) return;
      this.Track = Track;
      salle = new Room({ dynacast: true });
      const invites = () => {
        if (!valable()) return;
        this.surInvites([...salle.remoteParticipants.values()].filter((x) => x.identity.startsWith('invite-')).map((x) => {
          const pistes = [...x.trackPublications.values()].filter((t) => t.track);
          const de = (genre) => pistes.find((t) => t.kind === genre);
          return { id: x.identity, nom: x.name || 'Invité', audio: x.metadata === 'audio', son: de('audio')?.track.mediaStreamTrack || null, image: (!de('video')?.isMuted && de('video')?.track.mediaStreamTrack) || null, muet: !de('audio') || de('audio').isMuted };
        }));
      };
      [RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted].forEach((e) => salle.on(e, invites));
      [RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected].forEach((e) => salle.on(e, () => this.appliquerReserve()));
      salle.on(RoomEvent.Reconnecting, () => valable() && this.surEtat('connexion'));
      salle.on(RoomEvent.Reconnected, () => valable() && this.surEtat('pret'));
      salle.on(RoomEvent.Disconnected, (raison) => {
        if (!valable() || this.salle !== salle) return;
        this.salle = null;
        this.voix = null;
        this.image = null;
        this.surCoupure(raison === DisconnectReason.DUPLICATE_IDENTITY);
      });
      try {
        await salle.connect(acces.url, acces.token);
      } catch (e) { throw new Error(await raisonRelais(e)); }
      // Le micro entre fermé : rien ne s'entend avant que l'animateur appuie sur Parler.
      const son = this.sortie.stream.getAudioTracks()[0];
      son.enabled = false;
      const voix = await salle.localParticipant.publishTrack(son, { source: Track.Source.Microphone, stopMicTrackOnMute: false });
      await voix.mute();
      if (!valable()) { void salle.disconnect(); return; }
      this.voix = voix;
      this.salle = salle;
      this.appliquerReserve();
      this.surEtat('pret');
      invites();
      this.appliquerVoix();
      this.appliquerImage();
    } catch (e) {
      void salle?.disconnect();
      if (valable()) { this.fermer(); throw e; }
    } finally {
      if (valable()) this.enCours = false;
    }
  }

  // Hors direct, la conversation reste entre la régie et ses invités.
  reserver(oui) {
    this.reserve = oui;
    this.appliquerReserve();
  }
  appliquerReserve() {
    if (!this.salle) return;
    const invites = [...this.salle.remoteParticipants.values()].filter((x) => x.identity.startsWith('invite-'));
    this.salle.localParticipant.setTrackSubscriptionPermissions(!this.reserve, invites.map((x) => ({ participantIdentity: x.identity, allowAll: true })));
  }

  // Les demandes s'enchaînent une par une, la dernière gagne.
  suite = Promise.resolve();
  file(travail) { this.suite = this.suite.then(travail).catch(() => {}); }

  parler(oui) {
    this.parle = oui;
    if (oui) void this.ctx?.resume();
    this.appliquerVoix();
    this.appliquerEcoute();
  }
  appliquerVoix() {
    this.file(async () => {
      if (!this.voix || this.voix.isMuted === !this.parle) return;
      await (this.parle ? this.voix.unmute() : this.voix.mute());
    });
  }

  montrer(piste) {
    if (this.piste === piste) return;
    this.piste = piste;
    this.appliquerImage();
  }
  appliquerImage() {
    this.file(async () => {
      const { salle, piste } = this;
      if (!salle || this.image === piste) return;
      if (this.image) await salle.localParticipant.unpublishTrack(this.image, false);
      this.image = null;
      if (!piste || piste.readyState === 'ended') return;
      await salle.localParticipant.publishTrack(piste, { source: this.Track.Source.Camera, simulcast: true });
      this.image = piste;
    });
  }

  // Force de la voix, de 0 à 1, telle que le micro la capte.
  niveau = () => {
    if (!this.mesure) return 0;
    const F = (this.F ||= new Float32Array(1024));
    this.mesure.getFloatTimeDomainData(F);
    let somme = 0;
    for (const x of F) somme += x * x;
    const db = 10 * Math.log10(somme / F.length + 1e-9);
    return Math.max(0, Math.min(1, (db + 55) / 45));
  };

  // Sa propre voix dans le casque, seulement micro ouvert. Sans casque ce serait un larsen : volume 0.
  entendre(volume) {
    this.volumeMoi = volume;
    this.appliquerEcoute();
  }
  appliquerEcoute() {
    this.moi?.gain.setTargetAtTime(this.parle ? this.volumeMoi || 0 : 0, this.ctx.currentTime, 0.02);
  }

  // Prévient le public qu'il y a du nouveau : il n'attend pas sa prochaine lecture.
  prevenir() {
    this.salle?.localParticipant.publishData(new Uint8Array([1]), { reliable: true }).catch(() => {});
  }

  regler(volume) {
    this.volume = volume;
    if (this.gain) this.gain.gain.value = volume;
  }

  fermer() {
    const { salle } = this;
    this.essai = null;
    this.enCours = false;
    this.salle = null;
    this.voix = null;
    this.image = null;
    this.piste = null;
    this.parle = false;
    void salle?.disconnect(false);
    this.micro?.getTracks().forEach((t) => t.stop());
    this.source?.disconnect();
    this.gain?.disconnect();
    this.moi?.disconnect();
    this.moi = null;
    this.micro = this.source = this.gain = this.sortie = this.mesure = null;
    void this.ctx?.close();
    this.ctx = null;
    this.surInvites([]);
    this.surEtat('');
  }
}

/** Côté public : reçoit la voix et la caméra tant que l'animateur a l'antenne. */
export class Reception {
  constructor({ surVoix, surParle, surImage, surNouveau = () => {}, acces = () => api('/api/antenne/direct', 'POST', { action: 'ecouter' }) }) {
    this.acces = acces;
    Object.assign(this, { surVoix, surParle, surImage, surNouveau });
    this.prochain = 0;
    this.echecs = 0;
  }

  // Appelée régulièrement : se connecte, se reconnecte ou s'en va selon le programme.
  suivre(oui) {
    if (!oui) { if (this.salle || this.enCours) this.fermer(); this.prochain = 0; this.echecs = 0; return; }
    if (this.salle || this.enCours || Date.now() < this.prochain) return;
    this.connecter();
  }

  async connecter() {
    this.enCours = true;
    const essai = (this.essai = {});
    const valable = () => this.essai === essai;
    let salle;
    try {
      const acces = await this.acces();
      const { Room, RoomEvent, Track } = await import('livekit-client');
      if (!valable()) return;
      salle = new Room({ adaptiveStream: true });
      // « hote » pour l'animateur, sinon l'identité de l'invité.
      const qui = (x) => (x?.identity?.startsWith('invite-') ? x.identity : 'hote');
      const micro = (pub, x) => pub?.source === Track.Source.Microphone && qui(x) === 'hote';
      salle.on(RoomEvent.TrackSubscribed, (piste, pub, x) => {
        if (!valable()) return;
        if (piste.kind === Track.Kind.Audio) {
          this.surVoix(new MediaStream([piste.mediaStreamTrack]), qui(x));
          if (qui(x) === 'hote') this.surParle(!pub.isMuted);
        } else this.surImage(piste, qui(x));
      });
      salle.on(RoomEvent.TrackUnsubscribed, (piste, pub, x) => {
        if (!valable()) return;
        if (piste.kind === Track.Kind.Audio) { if (qui(x) === 'hote') this.surParle(false); this.surVoix(null, qui(x)); } else this.surImage(null, qui(x));
      });
      salle.on(RoomEvent.TrackMuted, (pub, x) => { if (valable() && micro(pub, x)) this.surParle(false); });
      salle.on(RoomEvent.TrackUnmuted, (pub, x) => { if (valable() && micro(pub, x)) this.surParle(true); });
      salle.on(RoomEvent.DataReceived, () => { if (valable()) this.surNouveau(); });
      salle.on(RoomEvent.Disconnected, () => { if (valable()) this.rater(); });
      await salle.connect(acces.url, acces.token);
      if (!valable()) { void salle.disconnect(); return; }
      this.salle = salle;
      this.enCours = false;
      this.echecs = 0;
    } catch {
      void salle?.disconnect();
      if (valable()) this.rater();
    }
  }

  // Sans relais, la musique continue ; on réessaie de moins en moins souvent.
  rater() {
    this.echecs += 1;
    this.fermer();
    this.prochain = Date.now() + Math.min(30000, 2000 * 2 ** (this.echecs - 1));
  }

  fermer() {
    const { salle } = this;
    this.essai = null;
    this.salle = null;
    this.enCours = false;
    void salle?.disconnect();
    this.surParle(false);
    this.surVoix(null, 'tous');
    this.surImage(null, 'tous');
  }
}

/** Côté invité : envoie sa caméra et son micro, d'abord à la régie seule, puis au public quand elle l'ouvre. */
export class Participation {
  constructor({ surEtat, surVoix, surImage }) {
    Object.assign(this, { surEtat, surVoix, surImage });
    this.antenne = false;
    this.micro = true;
  }

  async entrer({ url, token, identite }, flux) {
    const { Room, RoomEvent, Track } = await import('livekit-client');
    this.identite = identite;
    const salle = (this.salle = new Room({ adaptiveStream: true, dynacast: true }));
    // L'animateur, et les autres invités une fois à l'antenne.
    const suivre = (la) => (p, pub, x) => {
      const nom = x.identity === 'studio-antenne' ? '' : x.name || 'Invité';
      if (p.kind === 'audio') this.surVoix(la ? new MediaStream([p.mediaStreamTrack]) : null, x.identity);
      else this.surImage(la ? { piste: p, nom } : null, x.identity);
    };
    salle.on(RoomEvent.TrackSubscribed, suivre(true));
    salle.on(RoomEvent.TrackUnsubscribed, suivre(false));
    salle.on(RoomEvent.ParticipantConnected, () => this.appliquer());
    salle.on(RoomEvent.Reconnecting, () => this.surEtat('connexion'));
    salle.on(RoomEvent.Reconnected, () => { this.appliquer(); this.surEtat('dedans'); });
    salle.on(RoomEvent.Disconnected, () => { if (this.salle === salle) { this.salle = null; this.surEtat('parti'); } });
    salle.on(RoomEvent.DataReceived, () => this.surNouveau?.());
    await salle.connect(url, token);
    // D'abord fermer l'accès, ensuite publier : le public ne reçoit rien avant la mise à l'antenne.
    this.appliquer();
    if (flux.getVideoTracks()[0]) await salle.localParticipant.publishTrack(flux.getVideoTracks()[0], { source: Track.Source.Camera, simulcast: true });
    this.voix = await salle.localParticipant.publishTrack(flux.getAudioTracks()[0], { source: Track.Source.Microphone, stopMicTrackOnMute: false });
    this.reglerMicro();
    this.surEtat('dedans');
  }

  appliquer() {
    this.salle?.localParticipant.setTrackSubscriptionPermissions(this.antenne, [{ participantIdentity: 'studio-antenne', allowAll: true }]);
  }

  // Ce que la régie a décidé pour cet invité.
  suivre(invites) {
    const invite = invites?.find((x) => x.id === this.identite);
    const antenne = !!invite;
    if (antenne !== this.antenne) { this.antenne = antenne; this.appliquer(); }
    const permis = !antenne || invite.micro;
    if (permis !== this.permis) { this.permis = permis; this.reglerMicro(); }
    return antenne;
  }
  couper(oui) { this.micro = !oui; this.reglerMicro(); }
  reglerMicro() {
    if (!this.voix) return;
    void (this.micro && this.permis !== false ? this.voix.unmute() : this.voix.mute());
  }

  sortir() { const s = this.salle; this.salle = null; void s?.disconnect(); }
}
