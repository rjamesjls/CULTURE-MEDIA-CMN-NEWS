import { admin, body, handle, json, ApiError, check } from '@/lib/afoluku-radio/server';
import { cameraToken, etatRelais } from '@/lib/afoluku-radio/camera-server';
import { autreRegie, ligne, pourLePublic } from '@/lib/antenne/serveur';
export const dynamic = 'force-dynamic';

// Une seule salle : si une autre régie s'y connecte, LiveKit fait sortir la première.
const SALLE = 'antenne';

// Dit si le relais répond. Aucun secret : seulement un mot, gardé trente secondes.
let vu = { a: 0 };
export async function GET() {
  return handle(async () => {
    if (Date.now() - vu.a > 30000) vu = { a: Date.now(), relais: await etatRelais() };
    return json({ relais: vu.relais });
  });
}

// Donne le droit d'entrer dans la salle du direct : la régie parle, le public écoute.
export async function POST(req) {
  return handle(async () => {
    const data = await body(req);
    if (data.action === 'parler') {
      await admin();
      check(typeof data.appareil === 'string', 'Appareil inconnu.');
      if (autreRegie(await ligne(), data.appareil)) throw new ApiError(423, 'La régie est ouverte sur un autre appareil.');
      return json(await cameraToken(SALLE, true, true));
    }
    check(data.action === 'ecouter', 'Action inconnue.');
    if (req.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'Origine de la requête refusée.');
    if (!pourLePublic(await ligne()).direct) throw new ApiError(409, 'Pas de direct en ce moment.');
    return json(await cameraToken(SALLE, false));
  });
}
