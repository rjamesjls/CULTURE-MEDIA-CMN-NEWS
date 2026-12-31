/** Pendant le direct : un appui sur une scène et elle est chez le public, sans passer par Preview. */
export default function ScenesDirect({ v }) {
  if (!v.direct) return null;
  return (
    <div className="scenes-direct" role="group" aria-label="Changer de scène directement à l’antenne">
      {v.scenes.map((x) => (
        <button key={x.id} type="button" onClick={x.envoyer} disabled={x.sans} aria-pressed={x.antenne} aria-label={`${x.nom}, ${x.antenne ? 'à l’antenne' : x.sans ? 'aucun invité connecté' : 'passer directement à l’antenne'}`}>
          {x.icone && <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={x.icone} /></svg>}
          {x.nom}
        </button>
      ))}
    </div>
  );
}

/** Toutes les scènes sous les écrans : la carte prépare dans Preview, « Direct » envoie tout de suite au public. */
export function CartesScenes({ v }) {
  return (
    <section className="cartes-scenes" aria-label="Scènes">
      {v.scenes.map((x) => (
        <div key={x.id} style={{ borderColor: x.cadre }}>
          <button type="button" className="carte-preparer" onClick={x.choisir} aria-pressed={x.actif} disabled={x.non} aria-label={x.aide}>
            <span aria-hidden="true" style={{ background: x.fond, color: x.encre }}>
              {x.icone ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={x.icone} /></svg> : 'Aa'}
            </span>
            <b>{x.nom}</b>
          </button>
          <button type="button" className="carte-direct" onClick={x.envoyer} disabled={!v.direct || x.sans} aria-pressed={x.antenne} aria-label={`${x.nom} : ${x.antenne ? 'à l’antenne' : 'passer directement à l’antenne'}`} title={!v.direct ? 'Disponible quand tu es en direct' : x.sans ? 'Aucun invité connecté' : undefined}>
            {x.antenne ? 'À l’antenne' : 'Direct'}
          </button>
        </div>
      ))}
      <button type="button" className="carte-nouvelle" onClick={v.sNouvelle}>+ Nouvelle scène</button>
    </section>
  );
}
