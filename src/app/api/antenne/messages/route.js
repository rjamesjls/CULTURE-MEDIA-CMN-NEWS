import { admin, body, check, handle, json, ApiError } from '@/lib/afoluku-radio/server';
import { agir, lister, reagir, recevoir, voter } from '@/lib/antenne/messages';
export const dynamic = 'force-dynamic';
export async function GET() {
  return handle(async () => { await admin(); return json(await lister()); });
}
// Public : envoyer un message, réagir, voter. Le reste est réservé à la régie.
export async function POST(req) {
  return handle(async () => {
    const origine = req.headers.get('origin');
    if ((origine && origine !== new URL(req.url).origin) || req.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'Origine de la requête refusée.');
    if (req.headers.get('content-type')?.startsWith('multipart/form-data')) {
      check(Number(req.headers.get('content-length') || 0) < 700000, 'Ton vocal est trop lourd, une minute maximum.');
      const f = await req.formData(), son = f.get('son');
      check(!son || typeof son === 'string' || son.size < 700000, 'Ton vocal est trop lourd, une minute maximum.');
      return json(await recevoir({
        ...Object.fromEntries(['visiteur', 'sorte', 'nom', 'pour', 'texte'].map((k) => [k, f.get(k)])),
        son: son && typeof son !== 'string' ? new Uint8Array(await son.arrayBuffer()) : null,
        ip: (req.headers.get('x-forwarded-for') || '').split(',')[0].trim(),
      }));
    }
    const d = await body(req);
    if (d?.action === 'reagir') return json(await reagir(d));
    if (d?.action === 'voter') return json(await voter(d));
    await admin(req);
    check(d && Object.hasOwn(agir, d.action), 'Action inconnue.');
    await agir[d.action](d);
    return json({ ok: true });
  });
}
