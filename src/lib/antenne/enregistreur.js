// Enregistre l'émission dans le navigateur : la même image et le même son que le public.
// Rien ne passe par un serveur ; les fichiers vont dans les téléchargements de l'animateur.
import { Lecteur, appareilApple } from './lecteur';
import { imagePublique, situer } from './programme';

const L = 1280, H = 720;
const VIDEO = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'];
const AUDIO = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus'];
const format = (liste) => liste.find((m) => MediaRecorder.isTypeSupported(m));
const POLICE = 'Montserrat, sans-serif';

const charger = (src) => { const i = new Image(); i.src = src; return i; };

export class Enregistreur {
  static possible() {
    return typeof MediaRecorder !== 'undefined' && !appareilApple() && 'captureStream' in HTMLCanvasElement.prototype && !!format(VIDEO) && !!format(AUDIO);
  }

  /** `direct()` rend { micro, parle, volume, camera } au moment où on le demande. */
  constructor({ programme, maintenant, direct }) {
    Object.assign(this, { programme, maintenant, direct });
  }

  // À appeler pendant un clic.
  demarrer() {
    this.toile = Object.assign(document.createElement('canvas'), { width: L, height: H });
    this.c = this.toile.getContext('2d', { alpha: false });
    this.noir = charger('/antenne/logo-noir.png');
    this.blanc = charger('/antenne/logo-blanc.png');
    this.lecteur = new Lecteur({ programme: this.programme, maintenant: this.maintenant, versFlux: true });
    this.lecteur.montrer(document.createElement('div'));
    this.lecteur.demarrer();
    this.camera = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    this.cameraInvite = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    this.dessiner();
    const son = this.lecteur.bus.stream.getAudioTracks()[0];
    const image = this.toile.captureStream(25).getVideoTracks()[0];
    this.pistes = [son, image];
    this.fichiers = [
      this.fichier(new MediaStream([image, son]), format(VIDEO), { videoBitsPerSecond: 2500000, audioBitsPerSecond: 160000 }),
      this.fichier(new MediaStream([son]), format(AUDIO), { audioBitsPerSecond: 160000 }),
    ];
    this.debut = Date.now();
    this.minuterie = setInterval(() => this.dessiner(), 40);
  }

  fichier(flux, type, reglages) {
    const morceaux = [];
    const r = new MediaRecorder(flux, { mimeType: type, ...reglages });
    r.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
    const fini = new Promise((ok) => { r.onstop = () => { const t = type.split(';')[0]; ok({ blob: new Blob(morceaux, { type: t }), ext: t === 'audio/mp4' ? 'm4a' : t.split('/')[1] }); }; });
    r.start(2000);
    return { r, fini };
  }

  async arreter() {
    const sec = Math.round((Date.now() - this.debut) / 1000);
    this.fichiers.forEach((f) => { if (f.r.state !== 'inactive') f.r.stop(); });
    const [video, audio] = await Promise.all(this.fichiers.map((f) => f.fini));
    clearInterval(this.minuterie);
    this.pistes.forEach((p) => p.stop());
    this.voix?.disconnect();
    this.camera.srcObject = null;
    this.cameraInvite.srcObject = null;
    this.sonInvite?.disconnect();
    this.lecteur.detruire();
    return { sec, video, audio };
  }

  // Le micro n'existe que pendant le direct, et ne s'enregistre que lorsqu'il est ouvert.
  suivreVoix({ micro, parle, volume }) {
    const { ctx, bus } = this.lecteur;
    if (micro !== this.micro) {
      this.voix?.disconnect();
      this.voix = null;
      this.micro = micro;
      if (micro) {
        this.gain ||= ctx.createGain();
        this.gain.connect(bus);
        this.voix = ctx.createMediaStreamSource(micro);
        this.voix.connect(this.gain);
      }
    }
    this.gain?.gain.setTargetAtTime(parle ? volume : 0, ctx.currentTime, 0.02);
  }

