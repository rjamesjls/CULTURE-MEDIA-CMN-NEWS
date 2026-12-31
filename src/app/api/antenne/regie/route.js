import { admin, body, handle, json, check } from '@/lib/afoluku-radio/server';
import { ligne, bibliotheque, enregistrer, presence, autreRegie } from '@/lib/antenne/serveur';
import { compter } from '@/lib/antenne/auditeurs';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  return handle(async () => {
    await admin();
    const r = await ligne();
    const appareil = new URL(req.url).searchParams.get('appareil');
    return json({ maintenant: Date.now(), revision: r.revision, programme: r.programme, reglages: r.reglages, occupee: autreRegie(r, appareil), bibliotheque: await bibliotheque(), auditeurs: await compter(r.programme) });
  });
}
export async function POST(req) {
  return handle(async () => {
    await admin(req);
    const data = await body(req);
    check(data && ['enregistrer', 'presence'].includes(data.action), 'Action inconnue.');
    if (data.action === 'enregistrer') return json(await enregistrer(data));
    const vie = await presence(data);
    return json({ ...vie, auditeurs: await compter((await ligne()).programme) });
  });
}
