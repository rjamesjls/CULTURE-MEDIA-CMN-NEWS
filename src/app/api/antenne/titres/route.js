import { admin, body, handle, json, id } from '@/lib/afoluku-radio/server';
import { bibliotheque, renommer } from '@/lib/antenne/serveur';
export const dynamic = 'force-dynamic';
export async function PATCH(req) {
  return handle(async () => {
    await admin(req);
    const data = await body(req);
    id(data.id);
    await renommer(data);
    return json({ bibliotheque: await bibliotheque() });
  });
}
