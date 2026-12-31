'use client';
import { useEffect, useRef, useState } from 'react';
import { NATUREL, baisseComp, courbeChaleur, filtresEq, reglageComp, reponse, seuilPorte } from '@/lib/antenne/voix/traitement';
import { PREREGLAGES, reconnaitre, valeurs } from '@/lib/antenne/voix/prereglages';
import Potard from './potard';

const C = { fond: '#030304', grille: '#2a2b36', texte: '#a9abbd', or: '#fcc817', blanc: '#ffffff', rouge: '#e30613', bleu: '#5a54ff', sombre: '#4a4b5c' };

/** Écran d'un module, redessiné en continu. `dessin(c, L, H)` ; `tirer(x, y, debut)` reçoit des positions entre 0 et 1. */
function Ecran({ dessin, tirer, lacher, aide, haut = 200 }) {
  const ref = useRef(null), d = useRef(dessin), prise = useRef(false);
  useEffect(() => { d.current = dessin; });
  useEffect(() => {
    const el = ref.current, c = el.getContext('2d');
    let n;
    const tour = () => {
      n = requestAnimationFrame(tour);
      const r = devicePixelRatio || 1, L = el.clientWidth, H = el.clientHeight;
      if (!L) return;
      if (el.width !== Math.round(L * r)) { el.width = Math.round(L * r); el.height = Math.round(H * r); }
      c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = C.fond; c.fillRect(0, 0, L, H); c.font = '500 11px Poppins, sans-serif'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      d.current(c, L, H);
    };
    tour();
    return () => cancelAnimationFrame(n);
  }, []);
  const lieu = (e) => { const r = ref.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  return <canvas ref={ref} className="ecran" style={{ height: haut, touchAction: tirer ? 'none' : 'auto', cursor: tirer ? 'grab' : 'default' }} role="img" aria-label={aide}
    onPointerDown={tirer && ((e) => { if (e.button) return; ref.current.setPointerCapture(e.pointerId); prise.current = true; tirer(...lieu(e), true); })}
    onPointerMove={tirer && ((e) => prise.current && tirer(...lieu(e), false))} onPointerUp={tirer && (() => { prise.current = false; lacher?.(); })} onPointerCancel={tirer && (() => { prise.current = false; lacher?.(); })} />;
}
const ligne = (c, pts, coul, w = 2) => { c.strokeStyle = coul; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const mot = (c, t, x, y, coul = C.texte, al = 'left') => { c.fillStyle = coul; c.textAlign = al; c.fillText(t, x, y); c.textAlign = 'left'; };
const rond = (c, x, y, r, coul) => { c.fillStyle = coul; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const borne = (v, a, b) => Math.max(a, Math.min(b, v));

const F0 = 40, F1 = 18000, FX = (f) => Math.log(f / F0) / Math.log(F1 / F0), XF = (x) => F0 * (F1 / F0) ** borne(x, 0, 1);
function fondFreq(c, L, H, spectre) {
  for (const [f, t] of [[100, '100'], [200, ''], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k']]) { const x = FX(f) * L; c.fillStyle = C.grille; c.fillRect(x, 0, 1, H); if (t) mot(c, t, x + 4, H - 9); }
  const s = spectre?.();
  if (!s) return;
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= L; x += 3) { const a = Math.floor(XF(x / L) / s.hz), b = Math.max(a + 1, Math.floor(XF((x + 3) / L) / s.hz)); let m = 0; for (let k = a; k < b; k++) if (s.v[k] > m) m = s.v[k]; c.lineTo(x, H - (m / 255) * H * 0.92); }
  c.lineTo(L, H); c.closePath(); c.fillStyle = '#0d069b'; c.fill();
}

/** Vingt préréglages par effet, à parcourir avec les flèches pendant l'écoute. */
export function Prereglages({ module, v, choisir }) {
  const { liste } = PREREGLAGES[module], k = reconnaitre(module, v), aller = (i) => choisir(valeurs(module, (i + liste.length) % liste.length));
  return (
    <div className="prereglages">
      <button type="button" aria-label="Préréglage précédent" onClick={() => aller(k < 0 ? liste.length - 1 : k - 1)}>‹</button>
      <select aria-label="Préréglage" value={k} onChange={(e) => aller(+e.target.value)}>{k < 0 && <option value={-1}>Mon réglage</option>}{liste.map(([n], i) => <option key={n} value={i}>{i + 1}. {n}</option>)}</select>
      <button type="button" aria-label="Préréglage suivant" onClick={() => aller(k + 1)}>›</button>
    </div>
  );
}

/* ---------- Un module par effet ---------- */
function Bruit({ r, regle, mesure }) {
  return <>
    <Ecran aide="Ta voix avant et après le nettoyage" dessin={(c, L, H) => {
      const { brut, propre, tete, duree } = mesure(), m = H / 2, haut = (v) => borne((20 * Math.log10(v + 1e-6) + 66) / 66, 0, 1) * (m - 14);
      if (!brut) return mot(c, 'Enregistre d’abord ta voix', L / 2, m, C.texte, 'center');
      for (let x = 0; x < L; x += 3) {
        const lire = (t, pas) => { const a = Math.floor((x / L) * t.length), b = Math.max(a + 1, Math.floor(((x + 3) / L) * t.length)); let v = 0; for (let k = a; k < b; k += pas) if (t[k] > v) v = t[k]; return haut(v); };
        const o = lire(brut, 1), p = lire(propre, 1);
        c.fillStyle = C.rouge; c.fillRect(x, m - o, 2, o * 2); c.fillStyle = C.fond; c.fillRect(x, m - p, 2, p * 2); c.fillStyle = C.or; c.fillRect(x, m - p, 2, p * 2);
      }
      if (tete !== null) { c.fillStyle = C.blanc; c.fillRect((tete / duree) * L - 1, 0, 2, H); }
      c.fillStyle = C.fond; c.fillRect(6, 4, 206, 20); rond(c, 16, 14, 5, C.rouge); mot(c, 'Bruit enlevé', 26, 14, C.blanc); rond(c, 116, 14, 5, C.or); mot(c, 'Ce qu’on garde', 126, 14, C.blanc);
    }} />
    <div className="potards">
      <Potard nom="Nettoyage" v={r.bruit} defaut={NATUREL.bruit} change={regle('bruit')} />
      <Bascule nom="Grondement" aide="Vent, chocs sur la table, moteur" v={r.grondement} change={regle('grondement')} />
      <Potard nom="Coupe sous" aide="Tout ce qui est plus grave est enlevé" v={r.grondementHz} min={40} max={180} pas={5} unite="Hz" log defaut={75} change={regle('grondementHz')} />
      <Bascule nom="Ronflement électrique" aide="Le « mmm » d’un câble ou d’une prise" v={r.ronflement} change={regle('ronflement')} />
    </div>
  </>;
}
function histoire(c, L, H, t, tete, coul, max, titre) {
  // Cinq dernières secondes de baisse, qui défilent pendant l'écoute.
  for (let g = 6; g < max; g += 6) { c.fillStyle = C.grille; c.fillRect(0, (g / max) * H, L, 1); mot(c, `−${g}`, L - 6, (g / max) * H - 7, C.texte, 'right'); }
  mot(c, titre, 10, H - 10);
  if (!t || tete === null) { mot(c, 'Appuie sur Écouter pour voir l’effet travailler', L / 2, H / 2, C.texte, 'center'); return; }
  const k = Math.floor(tete * 100);
  c.fillStyle = coul; for (let x = 0; x < L; x += 2) { const v = t[k - Math.floor(((L - x) / L) * 500)] || 0; c.fillRect(x, 0, 2, Math.min(H, (v / max) * H)); }
  const v = t[k] || 0; mot(c, v < 0.3 ? '0 dB' : `−${v.toFixed(1).replace('.', ',')} dB`, L - 40, H - 12, C.blanc, 'right');
}
function Souffles({ r, regle, mesure }) {
  return <>
    <Ecran aide="Baisse des bruits entre les phrases" dessin={(c, L, H) => { const m = mesure(), w = Math.min(190, L * 0.36), s = seuilPorte(r.souffles / 100), max = 6 + (r.souffles / 100) * 24;
      c.save(); c.beginPath(); c.rect(w + 12, 0, L - w - 12, H); c.clip(); c.translate(w + 12, 0); histoire(c, L - w - 12, H, m.mesures?.souffles, m.tete, C.bleu, 32, 'Baisse entre les phrases'); c.restore();
      // courbe : sous le seuil, le son descend
      const X = (d) => ((d + 80) / 80) * w, Y = (d) => H - ((d + 80) / 80) * H, p = [];
      for (let d = -80; d <= 0; d += 2) p.push([X(d), Y(d >= s ? d : Math.max(-80, d - Math.min(max, 1.5 * (s - d) + 3)))]);
      ligne(c, [[0, H], [w, 0]], C.sombre, 1); ligne(c, p, C.or, 3); c.setLineDash([4, 4]); ligne(c, [[X(s), 0], [X(s), H]], C.blanc, 1); c.setLineDash([]); mot(c, `${Math.round(s)} dB`, X(s) + 5, 12, C.blanc);
    }} />
    <div className="potards"><Potard nom="Force" v={r.souffles} defaut={NATUREL.souffles} change={regle('souffles')} />
      <Potard nom="Attente" aide="Le temps avant de baisser après un mot" v={r.porteTenue} min={20} max={600} pas={10} unite="ms" log defaut={120} change={regle('porteTenue')} />
      <Potard nom="Fermeture" aide="Le temps pour baisser" v={r.porteFerme} min={10} max={400} pas={5} unite="ms" log defaut={60} change={regle('porteFerme')} /></div>
  </>;
}
const BANDES = [['graves', 'gravesHz', 'Graves', 60, 400], ['mediums', 'mediumsHz', 'Médiums', 150, 1500], ['presence', 'presenceHz', 'Présence', 1200, 7000], ['brillance', 'brillanceHz', 'Brillance', 6000, 15000]];
function Egaliseur({ r, regler, spectre, eteint }) {
  const [prise, setPrise] = useState(null), tenu = useRef(null);
  const tirer = (x, y, debut) => {
    if (debut) {
      const d = BANDES.map(([g, f], i) => [Math.hypot((FX(r[f]) - x) * 2.4, (0.5 - r[g] / 30 - y)), i]).sort((a, b) => a[0] - b[0]);
      tenu.current = d[0][1]; setPrise(d[0][1]);
    }
    const [g, f, , a, b] = BANDES[tenu.current];
    regler({ [g]: Math.round(borne((0.5 - y) * 30, -12, 12) * 2) / 2, [f]: Math.round(borne(XF(x), a, b)) });
  };
  return <>
    <Ecran haut={260} tirer={tirer} lacher={() => setPrise(null)} aide="Courbe de l’égaliseur. Tire les points jaunes." dessin={(c, L, H) => {
      fondFreq(c, L, H, spectre);
      const Y = (d) => H / 2 - (d / 30) * H;
      for (const d of [-12, -6, 0, 6, 12]) { c.fillStyle = d ? C.grille : C.sombre; c.fillRect(0, Y(d), L, 1); mot(c, d > 0 ? `+${d}` : `${d}`, L - 6, Y(d) - 7, C.texte, 'right'); }
      const f = eteint ? [] : filtresEq(r), p = [];
      for (let x = 0; x <= L; x += 2) { let d = 0; const h = XF(x / L); for (const q of f) d += reponse(q, h); p.push([x, Y(borne(d, -16, 16))]); }
      c.beginPath(); c.moveTo(0, Y(0)); p.forEach((q) => c.lineTo(...q)); c.lineTo(L, Y(0)); c.closePath(); c.fillStyle = 'rgba(252,200,23,0.22)'; c.fill(); ligne(c, p, C.or, 3);
      BANDES.forEach(([g, h, nom], i) => { const x = FX(r[h]) * L, y = Y(r[g]); rond(c, x, y, prise === i ? 14 : 11, C.or); mot(c, `${i + 1}`, x, y + 1, C.fond, 'center'); mot(c, nom, x, y + (r[g] < 0 ? 24 : -22), C.blanc, 'center'); });
    }} />
    <div className="potards">{BANDES.map(([g, f, nom, a, b]) => (
      <div className="potard-duo" key={g}><Potard nom={nom} v={r[g]} min={-12} max={12} pas={0.5} unite="dB" defaut={0} change={(v) => regler({ [g]: v })} /><Potard nom="Fréquence" v={r[f]} min={a} max={b} pas={a > 1000 ? 100 : 10} unite="Hz" log defaut={NATUREL[f]} change={(v) => regler({ [f]: v })} /></div>
    ))}</div>
  </>;
}
function Deesseur({ r, regle, mesure, spectre }) {
  return <>
    <Ecran aide="Aigus baissés sur les « s »" dessin={(c, L, H) => { const m = mesure(), v = m.tete === null ? 0 : m.mesures?.deesseur?.[Math.floor(m.tete * 100)] || 0, w = L * 0.55;
      c.save(); c.beginPath(); c.rect(0, 0, w, H); c.clip(); fondFreq(c, w, H, spectre);
      const p = []; for (let x = 0; x <= w; x += 2) p.push([x, H * 0.25 + (borne((FX(r.deesseurHz * 1.08) - x / w) / -0.05, 0, 1) * (v / 16) * H * 0.7)]);
      const lim = []; const max = 3 + (r.deesseur / 100) * 13, bord = r.deesseurHz * 1.08; for (let x = 0; x <= w; x += 2) lim.push([x, H * 0.25 + borne((FX(bord) - x / w) / -0.05, 0, 1) * (max / 16) * H * 0.7]);
      c.beginPath(); c.moveTo(0, H * 0.25); lim.forEach((q) => c.lineTo(...q)); c.lineTo(w, H * 0.25); c.fillStyle = 'rgba(227,6,19,0.35)'; c.fill(); ligne(c, p, C.or, 3); mot(c, 'Zone des « s »', w - 6, H * 0.25 - 14, C.blanc, 'right'); c.restore();
      c.save(); c.translate(w + 12, 0); c.beginPath(); c.rect(0, 0, L - w - 12, H); c.clip(); histoire(c, L - w - 12, H, m.mesures?.deesseur, m.tete, C.rouge, 18, L > 520 ? 'Baisse des « s »' : ''); c.restore();
    }} />
    <div className="potards"><Potard nom="Force" v={r.deesseur} defaut={NATUREL.deesseur} change={regle('deesseur')} />
      <Potard nom="À partir de" aide="Plus bas, il adoucit aussi les « ch »" v={r.deesseurHz} min={3000} max={8000} pas={100} unite="Hz" log defaut={4800} change={regle('deesseurHz')} /></div>
  </>;
}
function Compresseur({ r, regle, mesure }) {
  const aig = useRef(0);
  return <>
    <Ecran haut={230} tirer={(x, y) => regle('compression')(Math.round(borne(1 - y, 0, 1) * 100))} aide="Courbe du compresseur et aiguille de réduction" dessin={(c, L, H) => {
      const m = mesure(), k = m.tete === null ? -1 : Math.floor(m.tete * 100), w = Math.min(H * 1.25, L * 0.5), q = reglageComp(r.compression / 100), on = r.compression > 0;
      const X = (d) => ((d + 60) / 60) * w, Y = (d) => H - ((d + 60) / 60) * H, sort = (d) => d - (on ? baisseComp(d, q) : 0);
      for (let d = -50; d < 0; d += 10) { c.fillStyle = C.grille; c.fillRect(X(d), 0, 1, H); c.fillRect(0, Y(d), w, 1); }
      ligne(c, [[0, H], [w, 0]], C.sombre, 1);
      const p = []; for (let d = -60; d <= 0; d++) p.push([X(d), Y(sort(d))]); ligne(c, p, C.or, 3);
      if (on) { c.setLineDash([4, 4]); ligne(c, [[X(q.seuil), 0], [X(q.seuil), H]], C.blanc, 1); c.setLineDash([]); }
      const e = m.mesures?.entree?.[k]; if (e > -60) rond(c, X(Math.min(0, e)), Y(sort(Math.min(0, e))), 7, C.blanc);
      // vu-mètre à aiguille
      const v = m.mesures?.compression?.[k] || 0; aig.current += (v - aig.current) * 0.25;
      const cx = w + (L - w) / 2, R = Math.min(H * 0.78, (L - w) * 0.62), cy = H * 0.55 + R * 0.45, A = (d) => ((-140 + (1 - Math.min(20, d) / 20) * 100) * Math.PI) / 180;
      c.save(); c.beginPath(); c.roundRect(w + 14, 8, L - w - 22, H - 16, 12); c.fillStyle = '#fff3c4'; c.fill(); c.clip();
      for (const d of [0, 2, 4, 6, 10, 15, 20]) { const a = A(d); ligne(c, [[cx + Math.cos(a) * R, cy + Math.sin(a) * R], [cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10)]], d > 9 ? C.rouge : C.fond, 2); mot(c, `${d}`, cx + Math.cos(a) * (R + 11), cy + Math.sin(a) * (R + 11), d > 9 ? C.rouge : C.fond, 'center'); }
      const a = A(aig.current); ligne(c, [[cx, cy], [cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)]], C.fond, 2.5); mot(c, 'Réduction, dB', w + 28, 22, C.fond); c.restore();
    }} />
    <div className="potards">
      <Potard nom="Force" v={r.compression} defaut={NATUREL.compression} change={regle('compression')} />
      <Potard nom="Attaque" aide="Le temps avant de réagir" v={r.attaque} min={1} max={60} unite="ms" log defaut={6} change={regle('attaque')} />
      <Potard nom="Relâchement" aide="Le temps pour revenir" v={r.relache} min={40} max={600} pas={10} unite="ms" log defaut={140} change={regle('relache')} />
      <p className="lecture-comp">Seuil {Math.round(reglageComp(r.compression / 100).seuil)} dB<br />Taux {reglageComp(r.compression / 100).taux.toFixed(1).replace('.', ',')} : 1</p>
    </div>
  </>;
}
function Lampe({ r, regle, mesure }) {
  return <>
    <Ecran aide="Courbe de saturation" tirer={(x, y) => regle('chaleur')(Math.round(borne(1 - y, 0, 1) * 100))} dessin={(c, L, H) => {
      const f = courbeChaleur(r.chaleur / 100), m = mesure(), e = m.tete === null ? -90 : m.mesures?.entree?.[Math.floor(m.tete * 100)] ?? -60, lum = borne((e + 45) / 40, 0, 1) * (r.chaleur / 100);
      const w = L * 0.6, n = Math.max(Math.abs(f(1)), Math.abs(f(-1))), s = [], o = [];
      for (let x = 0; x <= w; x += 2) { const v = Math.sin((x / w) * Math.PI * 4) * 0.9; o.push([x, H / 2 - v * H * 0.4]); s.push([x, H / 2 - (f(v) / n) * 0.9 * H * 0.4]); }
      c.fillStyle = C.grille; c.fillRect(0, H / 2, w, 1); ligne(c, o, C.sombre, 1.5); ligne(c, s, C.or, 3);
      // la lampe s'allume avec la voix
      const cx = w + (L - w) / 2, cy = H / 2; const g = c.createRadialGradient(cx, cy, 4, cx, cy, H * 0.5); g.addColorStop(0, `rgba(245,158,0,${0.15 + lum * 0.85})`); g.addColorStop(1, 'rgba(245,158,0,0)'); c.fillStyle = g; c.fillRect(w, 0, L - w, H);
      c.strokeStyle = C.texte; c.lineWidth = 2; c.beginPath(); c.roundRect(cx - 28, cy - 62, 56, 112, [28, 28, 8, 8]); c.stroke(); c.fillStyle = C.sombre; c.fillRect(cx - 22, cy + 52, 44, 12);
      ligne(c, [[cx - 12, cy + 48], [cx - 12, cy - 10], [cx, cy - 34], [cx + 12, cy - 10], [cx + 12, cy + 48]], r.chaleur ? C.or : C.sombre, 2.5);
    }} />
    <div className="potards"><Potard nom="Chaleur" v={r.chaleur} defaut={0} change={regle('chaleur')} /><Potard nom="Douceur" aide="Arrondit les aigus, comme une vieille bande" v={r.douceur} defaut={0} change={regle('douceur')} /><Bascule nom="Effet téléphone" aide="La voix passe dans un combiné" v={r.telephone} change={regle('telephone')} /></div>
  </>;
}
function Echo({ r, regler, regle }) {
  const MAXT = 3000;
  return <>
    <Ecran tirer={(x, y) => regler({ echoTemps: Math.round(borne((x * MAXT) / 10, 6, 100)) * 10, echo: Math.round(borne(1 - y, 0, 1) * 100) })} aide="Répétitions de l’écho dans le temps. Tire la première barre." dessin={(c, L, H) => {
      const m = H / 2; c.fillStyle = C.grille; c.fillRect(0, m, L, 1); for (let t = 500; t < MAXT; t += 500) { c.fillStyle = C.grille; c.fillRect((t / MAXT) * L, 0, 1, H); mot(c, `${t / 1000} s`.replace('.', ','), (t / MAXT) * L + 4, H - 9); }
      mot(c, 'Gauche', L - 8, 12, C.texte, 'right'); mot(c, 'Droite', L - 8, H - 26, C.texte, 'right');
      c.fillStyle = C.blanc; c.fillRect(6, m - H * 0.42, 6, H * 0.84);
      let a = r.echo / 100; for (let k = 1; k * r.echoTemps < MAXT && a > 0.004; k++, a *= r.echoRetour / 100) { const x = (k * r.echoTemps * L) / MAXT, h = a * H * 0.42; c.fillStyle = C.or; if (k % 2) c.fillRect(x - 4, m - h, 8, h); else c.fillRect(x - 4, m, 8, h); if (k === 1) rond(c, x, m - h, 9, C.or); }
      if (!r.echo) rond(c, (r.echoTemps * L) / MAXT, m, 9, C.sombre);
    }} />
    <div className="potards">
      <Potard nom="Volume" v={r.echo} defaut={0} change={regle('echo')} />
      <Potard nom="Temps" v={r.echoTemps} min={60} max={1000} pas={10} unite="ms" defaut={300} change={regle('echoTemps')} />
      <Potard nom="Répétitions" v={r.echoRetour} max={85} defaut={30} change={regle('echoRetour')} />
    </div>
  </>;
}
function Reverb({ r, regler, regle }) {
  return <>
    <Ecran tirer={(x, y) => regler({ reverbTaille: Math.round(borne(x, 0, 1) * 100), reverb: Math.round(borne(1 - y, 0, 1) * 100) })} aide="Pièce autour de la voix. Tire le point : à droite, plus grand ; en haut, plus fort." dessin={(c, L, H) => {
      const t = r.reverbTaille / 100, a = r.reverb / 100, dur = 0.5 + t * 3.4;
      for (let k = 6; k >= 1; k--) { const s = (k / 6) * (0.25 + t * 0.75); c.strokeStyle = `rgba(90,84,255,${(0.15 + a * 0.85) * (1 - k / 8)})`; c.lineWidth = 2; const w = L * 0.46 * s, h = H * 0.44 * s, cx = L * 0.28, cy = H * 0.52; c.strokeRect(cx - w / 1.7, cy - h, (w * 2) / 1.7, h * 2); }
      rond(c, L * 0.28, H * 0.52, 5, C.blanc);
      const x0 = L * 0.58, w = L - x0 - 10; for (let x = 0; x < w; x += 4) { const s = (x / w) * 4, v = a * Math.exp((-4.6 * s) / dur) * (0.55 + 0.45 * Math.abs(Math.sin(x * 12.9898))); c.fillStyle = C.bleu; c.fillRect(x0 + x, H - 22 - v * (H - 50), 3, v * (H - 50)); }
      c.fillStyle = C.grille; c.fillRect(x0, H - 22, w, 1); for (let s = 1; s < 4; s++) mot(c, `${s} s`, x0 + (s / 4) * w, H - 10); mot(c, `Résonne ${dur.toFixed(1).replace('.', ',')} s`, x0, 14, C.blanc);
      const px = t * L, py = (1 - a) * H; rond(c, borne(px, 12, L - 12), borne(py, 12, H - 12), 11, C.or);
    }} />
    <div className="potards"><Potard nom="Volume" v={r.reverb} defaut={0} change={regle('reverb')} /><Potard nom="Taille" v={r.reverbTaille} defaut={30} change={regle('reverbTaille')} />
      <Potard nom="Départ" aide="Le temps avant que la pièce réponde : la voix reste plus nette" v={r.reverbPre} max={120} unite="ms" defaut={17} change={regle('reverbPre')} /><Potard nom="Clarté" aide="Pièce sombre à gauche, carrelage à droite" v={r.reverbTon} defaut={50} change={regle('reverbTon')} />
    </div>
  </>;
}
function Bascule({ nom, aide, v, change }) {
  return <button type="button" className="bascule" role="switch" aria-checked={v} title={aide} onClick={() => change(!v)}><i aria-hidden="true" /><b>{nom}</b></button>;
}

/** Niveaux gauche et droite, avec la crête qui retombe doucement. `micro` ajoute les décibels et un conseil. */
export function VuMetre({ vu, niveau, micro }) {
  const pics = useRef([-60, -60]), chiffre = useRef(null), conseil = useRef(null), tenu = useRef({ v: -60, t: 0 });
  return <div className="vumetre" data-micro={micro ? 'oui' : 'non'}>
    {micro && <div className="vu-micro"><b ref={chiffre}>−60 dB</b><span ref={conseil} data-etat="faible">Parle pour voir ton niveau</span></div>}
    <Ecran haut={micro ? 74 : 58} aide={micro ? 'Niveau du micro' : 'Niveau de sortie'} dessin={(c, L, H) => {
      const v = vu(), X = (d) => borne((d + 48) / 48, 0, 1) * L, h = (H - 22) / 2;
      if (micro) { c.fillStyle = '#23351f'; c.fillRect(X(-18), 0, X(-6) - X(-18), H - 19); }
      [0, 1].forEach((k) => { const d = v ? v[k].rms + 3 : -60, y = k * (h + 3); pics.current[k] = Math.max(v ? v[k].crete : -60, pics.current[k] - 0.4); for (let x = 0; x < L; x += 7) { const s = (x / L) * 48 - 48, on = x < X(d); if (!on && micro && s > -18 && s < -6) continue; c.fillStyle = on ? (s > -6 ? C.rouge : s > -14 ? C.or : '#ffe98f') : C.grille; c.fillRect(x, y, 5, h); } c.fillStyle = C.blanc; if (pics.current[k] > -47) c.fillRect(X(pics.current[k]) - 2, y, 3, h); });
      for (const d of [-36, -24, -18, -12, -6, -3]) mot(c, `${d}`, X(d), H - 7, C.texte, 'center');
      if (micro && chiffre.current) {
        const m = v ? Math.max(v[0].crete, v[1].crete) : -60, t = performance.now(), g = tenu.current;
        if (m > g.v || t - g.t > 1200) { g.v = m; g.t = t; }
        const e = !v ? 'attente' : g.v > -1 ? 'fort' : g.v > -5 ? 'limite' : g.v > -24 ? 'bon' : 'faible';
        chiffre.current.textContent = `${Math.max(-60, Math.round(g.v))} dB`.replace('-', '−');
        conseil.current.dataset.etat = e;
        conseil.current.textContent = { attente: 'Le micro s’ouvre…', fort: 'Trop fort, ça sature : baisse le gain', limite: 'Un peu fort, recule un peu', bon: 'Bon niveau', faible: 'Trop faible, rapproche-toi' }[e];
      }
    }} />
    {niveau !== undefined && <span><b>{niveau.toFixed(1).replace('.', ',')}</b> LUFS</span>}
  </div>;
}

/** Limiteur final, sur tout le mélange. */
export function Limiteur({ l, regler, mesure }) {
  return (
    <section className="module" data-marche={l.actif ? 'oui' : 'non'} aria-label="Limiteur">
      <header><div><h3>Limiteur</h3><p>Monte le son sans jamais dépasser le plafond. Il agit sur tout le mélange.</p></div>
        <button type="button" role="switch" className="marche" aria-checked={l.actif} onClick={() => regler({ actif: !l.actif })}>{l.actif ? 'Allumé' : 'Éteint'}</button></header>
      <Prereglages module="limiteur" v={l} choisir={(v) => regler({ ...v, actif: true })} />
      <Ecran haut={230} tirer={(x, y) => regler({ plafond: Math.round(borne(-y * 24, -12, -0.5) * 2) / 2 })} aide="Son avant et après le limiteur. Tire la ligne rouge pour régler le plafond." dessin={(c, L, H) => {
        const { sortie, resume, tete } = mesure(), Y = (d) => borne(-d / 24, 0, 1) * (H - 4) + 2;
        for (const d of [-3, -6, -9, -12, -18]) { c.fillStyle = C.grille; c.fillRect(0, Y(d), L, 1); mot(c, `${d}`, L - 6, Y(d) - 7, C.texte, 'right'); }
        if (sortie && tete !== null) {
          const k = Math.floor(tete * 100), N = Math.ceil(L / 3);
          for (let i = 0; i < N; i++) { const q = k - (N - i); if (q < 0) continue; const niv = resume[q] || 0, d = 20 * Math.log10(niv + 1e-6), r = sortie[q] || 0, x = i * 3; c.fillStyle = C.or; c.fillRect(x, Y(d), 2, H - Y(d)); if (r > 0.1) { c.fillStyle = C.rouge; c.fillRect(x, Y(d + r), 2, Math.max(1, Y(d) - Y(d + r))); } }
          const v = sortie[k] || 0; c.fillStyle = C.fond; c.fillRect(8, H - 32, 150, 24); mot(c, v > 0.1 ? `Retient ${v.toFixed(1).replace('.', ',')} dB` : 'Ne retient rien', 16, H - 20, C.blanc);
        } else mot(c, 'Appuie sur Écouter pour voir le limiteur travailler', L / 2, H / 2, C.texte, 'center');
        c.fillStyle = C.rouge; c.fillRect(0, Y(l.plafond) - 1, L, 3); mot(c, `Plafond ${String(l.plafond).replace('.', ',').replace('-', '−')} dB`, 10, Y(l.plafond) + 14, C.blanc);
      }} />
      <div className="potards">
        <Potard nom="Gain" aide="Plus tu montes, plus le son est dense et fort" v={l.gain} max={18} pas={0.5} unite="dB" defaut={0} change={(v) => regler({ gain: v })} />
        <Potard nom="Plafond" aide="Le son ne dépasse jamais cette limite" v={l.plafond} min={-12} max={-0.5} pas={0.5} unite="dB" defaut={-1.5} change={(v) => regler({ plafond: v })} />
        <Potard nom="Relâchement" aide="Le temps pour revenir" v={l.relache} min={10} max={500} pas={5} unite="ms" log defaut={80} change={(v) => regler({ relache: v })} />
      </div>
    </section>
  );
}

const RACK = [
  ['bruit', 'Nettoyage', 'Enlève le ventilateur, la rue, le souffle du micro.', Bruit],
  ['souffles', 'Respirations', 'Baisse ce qui traîne entre les phrases.', Souffles],
  ['eq', 'Égaliseur', 'Tire les quatre points pour dessiner le son de ta voix.', Egaliseur],
  ['deesseur', 'Dé-esseur', 'Adoucit les « s » et les « ch » qui sifflent.', Deesseur],
  ['compression', 'Compresseur', 'Rapproche les mots faibles et les mots forts.', Compresseur],
  ['chaleur', 'Chaleur', 'Le grain d’une vieille lampe de studio.', Lampe],
  ['echo', 'Écho', 'La voix se répète, à gauche puis à droite.', Echo],
  ['reverb', 'Réverb', 'La pièce autour de la voix.', Reverb],
];
const utile = (m, r) => (m === 'eq' ? !!(r.graves || r.mediums || r.presence || r.brillance) : r[m] > 0);

/** Chaîne d'effets : chaque module a son voyant, celui qu'on choisit s'ouvre en grand. */
export default function RackVoix({ r, regler, mesure, spectre, suite, ouvert, setOuvert }) {
  const [, nom, aide, Module] = RACK.find(([m]) => m === ouvert) || [];
  const regle = (k) => (v) => regler({ [k]: v });
  const marche = (m) => !r.eteint.includes(m);
  const basculer = (m) => regler({ eteint: marche(m) ? [...r.eteint, m] : r.eteint.filter((x) => x !== m) });
  return (
    <div className="rack">
      <div className="rack-chaine" role="tablist" aria-label="Chaîne d’effets">
        {RACK.map(([m, n]) => (
          <button key={m} type="button" role="tab" aria-selected={ouvert === m} onClick={() => setOuvert(m)}><i data-on={marche(m) && utile(m, r) ? 'oui' : 'non'} aria-hidden="true" />{n}</button>
        ))}
        {suite.map(([m, n, on]) => <button key={m} type="button" role="tab" aria-selected={ouvert === m} onClick={() => setOuvert(m)}><i data-on={on ? 'oui' : 'non'} aria-hidden="true" />{n}</button>)}
      </div>
      {Module && (
        <section className="module" data-marche={marche(ouvert) ? 'oui' : 'non'} aria-label={nom}>
          <header><div><h3>{nom}</h3><p>{aide}</p></div>
            <button type="button" role="switch" className="marche" aria-checked={marche(ouvert)} onClick={() => basculer(ouvert)}>{marche(ouvert) ? 'Allumé' : 'Éteint'}</button></header>
          <Prereglages module={ouvert} v={r} choisir={(v) => regler({ ...v, eteint: r.eteint.filter((x) => x !== ouvert) })} />
          <Module r={r} regle={regle} regler={regler} mesure={mesure} spectre={spectre} eteint={!marche(ouvert)} />
        </section>
      )}
    </div>
  );
}
