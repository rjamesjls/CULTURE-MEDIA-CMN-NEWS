import { admin, body, check, handle, json } from '@/lib/afoluku-radio/server';
import { effacer, envoi, garder, lister, ouvrir } from '@/lib/antenne/voix/serveur';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  return handle(async () => {
    const user = await admin(), voix = new URL(req.url).searchParams.get('id');
    return json(voix ? await ouvrir(user, voix) : { projets: await lister(user) });
  });
}
export async function POST(req) {
  return handle(async () => {
    const user = await admin(req), d = await body(req);
    check(d && ['envoi', 'garder', 'effacer'].includes(d.action), 'Action inconnue.');
    if (d.action === 'envoi') return json(await envoi(user, d));
    if (d.action === 'garder') return json(await garder(user, d));
    await effacer(user, d.id);
    return json({ ok: true });
  });
}
