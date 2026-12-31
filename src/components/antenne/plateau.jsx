// Image composée de l'émission : une caméra, deux caméras, ou une caméra et un texte.
// Le même composant sert dans la régie et chez le public ; `vertical` empile les cases de haut en bas.
function Case({ children, nom }) {
  return (
    <figure className="case">
      {children}
      {nom && <figcaption>{nom}</figcaption>}
    </figure>
  );
}

export default function Plateau({ montage, camera, invite, nomInvite, vertical, defile }) {
  if (!montage) return <div className="plateau">{camera}</div>;
  const { type, titre, texte, couleur, cadre, nom } = montage;
  const taille = texte.length > 220 ? 'petit' : texte.length > 90 ? 'moyen' : 'grand';
  return (
    <div className="plateau" data-cadre={cadre} data-couleur={couleur} data-format={vertical ? 'vertical' : 'tv'} data-defile={defile ? 'oui' : 'non'}>
      {type !== 'Invité' && <Case nom={type === 'Duo' ? nom : ''}>{camera}</Case>}
      {type === 'Texte' && (
        <div className="case case-texte" data-taille={taille}>
          {titre && <b>{titre}</b>}
          {texte && <p>{texte}</p>}
        </div>
      )}
      {(type === 'Duo' || type === 'Invité') && <Case nom={nomInvite}>{invite || <span className="case-vide">Ton invité</span>}</Case>}
    </div>
  );
}
