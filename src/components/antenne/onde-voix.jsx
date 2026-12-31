'use client';
import { useEffect, useRef } from 'react';
import { FE } from '@/lib/antenne/voix/traitement';

const PAS = 256;
export function resumer(x) {
  const n = Math.ceil(x.length / PAS), r = new Float32Array(n);
  for (let k = 0; k < n; k++) { let m = 0; for (let i = k * PAS, j = Math.min(x.length, i + PAS); i < j; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } r[k] = m; }
  return r;
}
const temps = (s, fin) => `${Math.floor(s / 60)}:${(s % 60).toFixed(fin ? 1 : 0).padStart(fin ? 4 : 2, '0')}`;

/** Onde du montage : un appui place le curseur, un glissé sélectionne, les bords de la sélection se tirent. */
export default function OndeVoix({ resume, total, joints, curseur, selection, vue, lireTete, surCurseur, surSelection }) {
  const toile = useRef(null), etat = useRef({}), geste = useRef(null);
  useEffect(() => { etat.current = { resume, total, joints, curseur, selection, vue, lireTete }; });
  useEffect(() => {
    const el = toile.current, c = el.getContext('2d');
    let image, avant = '';
    const dessiner = () => {
      image = requestAnimationFrame(dessiner);
      const s = etat.current, d = devicePixelRatio || 1, L = el.clientWidth, H = el.clientHeight;
      const tete = s.lireTete(), cle = [L, H, d, tete, s.curseur, s.selection, s.vue.debut, s.vue.duree, s.total].join();
      if (cle === avant && s.resume === etat.resumeVu && s.joints === etat.jointsVus) return;
      avant = cle; etat.resumeVu = s.resume; etat.jointsVus = s.joints;
      if (el.width !== Math.round(L * d) || el.height !== Math.round(H * d)) { el.width = Math.round(L * d); el.height = Math.round(H * d); }
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = '#030304'; c.fillRect(0, 0, L, H);
      const { debut, duree } = s.vue, X = (t) => ((t - debut) / duree) * L, bas = 24, h = H - bas, mi = h / 2;
      const [a, b] = s.selection || [0, 0];
      if (s.selection) { c.fillStyle = '#0d069b'; c.fillRect(X(a), 0, X(b) - X(a), h); }
      if (s.resume) for (let x = 0; x < L; x += 3) {
        const i = Math.floor(((debut + (x / L) * duree) * FE) / PAS), j = Math.max(i + 1, Math.ceil(((debut + ((x + 3) / L) * duree) * FE) / PAS));
        let m = 0; for (let k = Math.max(0, i); k < j && k < s.resume.length; k++) if (s.resume[k] > m) m = s.resume[k];
        if (i >= s.resume.length) break;
        const v = Math.max(1, Math.min(1, m ** 0.6 * 1.15) * (mi - 8)), t = debut + (x / L) * duree;
        c.fillStyle = s.selection && t >= a && t < b ? '#ffffff' : '#fcc817';
        c.fillRect(x, mi - v, 2, v * 2);
      }
      c.fillStyle = '#ffffff';
      for (const t of s.joints) { const x = X(t); if (x > 0 && x < L) for (let y = 4; y < h; y += 9) c.fillRect(x - 0.5, y, 1, 4); }
      if (s.selection) for (const t of [a, b]) { const x = X(t); c.fillRect(x - 1.5, 0, 3, h); c.beginPath(); c.arc(x, h - 9, 8, 0, 7); c.fill(); }
      // règle du temps
      c.fillStyle = '#1b1c25'; c.fillRect(0, h, L, bas);
      const pas = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((p) => (p / duree) * L > 64) || 600;
      c.font = '500 12px Poppins, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#d6d7e0';
      for (let t = Math.ceil(debut / pas) * pas; t < debut + duree; t += pas) { const x = X(t); c.fillRect(x, h, 1, 6); if (x < L - 36) c.fillText(temps(t, pas < 1), x + 4, h + 14); }
      const trait = (t, k, w) => { const x = X(t); if (x >= -2 && x <= L + 2) { c.fillStyle = k; c.fillRect(x - w / 2, 0, w, h); } };
      if (!s.selection) trait(s.curseur, '#ffffff', 2);
      if (tete !== null) trait(tete, '#e30613', 3);
    };
    dessiner();
    return () => cancelAnimationFrame(image);
  }, []);
  const lieu = (e) => { const r = toile.current.getBoundingClientRect(); return Math.max(0, Math.min(total, vue.debut + ((e.clientX - r.left) / r.width) * vue.duree)); };
  const bas = (e) => {
    if (e.button || !total) return;
    toile.current.setPointerCapture(e.pointerId);
    const t = lieu(e), pres = ((e.pointerType === 'mouse' ? 9 : 22) / toile.current.clientWidth) * vue.duree;
    let fixe = t;
    if (selection) { if (Math.abs(t - selection[0]) < pres) fixe = selection[1]; else if (Math.abs(t - selection[1]) < pres) fixe = selection[0]; }
    geste.current = { fixe, x: e.clientX, bouge: fixe !== t };
  };
  const bouge = (e) => {
    const g = geste.current;
    if (!g) return;
    if (!g.bouge && Math.abs(e.clientX - g.x) < 6) return;
    g.bouge = true;
    const t = lieu(e); surSelection([Math.min(g.fixe, t), Math.max(g.fixe, t)]);
  };
  const haut = (e) => { const g = geste.current; geste.current = null; if (g && (!g.bouge || Math.abs(lieu(e) - g.fixe) < 0.03)) { surSelection(null); surCurseur(lieu(e)); } };
  return <canvas ref={toile} className="onde-voix" role="img" aria-label="Onde de ta voix. Glisse dessus pour sélectionner une partie." onPointerDown={bas} onPointerMove={bouge} onPointerUp={haut} onPointerCancel={() => { geste.current = null; }} />;
}
