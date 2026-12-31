// Ce qui se pose sur l'image du public : bande, mention rouge et logo.
export default function Habillage({ bande, mention, logo }) {
  return (
    <div className="habillage">
      {mention && <div className="hab-mention"><i className="pt" aria-hidden="true" />{mention}</div>}
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <div className="hab-logo"><img src="/antenne/logo-noir.png" alt="Logo AFOLUKU" /></div>
      )}
      {bande?.haut && bande.id === 'defile' && (
        <div className="hab-bande hab-defile"><b>{bande.haut}</b><div><span className="df">{bande.bas}</span></div></div>
      )}
      {bande?.haut && bande.id !== 'defile' && (
        <div className="hab-bande bn" key={`${bande.emi}${bande.haut}${bande.bas}`}>
          <b>{bande.emi || bande.haut}</b>
          {(bande.emi || bande.bas) && <p className="bs">{bande.emi && <strong>{bande.haut}</strong>}<span>{bande.bas}</span></p>}
        </div>
      )}
    </div>
  );
}
