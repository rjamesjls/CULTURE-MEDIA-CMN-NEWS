// Suit le programme publié et l'heure du serveur, pour que tout le monde soit au même endroit.
export class Suivi {
  constructor(surChangement = () => {}, delai = 5000) {
    this.surChangement = surChangement;
    this.delai = delai;
    this.programme = null;
    this.revision = -1;
    this.decalage = 0;
    this.meilleur = Infinity;
    this.erreur = false;
  }

  maintenant = () => Date.now() + this.decalage;

  // La mesure la plus rapide est la plus juste : on garde le plus petit aller-retour.
  caler(serveur, depart, arrivee) {
    const trajet = arrivee - depart;
    if (trajet <= this.meilleur + 20) {
      this.meilleur = Math.min(this.meilleur, trajet);
      this.decalage = serveur - (depart + arrivee) / 2;
    }
  }

  async lire() {
    const depart = Date.now();
    try {
      const r = await fetch('/api/antenne/etat', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error('etat');
      const d = await r.json();
      this.caler(d.maintenant, depart, Date.now());
      const change = d.revision !== this.revision || this.erreur;
      this.erreur = false;
      this.programme = d.programme;
      this.ambiance = d.ambiance || {};
      this.revision = d.revision;
      if (change) this.surChangement(this);
    } catch {
      // La lecture continue avec le dernier programme connu.
      if (!this.erreur) { this.erreur = true; this.surChangement(this); }
    }
  }

  demarrer() {
    if (this.actif) return;
    this.actif = true;
    const tour = async () => {
      await this.lire();
      if (this.actif) this.minuterie = setTimeout(tour, this.delai);
    };
    tour();
  }

  arreter() {
    this.actif = false;
    clearTimeout(this.minuterie);
  }
}
