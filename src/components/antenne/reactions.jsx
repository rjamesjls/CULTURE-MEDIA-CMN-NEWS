'use client';
import { useEffect, useRef } from 'react';

/** Emojis qui montent sur l'image. `lire()` rend les totaux connus ; seule la hausse s'affiche. */
export default function Reactions({ lire }) {
  const zone = useRef(null), source = useRef(lire);
  useEffect(() => { source.current = lire; });
  useEffect(() => {
    const el = zone.current, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let avant = null;
    const attente = new Set();
    const tic = setInterval(() => {
      const r = source.current();
      if (!r) return;
      if (avant) for (const [e, n] of Object.entries(r)) {
        const plus = Math.min(12, n - (avant[e] || 0));
        for (let k = 0; k < plus && el.childElementCount < 60; k++) {
          const t = setTimeout(() => {
            attente.delete(t);
            const s = document.createElement('span');
            s.textContent = e;
            s.style.left = `${6 + Math.random() * 84}%`;
            s.style.setProperty('--x', `${Math.random() * 40 - 20}px`);
            if (calme) s.dataset.calme = 'oui';
            el.append(s);
            const f = setTimeout(() => { attente.delete(f); s.remove(); }, 3000);
            attente.add(f);
          }, Math.random() * (plus > 2 ? 3500 : 200));
          attente.add(t);
        }
      }
      avant = { ...r };
    }, 300);
    return () => { clearInterval(tic); attente.forEach(clearTimeout); el?.replaceChildren(); };
  }, []);
  return <div ref={zone} className="pluie" aria-hidden="true" />;
}