  dessiner() {
    const { c } = this;
    const d = this.direct(), p = this.programme();
    this.suivreVoix(d);
    if (this.camera.srcObject !== (d.camera || null)) {
      this.camera.srcObject = d.camera || null;
      if (d.camera) this.camera.play().catch(() => {});
    }
    this.suivreInvite(d.invite, p.invite);
    const ici = situer(p, this.maintenant());
    const vue = imagePublique(p, ici?.titres[0]);
    c.globalAlpha = 1;
    c.fillStyle = '#030304';
    c.fillRect(0, 0, L, H);
    if (vue === 'Écran') this.carton(p.ecran, p.logo);
    else if (vue === 'Caméra') this.plateau(p);
    else if (vue === 'Clip') {
      for (const x of this.lecteur.pistes) {
        c.globalAlpha = Number(x.el.style.opacity) || 0;
        if (x.cle && c.globalAlpha) this.poser(x.el, false);
      }
      c.globalAlpha = 1;
    } else this.onde();
    if (vue === 'Caméra' && p.bande?.haut) { c.save(); if (p.defile) c.translate(0, -77); this.bande(p.bande); c.restore(); }
    if (vue !== 'Onde' && p.defile) this.ligne(p.defile);
    if (vue !== 'Onde' && p.direct && p.mention !== 'Aucune') this.mention(p.mention);
    if (vue !== 'Onde' && vue !== 'Écran' && p.logo) this.logo();
  }

  poser(el, remplir, x = 0, y = 0, large = L, haut = H) {
    const l = el.videoWidth, h = el.videoHeight;
    if (!l || el.readyState < 2) return;
    const k = remplir ? Math.max(large / l, haut / h) : Math.min(large / l, haut / h);
    this.c.drawImage(el, x + (large - l * k) / 2, y + (haut - h * k) / 2, l * k, h * k);
  }

  suivreInvite(invite, regle) {
    const { ctx, bus } = this.lecteur;
    if ((invite?.son || null) !== this.pisteInvite) {
      this.sonInvite?.disconnect();
      this.sonInvite = null;
      this.pisteInvite = invite?.son || null;
      if (this.pisteInvite) {
        this.gainInvite ||= ctx.createGain();
        this.gainInvite.connect(bus);
        this.sonInvite = ctx.createMediaStreamSource(new MediaStream([this.pisteInvite]));
        this.sonInvite.connect(this.gainInvite);
      }
    }
    this.gainInvite?.gain.setTargetAtTime(regle?.micro ? regle.volume / 100 : 0, ctx.currentTime, 0.02);
    if ((invite?.image || null) !== this.imageInvite) {
      this.imageInvite = invite?.image || null;
      this.cameraInvite.srcObject = this.imageInvite && new MediaStream([this.imageInvite]);
      if (this.imageInvite) this.cameraInvite.play().catch(() => {});
    }
  }

  fond(couleur) { return { Noir: '#030304', Bleu: '#0D069B' }[couleur] || this.jaune(0, 0, L, H); }

  plateau(p) {
    const { c } = this, m = p.montage;
    if (!m) return this.poser(this.camera, true);
    const cadre = m.cadre !== 'Aucun', deux = m.type === 'Duo' || m.type === 'Texte';
    if (cadre) { c.fillStyle = this.fond(m.couleur); c.fillRect(0, 0, L, H); }
    const bas = p.defile ? 77 : 0, marge = cadre ? 38 : 0, y = cadre ? 95 : 0, h = cadre ? H - 95 - 38 - bas * 0.95 : H, entre = cadre ? 31 : 5;
    const l = deux ? (L - marge * 2 - entre) / 2 : L - marge * 2;
    const cases = { Seul: ['moi'], Texte: ['moi', 'texte'], Duo: ['moi', 'invite'], Invité: ['invite'] }[m.type];
    cases.forEach((quoi, i) => {
      const x = marge + i * (l + entre);
      c.save();
      c.beginPath(); c.roundRect(x, y, l, h, cadre ? 30 : 0); c.clip();
      c.fillStyle = '#1B1C25'; c.fillRect(x, y, l, h);
      if (quoi === 'texte') this.caseTexte(m, x, y, l, h);
      else this.poser(quoi === 'moi' ? this.camera : this.cameraInvite, true, x, y, l, h);
      const nom = quoi === 'invite' ? p.invite?.nom : m.type === 'Duo' ? m.nom : '';
      if (nom) {
        c.font = `800 35px ${POLICE}`;
        const w = Math.min(l - 70, c.measureText(nom).width), yn = y + h - 78 - (cadre ? 0 : bas);
        c.fillStyle = this.jaune(x + 22, yn, w + 46, 56);
        c.beginPath(); c.roundRect(x + 22, yn, w + 46, 56, 8); c.fill();
        this.ecrire(nom, x + 45, yn + 30, 35, '800', l - 70, '#030304');
      }
      c.restore();
      if (cadre) {
        c.strokeStyle = m.cadre === 'Jaune' && m.couleur === 'Jaune' ? '#030304' : { Jaune: '#FCC817', Blanc: '#FFFFFF', Rouge: '#E30613' }[m.cadre];
        c.lineWidth = 9; c.beginPath(); c.roundRect(x, y, l, h, 30); c.stroke();
      }
    });
  }

