import { admin, body, handle, json, check } from '@/lib/afoluku-radio/server';
import { ligne, bibliotheque, enregistrer, presence, autreRegie } from '@/lib/antenne/serveur';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  return handle(async () => {
    await admin();
    const r = await ligne();
    const appareil = new URL(req.url).searchParams.get('appareil');
    return json({ maintenant: Date.now(), revision: r.revision, programme: r.programme, reglages: r.reglages, occupee: autreRegie(r, appareil), bibliotheque: await bibliotheque() });
  });
}
export async function POST(req) {
  return handle(async () => {
    await admin(req);
    const data = await body(req);
    check(data && ['enregistrer', 'presence'].includes(data.action), 'Action inconnue.');
    return json(data.action === 'presence' ? await presence(data) : await enregistrer(data));
  });
}
