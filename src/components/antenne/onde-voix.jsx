'use client';
import { useEffect, useRef } from 'react';
import { FE } from '@/lib/antenne/voix/traitement';
import { PAS } from '@/lib/antenne/voix/montage';

const temps = (s, fin) => `${Math.floor(s / 60)}:${(s % 60).toFixed(fin ? 1 : 0).padStart(fin ? 4 : 2, '0')}`;

/** Onde du montage : un appui place le curseur, un glissé sélectionne, les bords de la sélection se tirent. */
export default function OndeVoix({ resume, total, joints, curseur, selection, vue, lireTete, lirePrise, large, active = true, zones, surDeplacer, surCurseur, surSelection }) {
  const toile = useRef(null), etat = useRef({}), geste = useRef(null);
  useEffect(() => { etat.current = { resume, total, joints, curseur, selection, vue, lireTete, lirePrise, active }; });
  useEffect(() => {
    const el = toile.current, c = el.getContext('2d');
    let image, avant = '';
    const dessiner = () => {
      image = requestAnimationFrame(dessiner);
      const s = etat.current, d = devicePixelRatio || 1, L = el.clientWidth, H = el.clientHeight;
      const tete = s.lireTete(), prise = s.lirePrise?.(), cle = [L, H, d, tete, s.curseur, s.selection, s.vue.debut, s.vue.duree, s.total, s.active, geste.current?.bloc?.join()].join();
      if (!prise && !etat.priseVue && cle === avant && s.resume === etat.resumeVu && s.joints === etat.jointsVus) return;
      etat.priseVue = !!prise;
      avant = cle; etat.resumeVu = s.resume; etat.jointsVus = s.joints;
      if (el.width !== Math.round(L * d) || el.height !== Math.round(H * d)) { el.width = Math.round(L * d); el.height = Math.round(H * d); }
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = '#030304'; c.fillRect(0, 0, L, H);
      let { debut, duree } = s.vue;
      // Pendant une prise, la vue suit le micro : la tête d'enregistrement reste à l'écran.
      const micro = prise && prise.de + prise.pics.length * prise.pas;
      if (prise) { duree = Math.max(duree, 8, prise.fin ? prise.fin - prise.de : 0); if (micro > debut + duree * 0.85 || micro < debut) debut = Math.max(0, micro - duree * 0.85); if (prise.fin && prise.fin - prise.de <= duree) debut = Math.max(0, Math.min(debut, prise.de), prise.fin - duree); }
      const X = (t) => ((t - debut) / duree) * L, bas = 24, h = H - bas, mi = h / 2;
      const [a, b] = s.selection || [0, 0], bloc = geste.current?.bloc;
      if (s.selection) { c.fillStyle = '#0d069b'; c.fillRect(X(a), 0, X(b) - X(a), h); }
      if (s.resume) for (let x = 0; x < L; x += 3) {
        const i = Math.floor(((debut + (x / L) * duree) * FE) / PAS), j = Math.max(i + 1, Math.ceil(((debut + ((x + 3) / L) * duree) * FE) / PAS));
        let m = 0; for (let k = Math.max(0, i); k < j && k < s.resume.length; k++) if (s.resume[k] > m) m = s.resume[k];
        if (i >= s.resume.length) break;
        const v = Math.max(1, Math.min(1, m ** 0.6 * 1.15) * (mi - 8)), t = debut + (x / L) * duree;
        c.fillStyle = bloc && t >= bloc[0] && t < bloc[1] ? '#3a3b48' : !s.active ? '#b08a0c' : prise && prise.efface && t >= prise.de && t < prise.efface ? '#3a3b48' : s.selection && !prise && t >= a && t < b ? '#ffffff' : '#fcc817';
        c.fillRect(x, mi - v, 2, v * 2);
      }
      if (bloc && s.resume) {
        // Le son qu'on déplace, dessiné là où il va tomber.
        const [x0, x1] = [X(bloc[0] + bloc[2]), X(bloc[1] + bloc[2])];
        c.fillStyle = '#0d069b'; c.fillRect(x0, 0, x1 - x0, h); c.fillStyle = '#ffffff';
        for (let x = Math.max(0, x0); x < Math.min(L, x1); x += 3) { const t = debut + (x / L) * duree - bloc[2], i = Math.floor((t * FE) / PAS), j = Math.max(i + 1, Math.ceil(((t + (3 / L) * duree) * FE) / PAS)); let m = 0; for (let k = Math.max(0, i); k < j && k < s.resume.length; k++) if (s.resume[k] > m) m = s.resume[k]; const v = Math.max(1, Math.min(1, m ** 0.6 * 1.15) * (mi - 8)); c.fillRect(x, mi - v, 2, v * 2); }
      }
      c.fillStyle = '#ffffff';
      for (const t of s.joints) { const x = X(t); if (x > 0 && x < L) for (let y = 4; y < h; y += 9) c.fillRect(x - 0.5, y, 1, 4); }
      if (s.selection) for (const t of [a, b]) { const x = X(t); c.fillRect(x - 1.5, 0, 3, h); c.beginPath(); c.arc(x, h - 9, 8, 0, 7); c.fill(); }
      if (prise) {
        const x0 = X(prise.de), x1 = X(micro);
        c.fillStyle = 'rgba(227,6,19,0.3)'; c.fillRect(x0, 0, Math.max(0, x1 - x0), h);
        if (prise.fin) { c.fillStyle = '#fcc817'; c.fillRect(x0 - 1, 0, 3, h); c.fillRect(X(prise.fin) - 1, 0, 3, h); }
        c.fillStyle = '#ff5a63';
        for (let x = Math.max(0, x0 - (x0 % 3)); x < Math.min(L, x1); x += 3) {
          const i = Math.max(0, Math.floor((debut + (x / L) * duree - prise.de) / prise.pas)), j = Math.min(prise.pics.length, Math.max(i + 1, Math.ceil((debut + ((x + 3) / L) * duree - prise.de) / prise.pas)));
          let m = 0; for (let k = i; k < j; k++) if (prise.pics[k] > m) m = prise.pics[k];
          const v = Math.max(1, Math.min(1, m ** 0.6 * 1.15) * (mi - 8)); c.fillRect(x, mi - v, 2, v * 2);
        }
        c.fillStyle = '#ffffff'; c.fillRect(x1 - 1.5, 0, 3, h);
        c.font = '700 13px Poppins, sans-serif'; c.textBaseline = 'middle';
        const txt = `${prise.pics.length ? '● ' : ''}${temps(micro, true)}`, w = c.measureText(txt).width + 16, xt = Math.max(0, Math.min(L - w, x1 - w / 2));
        c.fillStyle = '#e30613'; c.fillRect(xt, 0, w, 24); c.fillStyle = '#ffffff'; c.fillText(txt, xt + 8, 13);
      }
      // règle du temps
      c.fillStyle = '#1b1c25'; c.fillRect(0, h, L, bas);
      const pas = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((p) => (p / duree) * L > 64) || 600;
      c.font = '500 12px Poppins, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#d6d7e0';
      for (let t = Math.ceil(debut / pas) * pas; t < debut + duree; t += pas) { const x = X(t); c.fillRect(x, h, 1, 6); if (x < L - 36) c.fillText(temps(t, pas < 1), x + 4, h + 14); }
      const trait = (t, k, w) => { const x = X(t); if (x >= -2 && x <= L + 2) { c.fillStyle = k; c.fillRect(x - w / 2, 0, w, h); } };
      if (!s.selection && !prise) trait(s.curseur, '#ffffff', 2);
      if (tete !== null) trait(tete, '#e30613', 3);
    };
    dessiner();
    return () => cancelAnimationFrame(image);
  }, []);
  const lieu = (e) => { const r = toile.current.getBoundingClientRect(); return Math.max(0, Math.min(large ? Math.max(total, vue.debut + vue.duree) : total, vue.debut + ((e.clientX - r.left) / r.width) * vue.duree)); };
  const bas = (e) => {
    if (e.button || (!total && !large) || lirePrise?.()) return;
    toile.current.setPointerCapture(e.pointerId);
    const t = lieu(e), pres = ((e.pointerType === 'mouse' ? 9 : 22) / toile.current.clientWidth) * vue.duree;
    if (surDeplacer) {
      const z = selection && t >= selection[0] && t <= selection[1] ? selection : zones.find(([x, y]) => t >= x && t <= y);
      if (z) { geste.current = { t, bloc: [z[0], z[1], 0] }; return; }
      geste.current = { fixe: t, x: Infinity, bouge: false, rien: true }; return;
    }
    let fixe = t;
    if (selection) { if (Math.abs(t - selection[0]) < pres) fixe = selection[1]; else if (Math.abs(t - selection[1]) < pres) fixe = selection[0]; }
    geste.current = { fixe, x: e.clientX, bouge: fixe !== t };
  };
  const bouge = (e) => {
    const g = geste.current;
    if (!g || g.rien) return;
    if (g.bloc) { const r = toile.current.getBoundingClientRect(); g.bloc = [g.bloc[0], g.bloc[1], Math.max(-g.bloc[0], vue.debut + ((e.clientX - r.left) / r.width) * vue.duree - g.t)]; return; }
    if (!g.bouge && Math.abs(e.clientX - g.x) < 6) return;
    g.bouge = true;
    const t = lieu(e); surSelection([Math.min(g.fixe, t), Math.max(g.fixe, t)]);
  };
  const haut = (e) => { const g = geste.current; geste.current = null; if (g?.bloc) { if (Math.abs(g.bloc[2]) > 0.01) surDeplacer(...g.bloc); else surCurseur(lieu(e)); return; } if (g && (g.rien || !g.bouge || Math.abs(lieu(e) - g.fixe) < 0.03)) { surSelection(null); surCurseur(lieu(e)); } };
  return <canvas ref={toile} className="onde-voix" data-active={active ? 'oui' : 'non'} data-main={surDeplacer ? 'oui' : 'non'} role="img" aria-label="Onde de ta voix. Glisse dessus pour sélectionner une partie." onPointerDown={bas} onPointerMove={bouge} onPointerUp={haut} onPointerCancel={() => { geste.current = null; }} />;
}
