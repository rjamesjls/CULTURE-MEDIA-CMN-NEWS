// Réserve une page aux administrateurs actifs, comme la régie actuelle.
import { redirect } from 'next/navigation';
import { admin, ApiError } from '@/lib/afoluku-radio/server';

export async function reserver(chemin) {
  try {
    await admin();
    return null;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect(`/admin/login?next=${encodeURIComponent(chemin)}`);
    if (e instanceof ApiError && e.status === 403) return <p role="alert">La régie est réservée aux administrateurs actifs.</p>;
    throw e;
  }
}
