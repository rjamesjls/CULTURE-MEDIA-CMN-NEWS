import Camera from './camera';
import MicroIcone from './micro-icone';

/** Raccourci sur l'écran principal : couper le micro de l'invité sans chercher. */
export function MicrosInvites({ v }) {
  return v.invites.map((x) => (
    <button key={x.id} type="button" className="micro-invite" data-ouvert={x.sonne ? 'oui' : 'non'} aria-pressed={!x.micro} onClick={x.couper}>
      <MicroIcone ouvert={x.sonne} />
      <span>{x.nom} : {x.etatMicro}</span>
      <b>{x.micro ? 'Couper' : 'Rouvrir'}</b>
    </button>
  ));
}

function Demande({ x, complet }) {
  const acceptee = x.etat === 'acceptee';
  return (
    <div className="demande" role="group" aria-label={`Demande de ${x.nom}`}>
      <div><b>{x.nom}</b><span>{acceptee ? 'Accepté, il arrive en coulisses…' : `Veut monter ${x.mode === 'audio' ? 'en audio' : 'en vidéo'}${x.mot ? ` : ${x.mot}` : ''}`}</span></div>
      <div>
        {!acceptee && <button data-oui="" onClick={x.accepter} disabled={!x.possible}>{x.possible ? 'Accepter' : 'Déjà 4 invités'}</button>}
        <button onClick={x.refuser}>{acceptee ? 'Annuler' : 'Refuser'}</button>
        {complet && !acceptee && <button onClick={x.bloquer}>Bloquer</button>}
      </div>
    </div>
  );
}
/** Sur l'écran principal : la première demande en attente, à accepter sans changer d'onglet. */
export function DemandeRapide({ v }) {
  const x = v.demandes.find((d) => d.etat === 'attente');
  return x ? <div className="demandes-rapide" role="status"><Demande x={x} /></div> : null;
}

export default function Invites({ v }) {
  return (
    <section className="invites" aria-label="Invités">
      <div className="invites-haut">
        <div><h2>Invités</h2>
        <p>Envoie un lien, la personne t’appelle en vidéo. Elle arrive d’abord en coulisses : le public ne la voit que quand tu la mets à l’antenne. Tu peux avoir quatre invités, avec le même lien.</p></div>
        {!v.monterAbsent && <button role="switch" aria-checked={v.monter} className="demandes-marche" onClick={v.monterBascule}>{v.monter ? 'Demandes du public ouvertes' : 'Demandes du public fermées'}</button>}
      </div>
      {v.demandes.length > 0 && <div className="demandes">{v.demandes.map((x) => <Demande key={x.id} x={x} complet />)}</div>}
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
                  {x.flux ? <Camera flux={x.flux} nom={x.nom} /> : <span>{x.audio ? 'En audio' : 'Caméra coupée'}</span>}
                  <button className="invite-micro" data-ouvert={x.sonne ? 'oui' : 'non'} onClick={x.couper} aria-pressed={!x.micro} aria-label={x.micro ? `Couper le micro de ${x.nom}` : `Rouvrir le micro de ${x.nom}`}><MicroIcone ouvert={x.sonne} /></button>
                  <em>{x.antenne ? 'À l’antenne' : 'En coulisses'}</em>
                </div>
                <label>Nom ou pseudo<input type="text" maxLength={40} value={x.nom} onChange={x.renommer} /></label>
                <div className="invite-boutons">
                  <button onClick={x.basculer} disabled={x.complet} data-fort="" data-rouge={x.antenne ? undefined : ''}>{x.antenne ? 'Retirer de l’antenne' : 'Mettre à l’antenne'}</button>
                  <button onClick={x.couper}><MicroIcone ouvert={!x.micro} taille={18} /> {x.micro ? 'Couper son micro' : 'Rouvrir son micro'}</button>
                  {!x.antenne && v.direct && <button onClick={x.ecouter}>{x.ecoute ? 'Ne plus l’écouter' : 'L’écouter'}</button>}
                  <button onClick={x.sortir}>Raccrocher</button>
                </div>
                {x.antenne && <label className="invite-volume">Volume<input type="range" min="0" max="100" value={x.volume} onChange={x.regler} /></label>}
                <small>{x.etatMicro[0].toUpperCase() + x.etatMicro.slice(1)}</small>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
