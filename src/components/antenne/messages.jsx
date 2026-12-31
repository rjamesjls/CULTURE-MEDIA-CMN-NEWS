'use client';
// Régie : ce que le public envoie, et le sondage.
import { useState } from 'react';
import { EMOJIS, colle, parts } from '@/lib/antenne/public';

const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const duree = (s) => `0:${String(Math.max(1, Math.round(s))).padStart(2, '0')}`;

function Sondage({ g }) {
  const [question, setQuestion] = useState(''), [choix, setChoix] = useState(['', '']);
  const s = g.sondage;
  if (s) {
    const { total, liste } = parts(s.choix, g.votes);
    return (
      <section className="boite-sondage" aria-label="Sondage">
        <h2>{colle(s.question)}</h2>
        <ul>{liste.map((c, i) => <li key={i}><i aria-hidden="true" style={{ width: `${c.part}%` }} /><b>{c.nom}</b><span>{c.n} vote{c.n > 1 ? 's' : ''}, {c.part} %</span></li>)}</ul>
        <p role="status">{s.ouvert ? (g.direct ? 'Le public vote en ce moment' : 'Le vote commencera quand tu prendras l’antenne') : 'Vote fermé'}, {total} vote{total > 1 ? 's' : ''}.</p>
        <div className="boite-actions">
          <button data-fort={s.image ? undefined : ''} aria-pressed={s.image} onClick={() => g.majSondage({ image: !s.image })}>{s.image ? 'Retirer de l’image' : 'Montrer à l’image'}</button>
          <button onClick={() => g.majSondage({ ouvert: !s.ouvert })}>{s.ouvert ? 'Fermer le vote' : 'Rouvrir le vote'}</button>
          <button onClick={g.finSondage}>Terminer le sondage</button>
        </div>
      </section>
    );
  }
  const pret = question.trim() && choix.filter((c) => c.trim()).length > 1;
  return (
    <form className="boite-sondage" aria-label="Nouveau sondage" onSubmit={(e) => { e.preventDefault(); if (!pret) return; g.lancer(question.trim(), choix.map((c) => c.trim()).filter(Boolean)); setQuestion(''); setChoix(['', '']); }}>
      <h2>Sondage</h2>
      <label>Ta question<input maxLength={120} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Quel son on passe après ?" /></label>
      {choix.map((c, i) => <label key={i}>Réponse {i + 1}<input maxLength={40} value={c} onChange={(e) => setChoix(choix.map((x, j) => (j === i ? e.target.value : x)))} /></label>)}
      <div className="boite-actions">
        {choix.length < 4 && <button type="button" onClick={() => setChoix([...choix, ''])}>Ajouter une réponse</button>}
        <button data-fort="" disabled={!pret}>Lancer le sondage</button>
      </div>
    </form>
  );
}

export default function Messages({ v }) {
  const g = v.msg;
  if (g.absent) return <section className="boite"><h2>Messages du public</h2><p>Cette partie attend la création de ses tables dans la base.</p></section>;
  return (
    <div className="boite">
      <section aria-label="Messages du public">
        <header>
          <h2>Messages du public</h2>
          <button role="switch" aria-checked={g.ouverts} className="boite-marche" onClick={g.basculer}>{g.ouverts ? 'Ouverts pendant le direct' : 'Fermés'}</button>
        </header>
        {EMOJIS.some((e) => g.reactions[e]) && <p className="boite-reactions" aria-label="Réactions depuis le début">{EMOJIS.filter((e) => g.reactions[e]).map((e) => <span key={e}>{e} {g.reactions[e]}</span>)}</p>}
        {!g.liste.length && <p>{!g.ouverts ? 'Le public ne peut pas t’écrire pour le moment.' : g.direct ? 'Rien pour l’instant. Invite ton public à t’envoyer un vocal depuis la page de la radio.' : 'Les vocaux, messages et dédicaces arriveront ici pendant ton direct.'}</p>}
        <ul className="boite-liste">
          {g.liste.map((m) => (
            <li key={m.id} data-antenne={m.antenne ? 'oui' : 'non'} data-passe={m.etat === 'passe' ? 'oui' : 'non'}>
              <div><b>{m.nom}</b><span>{{ vocal: `Vocal, ${duree(m.duree)}`, texte: 'Message', dedicace: `Dédicace pour ${m.pour}` }[m.sorte]}, {heure(m.cree)}{m.etat === 'passe' ? ', déjà passé' : ''}</span></div>
              {m.texte && <p>{m.texte}</p>}
              <div className="boite-actions">
                {m.sorte === 'vocal' ? <>
                  <button onClick={m.ecouter} aria-pressed={m.enEcoute}>{m.enEcoute ? 'Arrêter' : 'Écouter au casque'}</button>
                  <button data-fort="" data-rouge={m.antenne ? '' : undefined} onClick={m.passer} disabled={!m.possible}>{m.antenne ? `${m.reste} Couper` : 'Passer à l’antenne'}</button>
                </> : <button data-fort="" data-rouge={m.antenne ? '' : undefined} onClick={m.passer} disabled={!m.possible}>{m.antenne ? 'Retirer de l’image' : 'Afficher à l’image'}</button>}
                <button onClick={m.effacer} aria-label={`Supprimer le message de ${m.nom}`}>Supprimer</button>
                <button onClick={m.bloquer} aria-label={`Bloquer ${m.nom}`}>Bloquer</button>
              </div>
            </li>
          ))}
        </ul>
        {!g.direct && g.liste.length > 0 && <p>Prends l’antenne pour passer un message. <button className="boite-vider" onClick={g.vider}>Tout effacer</button></p>}
      </section>
      <Sondage g={g} />
    </div>
  );
}
