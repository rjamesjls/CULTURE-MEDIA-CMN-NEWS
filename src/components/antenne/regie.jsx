'use client';
import RegieLogique from './regie-logique';
import { VoixInvite } from './camera';
import VueRegie from './vue-regie';
import VueRegieTelephone from './vue-regie-telephone';

export default class Regie extends RegieLogique {
  render() {
    const s = this.state;
    if (!s.pret) {
      return (
        <div className="antenne-attente">
          {s.panne ? (
            <div role="alert">
              <p>{s.panne}</p>
              <button onClick={() => { this.setState({ panne: '' }); this.charger(); }} style={{ minHeight: 48, padding: '0 24px', border: 0, borderRadius: 24, background: '#FCC817', color: '#030304', fontWeight: 600 }}>
                Réessayer
              </button>
            </div>
          ) : (
            <p>Ouverture de la régie…</p>
          )}
        </div>
      );
    }
    const v = this.renderVals();
    return (
      <>
        {s.tel ? <VueRegieTelephone v={v} /> : <VueRegie v={v} />}
        {v.invites.map((x) => <VoixInvite key={x.id} piste={x.son} muet={!x.entendu} volume={x.volume} />)}
        {(s.avis || (s.envoi && !s.ajout && !s.trOuv)) && (
          <div className="antenne-avis" role="status">
            <span style={{ flex: 1 }}>{s.avis || s.envoi}</span>
            {s.avis && <button onClick={v.fermerAvis}>Fermer</button>}
          </div>
        )}
        {s.occupee && (
          <div className="antenne-voile" role="alertdialog" aria-modal="true" aria-labelledby="occupee">
            <div>
              <h2 id="occupee">La régie est ouverte sur un autre appareil</h2>
              Un seul appareil peut commander la radio à la fois. La musique continue pour le public.
              <button autoFocus onClick={() => this.signeDeVie(true)}>Reprendre la main ici</button>
            </div>
          </div>
        )}
      </>
    );
  }
}