  caseTexte(m, x, y, l, h) {
    const { c } = this, encre = { Noir: '#FCC817', Bleu: '#FFFFFF' }[m.couleur] || '#030304';
    c.fillStyle = this.fond(m.couleur); c.fillRect(x, y, l, h);
    const petit = m.texte.length > 220, tt = petit ? 46 : 64, tp = petit ? 25 : m.texte.length > 90 ? 33 : 41, large = l - 100;
    c.font = `italic 900 ${tt}px ${POLICE}`;
    const titre = m.titre ? this.lignes(m.titre, large, 4) : [];
    c.font = `500 ${tp}px Poppins, sans-serif`;
    const lignes = m.texte ? m.texte.split('\n').flatMap((t) => (c.font = `500 ${tp}px Poppins, sans-serif`, this.lignes(t, large, 30))) : [];
    let k = y + Math.max(100, (h - titre.length * tt * 1.04 - lignes.length * tp * 1.34 - 20) / 2) + tt / 2;
    titre.forEach((t) => { this.ecrire(t, x + 50, k, tt, 'italic 900', large, encre); k += tt * 1.04; });
    k += 20 - tt / 2 + tp / 2;
    lignes.forEach((t) => { this.ecrire(t, x + 50, k, tp, '500', large, encre, 'Poppins, sans-serif'); k += tp * 1.34; });
  }

  ligne(texte) {
    const { c } = this;
    c.fillStyle = '#E30613'; c.fillRect(0, H - 77, L, 77);
    c.font = '600 38px Poppins, sans-serif'; c.fillStyle = '#FFFFFF'; c.textBaseline = 'middle';
    const trajet = c.measureText(texte).width + L;
    c.fillText(texte, L - ((Date.now() / 1000) * 110) % trajet, H - 37);
  }

  jaune(x, y, l, h) {
    const g = this.c.createLinearGradient(x, y, x + l, y + h * 0.18);
    g.addColorStop(0, '#FFE98F'); g.addColorStop(0.5, '#FCC817'); g.addColorStop(1, '#F59E00');
    return g;
  }

  image(i, x, y, l) { if (i.naturalWidth) this.c.drawImage(i, x, y, l, (l * i.naturalHeight) / i.naturalWidth); }

  // Écrit en réduisant si besoin, pour tenir dans la largeur.
  ecrire(texte, x, y, taille, style, large, couleur, police = POLICE) {
    const { c } = this;
    c.fillStyle = couleur;
    c.textBaseline = 'middle';
    c.font = `${style} ${taille}px ${police}`;
    const w = c.measureText(texte).width;
    if (w > large) c.font = `${style} ${(taille * large) / w}px ${police}`;
    c.fillText(texte, x, y);
    return Math.min(w, large);
  }

  lignes(texte, large, max) {
    const l = [''];
    for (const mot of String(texte).split(/\s+/)) {
      const essai = l.at(-1) ? `${l.at(-1)} ${mot}` : mot;
      if (l.length < max && l.at(-1) && this.c.measureText(essai).width > large) l.push(mot);
      else l[l.length - 1] = essai;
    }
    return l;
  }

