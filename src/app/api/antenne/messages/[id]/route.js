import { admin, handle } from '@/lib/afoluku-radio/server';
import { mediaRedirect } from '@/lib/afoluku-radio/storage';
import { sonDuMessage } from '@/lib/antenne/messages';
export const dynamic = 'force-dynamic';
export async function GET(req, { params }) {
  return handle(async () => mediaRedirect(await sonDuMessage((await params).id, admin)));
}
