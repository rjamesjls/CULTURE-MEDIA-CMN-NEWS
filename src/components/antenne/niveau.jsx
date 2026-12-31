'use client';
import { useEffect, useRef, useState } from 'react';

const N = 12;
// Montre que le micro capte vraiment : les barres suivent la voix, et un message apparaît si rien n'arrive.
export default function Niveau({ lire, ouvert }) {
  const barres = useRef([]);
  const [muet, setMuet] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    let image, entendu = performance.now(), doux = 0, dit = false;
    const tour = (t) => {
      image = requestAnimationFrame(tour);
      const v = lire();
      doux = v > doux ? v : doux * 0.9;
      if (v > 0.12) entendu = t;
      const rien = t - entendu > 5000;
      if (rien !== dit) { dit = rien; setMuet(rien); }
      barres.current.forEach((b, i) => { if (b) b.style.opacity = doux * N > i + 0.3 ? 1 : 0.25; });
    };
    image = requestAnimationFrame(tour);
    return () => { cancelAnimationFrame(image); setMuet(false); };
  }, [ouvert, lire]);
  return (
    <span className="niveau" data-ouvert={ouvert ? 'oui' : 'non'}>
      <span aria-hidden="true">{Array.from({ length: N }, (_, i) => <i key={i} ref={(e) => { barres.current[i] = e; }} />)}</span>
      <em role="status">{!ouvert ? 'Micro coupé' : muet ? 'Je n’entends rien' : 'Micro ouvert'}</em>
    </span>
  );
}
