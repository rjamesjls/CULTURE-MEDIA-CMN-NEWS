import { createClient as createServiceClient } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

export const BUCKET = 'interviews';

let service;
export function serviceClient() {
  if (!service) {
    service = createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return service;
}

// Membre actif de la rédaction (admin ou auteur). Lève une erreur sinon.
export async function requireEditor() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Connectez-vous à votre compte.');
  const { data: profile } = await serviceClient().from('profiles').select('role,status').eq('id', user.id).single();
  if (!profile || profile.status !== 'active' || !['admin', 'author'].includes(profile.role)) {
    throw new Error('Accès réservé à la rédaction.');
  }
  return { user, profile };
}

// Chemins de stockage (bucket privé) → URL de lecture temporaires.
// Les anciennes réponses contiennent des URL publiques complètes : on les garde telles quelles.
export async function signPaths(paths, expiresIn = 60 * 60 * 6) {
  const unique = [...new Set(paths.filter((p) => p && !/^https?:\/\//.test(p)))];
  const map = {};
  if (unique.length) {
    const { data } = await serviceClient().storage.from(BUCKET).createSignedUrls(unique, expiresIn);
    (data || []).forEach((d) => { if (d.signedUrl) map[d.path] = d.signedUrl; });
  }
  return (p) => (/^https?:\/\//.test(p || '') ? p : map[p] || null);
}

export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
}
