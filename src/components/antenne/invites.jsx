import Camera from './camera';

export default function Invites({ v }) {
  return (
    <section className="invites" aria-label="Invités">
      <div className="invites-haut">
        <h2>Invités</h2>
        <p>Envoie un lien, la personne t’appelle en vidéo. Elle arrive d’abord en coulisses : le public ne la voit que quand tu la mets à l’antenne.</p>
      </div>
      {!v.coulisses ? (
        <button className="invites-ouvrir" onClick={v.ouvrirCoulisses}>Inviter quelqu’un en vidéo</button>
      ) : (
        <>
          <div className="invites-lien">
            <button onClick={v.partager} data-fort="">{v.partagerNom}</button>
            <button onClick={v.nouveauLien}>Changer le lien</button>
            <button onClick={v.fermerCoulisses}>Fermer les coulisses</button>
            <input readOnly value={v.lienInvite} onFocus={(e) => e.target.select()} aria-label="Lien d’invitation" />
          </div>
          {!v.direct && (
            <label className="casque">
              <input type="checkbox" checked={v.aparte} onChange={v.aparteBascule} />
              <span><b>Parler avec l’invité hors antenne</b>Le public n’entend rien tant que tu n’as pas pris l’antenne.</span>
            </label>
          )}
          {!v.invites.length && <p role="status">{v.invitesAttente}</p>}
          <div className="invites-liste">
            {v.invites.map((x) => (
              <div key={x.id} data-antenne={x.antenne ? 'oui' : 'non'}>
                <div className="invite-image">
                  {x.flux ? <Camera flux={x.flux} nom={x.nom} /> : <span>Caméra coupée</span>}
                  <em>{x.antenne ? 'À l’antenne' : 'En coulisses'}</em>
                </div>
                <label>Nom ou pseudo<input type="text" maxLength={40} value={x.nom} onChange={x.renommer} /></label>
                <div className="invite-boutons">
                  <button onClick={x.basculer} data-fort="" data-rouge={x.antenne ? undefined : ''}>{x.antenne ? 'Retirer de l’antenne' : 'Mettre à l’antenne'}</button>
                  {x.antenne && <button onClick={x.couper}>{x.micro ? 'Couper son micro' : 'Rouvrir son micro'}</button>}
                  {!x.antenne && v.direct && <button onClick={x.ecouter}>{x.ecoute ? 'Ne plus l’écouter' : 'L’écouter'}</button>}
                  <button onClick={x.sortir}>Raccrocher</button>
                </div>
                {x.antenne && <label className="invite-volume">Volume<input type="range" min="0" max="100" value={x.volume} onChange={x.regler} /></label>}
                {x.muet && <small>Son micro est coupé.</small>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
