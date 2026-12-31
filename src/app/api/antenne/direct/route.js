import { admin, body, handle, json, ApiError, check } from '@/lib/afoluku-radio/server';
import { cameraToken, etatRelais, jetonInvite, sortirInvite } from '@/lib/afoluku-radio/camera-server';
import { monter, terminer } from '@/lib/antenne/demandes';
import { autreRegie, ligne, pourLePublic, regiePresente } from '@/lib/antenne/serveur';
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
    if (data.action === 'sortir') {
      await admin();
      check(typeof data.identite === 'string' && /^invite-[\w-]{36}$/.test(data.identite), 'Invité inconnu.');
      // D'abord fermer la demande, sinon l'appel pourrait revenir.
      await terminer(data.identite);
      await sortirInvite(SALLE, data.identite);
      return json({ ok: true });
    }
    if (data.action === 'inviter') {
      const r = await ligne();
      const nom = typeof data.nom === 'string' ? data.nom.trim() : '';
      if (!r.reglages.invitation || data.code !== r.reglages.invitation) throw new ApiError(404, 'Ce lien d’invitation n’est plus valable. Demande un nouveau lien à l’animateur.');
      check(nom && nom.length <= 40, 'Écris ton nom ou ton pseudo.');
      if (!regiePresente(r) || !r.reglages.coulisses) throw new ApiError(425, 'L’animateur n’est pas encore là.');
      return json(await jetonInvite(SALLE, nom));
    }
    check(['ecouter', 'monter'].includes(data.action), 'Action inconnue.');
    if (req.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'Origine de la requête refusée.');
    // Auditeur accepté par la régie.
    if (data.action === 'monter') return json(await monter(data.demande, SALLE));
    if (!pourLePublic(await ligne()).direct) throw new ApiError(409, 'Pas de direct en ce moment.');
    return json(await cameraToken(SALLE, false));
  });
}
