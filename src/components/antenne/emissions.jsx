// Émissions enregistrées pendant cette séance.
export default function Emissions({ v }) {
  return (
    <section className="emissions" aria-label="Émissions enregistrées">
      <h2>Émissions enregistrées</h2>
      {!v.recs.length && <p>{v.eAide}</p>}
      {v.recs.map((e) => (
        <div key={e.id}>
          <label>
            Nom de l’émission
            <input type="text" maxLength={80} value={e.nom} onChange={e.renommer} />
          </label>
          <span>{e.info}</span>
          <p>
            <a href={e.video} download={e.fVideo}>Télécharger la vidéo</a>
            <a href={e.audio} download={e.fAudio}>Télécharger le son</a>
            <button onClick={e.supprimer}>{e.sNom}</button>
          </p>
        </div>
      ))}
      {v.recs.length > 0 && <p>La vidéo est déjà partie dans tes téléchargements. Cette liste s’efface quand tu fermes la régie.</p>}
    </section>
  );
}
