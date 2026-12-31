import { handle } from '@/lib/afoluku-radio/server';
import { ligne, pourLePublic } from '@/lib/antenne/serveur';
import { ambiance } from '@/lib/antenne/messages';
export const dynamic = 'force-dynamic';
// Public : le programme et l'heure du serveur. Chaque lecteur calcule ensuite sa position.
export async function GET() {
  return handle(async () => {
    const r = await ligne(), programme = pourLePublic(r), plus = await ambiance(programme);
    return Response.json({ maintenant: Date.now(), revision: r.revision, programme, ambiance: plus }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