  carton(e, logo) {
    const { c } = this;
    const [fond, encre, img] = { Noir: ['#030304', '#FCC817', this.blanc], Bleu: ['#0D069B', '#FFFFFF', this.blanc] }[e.couleur] || [this.jaune(0, 0, L, H), '#030304', this.noir];
    c.fillStyle = fond;
    c.fillRect(0, 0, L, H);
    c.font = `italic 900 122px ${POLICE}`;
    const titre = this.lignes(e.titre, L - 180, 3);
    c.font = '500 50px Poppins, sans-serif';
    const petit = e.texte ? this.lignes(e.texte, L - 180, 3) : [];
    let y = (H - titre.length * 122 - petit.length * 64) / 2 + 61;
    titre.forEach((t) => { this.ecrire(t, 90, y, 122, 'italic 900', L - 180, encre); y += 122; });
    petit.forEach((t) => { this.ecrire(t, 90, y - 10, 50, '500', L - 180, encre, 'Poppins, sans-serif'); y += 64; });
    if (logo) this.image(img, L - 307, H - 115, 243);
  }

  onde() {
    const { c } = this, n = 30, v = this.lecteur.spectre(n) || [];
    c.globalAlpha = 0.23;
    this.image(this.blanc, 128, H - 260, 1024);
    c.globalAlpha = 1;
    for (let i = 0; i < n; i++) {
      const h = Math.max(24, (v[i] || 0) * 500), x = 80 + i * 37.6;
      c.fillStyle = i % 5 === 2 ? '#FFFFFF' : '#FCC817';
      c.beginPath(); c.roundRect(x, (H - h) / 2, 24, h, 12); c.fill();
    }
  }

  mention(texte) {
    const { c } = this;
    c.font = `800 26px ${POLICE}`;
    const l = c.measureText(texte.toUpperCase()).width + 58;
    c.fillStyle = '#E30613';
    c.beginPath(); c.roundRect(38, 36, l, 42, 5); c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.arc(60, 57, 7, 0, 7); c.fill();
    this.ecrire(texte.toUpperCase(), 78, 59, 26, '800', 400, '#FFFFFF');
  }

  logo() {
    const { c } = this, l = 179, x = L - l - 38, r = this.noir.naturalWidth ? this.noir.naturalHeight / this.noir.naturalWidth : 0.25;
    const h = (l - 36) * r + 18;
    c.fillStyle = this.jaune(x, 36, l, h);
    c.beginPath(); c.roundRect(x, 36, l, h, 8); c.fill();
    this.image(this.noir, x + 18, 45, l - 36);
  }

  bande(b) {
    const { c } = this, h = 108, y = H - h, defile = b.id === 'defile', grand = b.emi && !defile ? b.emi : b.haut;
    c.fillStyle = 'rgba(3,3,4,0.9)';
    c.fillRect(0, y, L, h);
    const style = defile ? '800' : 'italic 900', taille = defile ? 46 : 56;
    c.font = `${style} ${taille}px ${POLICE}`;
    const large = Math.min(610, c.measureText(grand).width), bord = 44 + large + 64;
    if (defile) {
      c.save(); c.beginPath(); c.rect(bord, y, L - bord, h); c.clip();
      c.font = '600 43px Poppins, sans-serif';
      const w = c.measureText(b.bas).width, trajet = w + L - bord;
      c.fillStyle = '#FFFFFF'; c.textBaseline = 'middle';
      c.fillText(b.bas, L - ((Date.now() / 1000) * 90) % trajet, y + h / 2);
      c.restore();
    }
    c.fillStyle = this.jaune(0, y, bord, h);
    c.beginPath(); c.moveTo(0, y); c.lineTo(bord, y); c.lineTo(bord - 33, H); c.lineTo(0, H); c.fill();
    this.ecrire(grand, 44, y + h / 2 + 2, taille, style, 610, '#030304');
    if (defile) return;
    let x = bord + 18;
    if (b.emi) x += this.ecrire(b.haut, x, y + h / 2 + 2, 48, '800', 300, '#FCC817') + 24;
    if (b.bas) this.ecrire(b.bas, x, y + h / 2 + 2, 36, '500', L - x - 30, '#FFFFFF', 'Poppins, sans-serif');
  }
}
