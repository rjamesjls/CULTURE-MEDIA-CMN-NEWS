// Vingt préréglages par effet : [nom, valeurs dans l'ordre des clés].
export const PREREGLAGES = {
  bruit: { cles: ['bruit', 'grondement', 'grondementHz', 'ronflement'], liste: [
    ['Sans nettoyage', 0, false, 75, false], ['Studio traité', 25, true, 60, false], ['Nettoyage léger', 40, true, 75, false], ['Pièce calme', 55, true, 75, false], ['Standard', 70, true, 75, false],
    ['Chambre avec ordinateur', 78, true, 80, false], ['Ventilateur', 85, true, 90, false], ['Climatisation', 88, true, 110, false], ['Bureau ouvert', 82, true, 95, false], ['Rue au loin', 90, true, 120, false],
    ['Route passante', 96, true, 140, false], ['En voiture', 94, true, 160, false], ['Vent dehors', 92, true, 180, false], ['Pluie sur le toit', 95, true, 100, false], ['Groupe électrogène', 97, true, 150, true],
    ['Câble qui ronfle', 60, true, 75, true], ['Table qui vibre', 50, true, 130, false], ['Téléphone portable', 80, true, 125, false], ['Voix très grave', 65, true, 45, false], ['Nettoyage maximum', 100, true, 120, true]] },
  souffles: { cles: ['souffles', 'porteTenue', 'porteFerme'], liste: [
    ['À peine', 8, 200, 150], ['Très naturel', 15, 180, 120], ['Standard', 25, 120, 60], ['Conversation', 30, 220, 160], ['Interview', 35, 250, 140],
    ['Podcast', 40, 180, 90], ['Journal parlé', 45, 130, 60], ['Lecture lente', 32, 350, 220], ['Livre audio', 38, 300, 180], ['Documentaire', 28, 280, 200],
    ['Radio', 50, 140, 50], ['Publicité', 60, 90, 35], ['Bande-annonce', 55, 160, 80], ['Voix chuchotée', 12, 400, 300], ['Voix douce', 18, 320, 250],
    ['Débit rapide', 48, 60, 30], ['Respirations fortes', 70, 100, 50], ['Pièce qui résonne', 75, 60, 25], ['Coupe nette', 85, 40, 12], ['Silence total', 100, 50, 15]] },
  eq: { cles: ['graves', 'gravesHz', 'mediums', 'mediumsHz', 'presence', 'presenceHz', 'brillance', 'brillanceHz'], liste: [
    ['Plat', 0, 170, 0, 450, 0, 3300, 0, 9000], ['Naturelle', 0, 170, 0, 450, 2, 3300, 1, 9000], ['Voix de radio', 4, 140, -2, 400, 4, 3300, 3, 9500], ['Voix de nuit', 6, 120, -1.5, 380, 1, 3000, -1, 9000], ['Voix grave et ronde', 5, 160, 0, 500, 0, 3000, -2, 8000],
    ['Voix claire', -2, 170, -1, 450, 3.5, 3600, 3, 10000], ['Voix de femme', 2, 220, -2, 550, 3, 4000, 2, 11000], ['Voix d’homme', 3, 130, -2.5, 350, 3, 3000, 2, 9000], ['Voix d’enfant', 2.5, 260, 0, 700, 1, 4200, -2, 9500], ['Moins nasale', 0, 170, -5, 950, 1, 3800, 1, 9000],
    ['Moins « boîte en carton »', 0, 150, -6, 420, 2, 3300, 1, 9000], ['Moins étouffée', -3, 200, -3, 350, 5, 3800, 5, 9000], ['Moins agressive', 1, 170, 0, 450, -4, 3400, -2, 8000], ['Micro trop près', -5, 180, -2, 300, 2, 3500, 2, 10000], ['Micro trop loin', 4, 200, -3, 500, 3, 2800, 1, 8000],
    ['Micro de téléphone', 5, 180, -2, 800, -1, 3000, 4, 7500], ['Au-dessus d’une musique', -3, 150, -1, 400, 6, 3200, 3, 9000], ['Publicité percutante', 5, 110, -4, 420, 6, 4000, 5, 11000], ['Documentaire', 2, 140, -1, 420, 1.5, 3000, 2, 11500], ['Air de studio', 0, 170, -1, 420, 1, 3500, 6, 13000]] },
  deesseur: { cles: ['deesseur', 'deesseurHz'], liste: [
    ['À peine', 12, 5200], ['Léger', 22, 5000], ['Standard', 35, 4800], ['Voix d’homme', 40, 4300], ['Voix de femme', 42, 5600],
    ['Voix d’enfant', 45, 6400], ['Voix douce', 28, 5800], ['Podcast', 48, 4800], ['Radio', 55, 4600], ['Publicité', 65, 4500],
    ['Micro brillant', 58, 6000], ['Micro très près', 62, 5200], ['Seulement les « s » fins', 50, 7200], ['Les « ch » aussi', 55, 3600], ['Voix chuchotée', 60, 4000],
    ['Sifflement aigu', 72, 6800], ['« s » très durs', 78, 5000], ['Dents qui sifflent', 85, 5800], ['Fort et large', 90, 3800], ['Maximum', 100, 4400]] },
  compression: { cles: ['compression', 'attaque', 'relache'], liste: [
    ['À peine', 10, 20, 250], ['Transparent', 20, 15, 200], ['Standard', 35, 6, 140], ['Conversation', 30, 12, 180], ['Interview', 45, 8, 160],
    ['Podcast', 55, 6, 130], ['Livre audio', 40, 18, 300], ['Documentaire', 45, 14, 260], ['Journal parlé', 60, 5, 120], ['Radio', 75, 5, 110],
    ['Radio de nuit', 65, 10, 320], ['Publicité', 85, 3, 80], ['Promo très dense', 95, 2, 60], ['Bande-annonce', 80, 25, 180], ['Garde l’attaque des mots', 60, 45, 150],
    ['Voix chuchotée', 90, 4, 350], ['Voix qui varie beaucoup', 80, 8, 240], ['Slam et rap', 70, 3, 70], ['Commentaire de match', 88, 2, 100], ['Écrasé', 100, 1, 40]] },
  chaleur: { cles: ['chaleur', 'douceur', 'telephone'], liste: [
    ['Sans grain', 0, 0, false], ['Un souffle de lampe', 8, 0, false], ['Lampe douce', 15, 10, false], ['Préampli de studio', 22, 0, false], ['Console ancienne', 28, 15, false],
    ['Bande magnétique', 25, 35, false], ['Vieille cassette', 45, 60, false], ['Disque vinyle', 30, 50, false], ['Radio chaude', 35, 8, false], ['Voix de velours', 18, 45, false],
    ['Lampe poussée', 50, 10, false], ['Promo mordante', 60, 0, false], ['Ampli de guitare', 75, 40, false], ['Saturation franche', 85, 20, false], ['Très abîmé', 100, 30, false],
    ['Téléphone propre', 10, 0, true], ['Vieux combiné', 50, 25, true], ['Talkie-walkie', 85, 10, true], ['Mégaphone', 70, 0, true], ['Poste des années 40', 40, 55, true]] },
  echo: { cles: ['echo', 'echoTemps', 'echoRetour'], liste: [
    ['Sans écho', 0, 300, 30], ['Voix doublée', 18, 60, 0], ['Voix épaissie', 25, 80, 10], ['Rebond court', 22, 110, 12], ['Rockabilly', 30, 130, 5],
    ['Petite cour', 15, 180, 20], ['Radio promo', 12, 220, 25], ['Écho discret', 10, 300, 20], ['Écho classique', 25, 300, 35], ['Croche à 120', 25, 250, 40],
    ['Noire à 120', 28, 500, 35], ['Noire à 100', 28, 600, 35], ['Reggae', 40, 450, 60], ['Dub', 50, 560, 75], ['Stade', 32, 700, 30],
    ['Montagne', 38, 900, 40], ['Vallée lointaine', 25, 1000, 55], ['Rêve', 30, 480, 65], ['Mots qui s’éloignent', 45, 400, 70], ['Sans fin', 45, 650, 85]] },
  reverb: { cles: ['reverb', 'reverbTaille', 'reverbPre', 'reverbTon'], liste: [
    ['Sans réverb', 0, 30, 17, 50], ['Cabine', 8, 5, 2, 45], ['Petite pièce', 12, 12, 4, 55], ['Salon', 15, 25, 8, 45], ['Pièce carrelée', 22, 18, 5, 90],
    ['Studio', 7, 20, 12, 55], ['Documentaire', 6, 35, 20, 50], ['Voix en avant', 14, 45, 60, 60], ['Plaque brillante', 20, 42, 15, 85], ['Plaque douce', 18, 48, 18, 30],
    ['Salle de réunion', 18, 38, 12, 40], ['Théâtre', 22, 55, 22, 40], ['Salle de concert', 28, 70, 28, 55], ['Couloir', 30, 40, 10, 75], ['Parking souterrain', 38, 78, 25, 65],
    ['Église', 40, 90, 35, 45], ['Cathédrale', 50, 100, 55, 40], ['Grotte', 45, 82, 40, 15], ['Souvenir', 55, 65, 0, 25], ['Voix du ciel', 65, 96, 90, 80]] },
  limiteur: { cles: ['gain', 'plafond', 'relache'], liste: [
    ['Sécurité seule', 0, -1, 80], ['Standard', 0, -1.5, 80], ['Transparent', 1, -1, 200], ['Un peu plus fort', 2, -1.5, 100], ['Podcast', 2, -1, 120],
    ['Radio en ligne', 3, -1.5, 90], ['Radio FM', 6, -1, 60], ['Réseaux sociaux', 4, -1, 80], ['Vidéo courte', 5, -1, 70], ['Publicité', 7, -1, 50],
    ['Promo très forte', 9, -0.5, 40], ['Bande-annonce', 5, -0.5, 180], ['Livre audio', 1, -3, 220], ['Voix calme', 1.5, -2, 300], ['Avant un autre montage', 0, -6, 120],
    ['Grande marge', 0, -9, 150], ['Son dense', 8, -1.5, 120], ['Mur de son', 12, -1, 60], ['Ça pompe', 14, -3, 300], ['Maximum', 18, -0.5, 30]] },
  fond: { cles: ['volume', 'creux', 'intro', 'fin'], liste: [
    ['À peine audible', 8, 50, 1, 2], ['Tapis discret', 15, 60, 2, 3], ['Standard', 25, 60, 2, 3], ['Toujours présent', 30, 20, 2, 3], ['Musique constante', 20, 0, 1, 2],
    ['Journal', 18, 75, 1.5, 1], ['Flash info', 22, 80, 1, 0.5], ['Météo', 25, 55, 1, 2], ['Podcast, ouverture', 45, 85, 6, 2], ['Podcast, fin', 35, 80, 0.5, 8],
    ['Publicité', 35, 70, 0.5, 1], ['Promo énergique', 50, 80, 1.5, 2.5], ['Bande-annonce', 55, 85, 3, 4], ['Documentaire', 22, 65, 4, 5], ['Conte', 18, 45, 5, 6],
    ['Émotion', 28, 50, 5, 8], ['Longue entrée', 40, 80, 10, 4], ['Longue sortie', 30, 70, 2, 12], ['La voix d’abord', 25, 65, 0, 4], ['La musique d’abord', 60, 90, 8, 6]] },
};
export const valeurs = (m, k) => Object.fromEntries(PREREGLAGES[m].cles.map((c, i) => [c, PREREGLAGES[m].liste[k][i + 1]]));
/** Rang du préréglage qui correspond aux valeurs actuelles, ou -1. */
export const reconnaitre = (m, v) => PREREGLAGES[m].liste.findIndex((l) => PREREGLAGES[m].cles.every((c, i) => v[c] === l[i + 1]));
