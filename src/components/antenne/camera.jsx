'use client';
import { useEffect, useRef } from 'react';
export default function Camera({ flux, nom = 'Ta caméra' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.srcObject = flux || null;
    if (flux) el.play().catch(() => {});
  }, [flux]);
  return <video ref={ref} autoPlay muted playsInline aria-label={nom} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />;
}

/** Fait entendre la voix de l'invité dans la régie. */
export function VoixInvite({ piste, muet, volume }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.srcObject = piste ? new MediaStream([piste]) : null;
    if (piste) el.play().catch(() => {});
  }, [piste]);
  useEffect(() => { ref.current.volume = volume / 100; }, [volume]);
  return <audio ref={ref} muted={muet} autoPlay playsInline />;
}
