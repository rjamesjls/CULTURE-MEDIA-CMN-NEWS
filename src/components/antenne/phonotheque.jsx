'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/afoluku-radio/audio';

const SORTES = [['music', 'Musique'], ['jingle', 'Jingle'], ['voiceover', 'Voix'], ['advertisement', 'Publicité']];
const duree = (n) => `${Math.floor(n / 60)} min ${String(Math.floor(n % 60)).padStart(2, '0')}`;

function Ligne({ m, surListe }) {
  const [d, setD] = useState({ nom: m.nom, artiste: m.artiste, sorte: m.sorte });
  const [etat, setEtat] = useState('');
  const change = d.nom !== m.nom || d.artiste !== m.artiste || d.sorte !== m.sorte;
  const champ = (k) => ({ value: d[k], onChange: (e) => { setD({ ...d, [k]: e.target.value }); setEtat(''); } });
  const garder = async (e) => {
    e.preventDefault();
    setEtat('Envoi…');
    try {
      surListe((await api('/api/antenne/titres', 'PATCH', { id: m.id, ...d })).bibliotheque);
      setEtat('Enregistré');
    } catch (x) { setEtat(x.message); }
  };
  return (
    <form onSubmit={garder}>
      <input aria-label="Titre" required maxLength={120} {...champ('nom')} />
      <input aria-label={`Artiste de ${m.nom}`} placeholder="Artiste" maxLength={120} {...champ('artiste')} />
      <select aria-label={`Type de ${m.nom}`} {...champ('sorte')}>{SORTES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
      <em>{duree(m.total)}</em>
      <button disabled={!change}>{change ? 'Enregistrer' : etat || 'À jour'}</button>
      {change && etat && <span role="alert" style={{ gridColumn: '1 / -1' }}>{etat}</span>}
    </form>
  );
}

export default function Phonotheque() {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { api('/api/antenne/regie').then((d) => setListe(d.bibliotheque)).catch((e) => setErreur(e.message)); }, []);
  const cle = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const vus = (liste || []).filter((m) => cle(`${m.nom} ${m.artiste}`).includes(cle(q.trim())));
  return (
    <div className="antenne phono clair">
      <header>
        <h1>Musique</h1>
        <Link href="/admin/regie">Retour à la régie</Link>
      </header>
      <main>
        <input className="cherche" type="search" aria-label="Chercher un titre" placeholder="Titre ou artiste" value={q} onChange={(e) => setQ(e.target.value)} />
        <p style={{ margin: '0 0 12px', fontWeight: 500 }} role="status">{erreur || (liste ? `${vus.length} titre${vus.length > 1 ? 's' : ''}. Pour importer un fichier, utilise le bouton plus de la timeline.` : 'Chargement…')}</p>
        {vus.map((m) => <Ligne key={m.id} m={m} surListe={setListe} />)}
      </main>
    </div>
  );
}
