import { Fragment } from 'react';

function Choix({ titre, liste }) {
  return (
    <div role="group" aria-label={titre} className="editeur-choix">
      <span>{titre}</span>
      <div>
        {liste.map((c) => (
          <button key={c.nom} onClick={c.choisir} aria-pressed={c.actif} disabled={c.non} style={{ background: c.fond, color: c.texte }}>{c.nom}</button>
        ))}
      </div>
    </div>
  );
}
function Champ({ nom, aide, long, ...reste }) {
  return (
    <label className={long ? 'editeur-long' : undefined}>
      {nom}
      {long ? <textarea rows={3} {...reste} /> : <input type="text" {...reste} />}
      {aide && <small>{aide}</small>}
    </label>
  );
}

export default function EditeurScene({ v }) {
  return (
    <div className="editeur" role="group" aria-label="Modifier la scène">
      <Champ nom="Nom de la scène" maxLength={40} value={v.sNom} onChange={v.sEcrireNom} />
      <Choix titre="Ce qu’on voit" liste={v.sImages} />
      {v.sTexteOui && (
        <Fragment>
          <Champ nom="Grand titre" maxLength={60} value={v.sTitre} onChange={v.sEcrireTitre} />
          <Champ nom={v.sEcranOui ? 'Petit texte' : 'Texte à afficher'} long={!v.sEcranOui} maxLength={v.sEcranOui ? 120 : 400} value={v.sTexte} onChange={v.sEcrireTexte} />
        </Fragment>
      )}
      {v.sIncrustOui && (
        <Fragment>
          <Choix titre="En grand" liste={v.sGrands} />
          <Choix titre="En petit, par-dessus" liste={v.sPetits} />
          <Choix titre="Place du petit" liste={v.sCoins} />
          <Choix titre="Taille du petit" liste={v.sTailles} />
          {v.sInverser && <div className="editeur-fin"><button onClick={v.sInverser}>Inverser le grand et le petit</button></div>}
        </Fragment>
      )}
      {v.sDuoOui && <Champ nom="Ton nom ou pseudo" aide="Le nom de l’invité se change dans « Invités »." maxLength={40} value={v.sMonNom} onChange={v.sEcrireMonNom} />}
      {v.sCouleurOui && <Choix titre={v.sEcranOui || v.sTexteOui ? 'Couleur' : 'Couleur du fond'} liste={v.sCouleurs} />}
      {v.sCameraOui && <Choix titre="Cadre autour des caméras" liste={v.sCadres} />}
      {v.sCameraOui && <Choix titre="Bande" liste={v.sBandes} />}
      <Champ nom="Texte défilant en bas de l’écran" long maxLength={400} placeholder="Laisse vide pour ne rien afficher" value={v.sDefile} onChange={v.sEcrireDefile} />
      {v.sImageOui && <Choix titre="Logo" liste={v.sLogos} />}
      {v.sImageOui && <Choix titre="Mention" liste={v.sMentions} />}
      <div className="editeur-fin">
        <button onClick={v.passer} disabled={v.pareil} style={{ background: v.passerFond, color: v.passerTexte }}>{v.passerNom}</button>
        <button onClick={v.sFermer} style={{ background: '#FCC817', color: '#030304' }}>Terminer</button>
        <button onClick={v.sSupprimer}>Supprimer cette scène</button>
      </div>
    </div>
  );
}
