import { geometrie, placer } from '@/lib/antenne/programme';

/** Où poser le clip quand il fait partie de l'image composée ; null sinon. */
export function placeClip(montage, options) {
  const { cases, haut } = geometrie(montage, options);
  const k = cases.find((x) => x.quoi === 'clip');
  return k && { style: { ...placer(k, haut), overflow: 'hidden' }, petit: !!k.petit, cadre: k.petit ? montage.cadre : 'Aucun' };
}

// Image composée de l'émission : caméras, texte et clip. Le même composant sert dans la régie et chez le public.
// Le clip est dessiné à côté, à la place que donne `placeClip`, pour ne pas être rechargé quand l'image change.
export default function Plateau({ montage, camera, invites = [], clip = false, vertical, defile, bande }) {
  const { cases, haut } = geometrie(montage, { ids: invites.map((x) => x.id), clip, vertical, defile: !!defile, bande: !!bande });
  const taille = (montage?.texte?.length || 0) > 220 ? 'petit' : (montage?.texte?.length || 0) > 90 ? 'moyen' : 'grand';
  const seul = !cases.some((k) => invites.some((x) => x.id === k.quoi));
  return (
    <div className="plateau" data-cadre={montage?.cadre || 'Aucun'} data-couleur={montage?.couleur} data-fond={cases[0].cadre ? 'oui' : 'non'} data-clip={cases[0].quoi === 'clip' ? 'oui' : 'non'} data-format={vertical ? 'vertical' : 'tv'}>
      {cases.map((k) => {
        if (k.quoi === 'clip') return null;
        const style = placer(k, haut);
        if (k.quoi === 'texte') return (
          <div key="texte" className="case case-texte" style={style} data-cadre={k.cadre ? 'oui' : 'non'} data-taille={taille}>
            {montage.titre && <b>{montage.titre}</b>}
            {montage.texte && <p>{montage.texte}</p>}
          </div>
        );
        const invite = invites.find((x) => x.id === k.quoi);
        const nom = invite ? invite.nom : seul && montage?.type !== 'Duo' ? '' : montage?.nom;
        return (
          <figure key={k.quoi} className="case" style={style} data-cadre={k.cadre ? 'oui' : 'non'} data-petit={k.petit ? 'oui' : 'non'}>
            {invite ? invite.image || <span className="case-vide" style={{ fontSize: `${k.nom}cqw` }}>{invite.vide || (invite.audio ? 'En audio' : 'Caméra coupée')}</span> : camera}
            {nom && <figcaption style={{ fontSize: `${k.nom}cqw`, bottom: `${k.nom * 0.63 + (k.bas ? (vertical ? 11 : 6) : 0)}cqw` }}>{nom}</figcaption>}
          </figure>
        );
      })}
    </div>
  );
}
