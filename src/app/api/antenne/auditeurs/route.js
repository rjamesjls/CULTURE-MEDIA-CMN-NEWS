import { body, handle, json, ApiError } from '@/lib/afoluku-radio/server';
import { signaler } from '@/lib/antenne/auditeurs';
export const dynamic = 'force-dynamic';
// Public : un auditeur signale qu'il écoute ou qu'il part. Le total n'est donné qu'à la régie.
export async function POST(req) {
  return handle(async () => {
    const origine = req.headers.get('origin');
    if ((origine && origine !== new URL(req.url).origin) || req.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'Origine de la requête refusée.');
    await signaler(await body(req));
    return json({ ok: true });
  });
}
