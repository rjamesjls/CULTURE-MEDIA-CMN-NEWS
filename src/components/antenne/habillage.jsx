// Ce qui se pose sur l'image du public : bande, texte défilant, mention rouge et logo.
export default function Habillage({ bande, defile, mention, logo }) {
  const ancien = bande?.haut && bande.id === 'defile';
  return (
    <div className="habillage" data-defile={defile ? 'oui' : 'non'}>
      {mention && <div className="hab-mention"><i className="pt" aria-hidden="true" />{mention}</div>}
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <div className="hab-logo"><img src="/antenne/logo-noir.png" alt="Logo AFOLUKU" /></div>
      )}
      {ancien && <div className="hab-bande hab-defile"><b>{bande.haut}</b><div><span className="df">{bande.bas}</span></div></div>}
      {bande?.haut && !ancien && (
        <div className="hab-bande bn" key={`${bande.emi}${bande.haut}${bande.bas}`}>
          <b>{bande.emi || bande.haut}</b>
          {(bande.emi || bande.bas) && <p className="bs">{bande.emi && <strong>{bande.haut}</strong>}<span>{bande.bas}</span></p>}
        </div>
      )}
      {defile && <div className="hab-ligne"><span className="df" style={{ animationDuration: `${Math.round(12 + defile.length / 7)}s` }}>{defile}</span></div>}
    </div>
  );
}
