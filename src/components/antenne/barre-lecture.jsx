// Commandes de la musique à l'antenne, toujours visibles sous la barre du direct.
const ICONES = { precedent: 'M4 4H8V22H4ZM23 4V22L10 13Z', stop: 'M5 5H21V21H5Z', suivant: 'M22 4H18V22H22ZM3 4V22L16 13Z' };

function Bouton({ aide, trace, agir, grand }) {
  return (
    <button onClick={agir} aria-label={aide} title={aide} data-grand={grand ? 'oui' : undefined}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 26 26">
        <path d={trace} fill="currentColor" />
      </svg>
    </button>
  );
}

export default function BarreLecture({ v }) {
  return (
    <section className="lecture" aria-label="Musique à l’antenne">
      <div className="lecture-titre">
        <b>{v.cNom}</b>
        <span>{v.cInfo}</span>
      </div>
      <div className="lecture-boutons">
        <Bouton aide="Titre précédent" trace={ICONES.precedent} agir={v.precedent} />
        <Bouton aide={v.lNom} trace={v.lIcone} agir={v.lire} grand />
        <Bouton aide="Arrêter la musique" trace={ICONES.stop} agir={v.stop} />
        <Bouton aide="Titre suivant" trace={ICONES.suivant} agir={v.suivant} />
        <button className="enregistrer" onClick={v.enregistrer} aria-pressed={v.enr} aria-label={v.enr ? v.eNom : 'Enregistrer l’émission'}>{v.eCourt}</button>
      </div>
      <div className="lecture-temps">
        <span>{v.cPos}</span>
        <input type="range" min="0" max={v.cSec} value={v.pos} onChange={v.deplacer} aria-label="Position dans le titre" />
        <span>{v.cDuree}</span>
      </div>
    </section>
  );
}
