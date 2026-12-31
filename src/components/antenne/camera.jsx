'use client';
import { useEffect, useRef } from 'react';
export default function Camera({ flux }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = flux || null;
  }, [flux]);
  return <video ref={ref} autoPlay muted playsInline aria-label="Ta caméra" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />;
}
