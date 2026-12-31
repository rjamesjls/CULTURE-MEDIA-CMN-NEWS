function Carte({ x, v }) {
  return (
    <div className="carte-scene" style={{ borderColor: x.cadre }}>
      <div className="carte-nom">
        <span aria-hidden="true" style={{ background: x.fond, color: x.encre }}>
          {x.icone ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={x.icone} /></svg> : 'Aa'}
        </span>
        <b>{x.nom}</b>
      </div>
      <div className="carte-choix">
        <button type="button" className="carte-preparer" onClick={x.choisir} aria-pressed={x.actif} disabled={x.non} aria-label={x.aide}>Preview</button>
        <button type="button" className="carte-direct" onClick={x.envoyer} disabled={!v.direct || x.sans} aria-pressed={x.antenne} aria-label={`${x.nom} : ${x.antenne ? 'à l’antenne' : 'passer directement à l’antenne'}`} title={!v.direct ? 'Disponible quand tu es en direct' : x.sans ? 'Aucun invité connecté' : undefined}>
          Direct
        </button>
      </div>
    </div>
  );
}

/** Chaque scène a deux boutons : « Preview » la prépare, « Direct » l'envoie tout de suite au public. */
export function CartesScenes({ v }) {
  return (
    <section className="cartes-scenes" aria-label="Scènes">
      {v.scenes.map((x) => <Carte key={x.id} x={x} v={v} />)}
      <button type="button" className="carte-nouvelle" onClick={v.sNouvelle}>+ Nouvelle scène</button>
    </section>
  );
}

/** Téléphone : les mêmes cartes, sur une rangée à faire glisser, au-dessus du micro. */
export default function ScenesDirect({ v }) {
  if (v.vS || (!v.direct && !v.vA)) return null;
  return <div className="scenes-direct" role="group" aria-label="Scènes">{v.scenes.map((x) => <Carte key={x.id} x={x} v={v} />)}</div>;
}
