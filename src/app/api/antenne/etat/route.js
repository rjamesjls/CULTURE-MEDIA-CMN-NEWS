import { handle } from '@/lib/afoluku-radio/server';
import { ligne } from '@/lib/antenne/serveur';
export const dynamic = 'force-dynamic';
// Public : le programme et l'heure du serveur. Chaque lecteur calcule ensuite sa position.
export async function GET() {
  return handle(async () => {
    const { programme, revision } = await ligne();
    return Response.json({ maintenant: Date.now(), revision, programme }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
