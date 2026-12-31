import { handle } from '@/lib/afoluku-radio/server';
import { ligne, pourLePublic } from '@/lib/antenne/serveur';
export const dynamic = 'force-dynamic';
// Public : le programme et l'heure du serveur. Chaque lecteur calcule ensuite sa position.
export async function GET() {
  return handle(async () => {
    const r = await ligne();
    return Response.json({ maintenant: Date.now(), revision: r.revision, programme: pourLePublic(r) }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
