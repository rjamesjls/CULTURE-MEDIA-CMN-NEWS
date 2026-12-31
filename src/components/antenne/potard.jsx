'use client';
import { useRef } from 'react';

/** Bouton rotatif : on tire vers le haut ou le bas, molette et flèches marchent aussi, double-clic pour remettre à zéro. */
export default function Potard({ nom, v, min = 0, max = 100, pas = 1, unite = '%', defaut, change, aide, log }) {
  const g = useRef(null);
  const versK = (x) => (log ? Math.log(x / min) / Math.log(max / min) : (x - min) / (max - min));
  const deK = (k) => { const c = Math.max(0, Math.min(1, k)), x = log ? min * (max / min) ** c : min + c * (max - min); return Math.max(min, Math.min(max, +(Math.round(x / pas) * pas).toFixed(2))); };
  const k = versK(v), centre = min < 0 && max > 0 ? versK(0) : 0, angle = (x) => -135 + x * 270;
  const point = (a, r) => { const t = ((a - 90) * Math.PI) / 180; return `${(32 + r * Math.cos(t)).toFixed(2)} ${(32 + r * Math.sin(t)).toFixed(2)}`; };
  const arc = (a, b) => { const [x, y] = a < b ? [a, b] : [b, a]; return `M${point(angle(x), 27)}A27 27 0 ${(y - x) * 270 > 180 ? 1 : 0} 1 ${point(angle(y), 27)}`; };
  const texte = `${unite === 'dB' && v > 0 ? '+' : ''}${unite === 'Hz' && v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' kHz' : `${String(v).replace('.', ',')} ${unite}`}`;
  const bas = (e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); g.current = { y: e.clientY, x: e.clientX, k }; };
  const bouge = (e) => { if (!g.current) return; const n = deK(g.current.k + (g.current.y - e.clientY + (e.clientX - g.current.x) * 0.5) / (e.shiftKey ? 700 : 170)); if (n !== v) change(n); };
  const touche = (e) => {
    const s = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key];
    if (s) { e.preventDefault(); let n = deK(k + s); if (n === v) n = Math.max(min, Math.min(max, v + Math.sign(s) * pas)); change(n); }
    else if (e.key === 'Home') { e.preventDefault(); change(min); } else if (e.key === 'End') { e.preventDefault(); change(max); }
  };
  return (
    <div className="potard" title={aide}>
      <div role="slider" tabIndex={0} aria-label={nom} aria-valuemin={min} aria-valuemax={max} aria-valuenow={v} aria-valuetext={texte} onPointerDown={bas} onPointerMove={bouge} onPointerUp={() => { g.current = null; }} onPointerCancel={() => { g.current = null; }} onDoubleClick={() => defaut !== undefined && change(defaut)} onKeyDown={touche}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d={arc(0, 1)} className="potard-rail" />
          {Math.abs(k - centre) > 0.004 && <path d={arc(centre, k)} className="potard-valeur" />}
          <circle cx="32" cy="32" r="20" className="potard-corps" />
          <path d={`M${point(angle(k), 9)}L${point(angle(k), 18)}`} className="potard-trait" />
        </svg>
      </div>
      <b>{nom}</b>
      <output>{texte}</output>
    </div>
  );
}
