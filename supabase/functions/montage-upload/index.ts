// Dépôt des montages AFOLUKU TV depuis le pipeline de montage (déployée le 6 déc. 2026, verify_jwt = false).
// Authentification : jeton temporaire dont l'empreinte SHA-256 est dans public.montage_upload_tokens.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'montages';
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });

async function sha256(txt: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join('');
}
const safe = (s: string) => /^[a-z0-9][a-z0-9._-]{0,150}$/i.test(s);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST uniquement' }, 405);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
  const token = String(body.token || '');
  if (token.length < 32) return json({ error: 'jeton manquant' }, 401);
  const { data: tok } = await sb.from('montage_upload_tokens').select('expires_at').eq('token_hash', await sha256(token)).maybeSingle();
  if (!tok || new Date(tok.expires_at) < new Date()) return json({ error: 'jeton invalide ou expiré' }, 401);

  const nom = String(body.nom || '');
  if (!safe(nom)) return json({ error: 'nom de montage invalide' }, 400);

  if (body.action === 'sign') {
    const files: string[] = Array.isArray(body.files) ? body.files : [];
    const out: Record<string, string> = {};
    for (const f of files) {
      if (!safe(f)) return json({ error: `fichier invalide : ${f}` }, 400);
      const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(`${nom}/${f}`, { upsert: true });
      if (error) return json({ error: `${f} : ${error.message}` }, 500);
      out[f] = data.signedUrl;
    }
    return json({ urls: out });
  }

  if (body.action === 'register') {
    const m = body.manifest || {};
    const base = sb.storage.from(BUCKET).getPublicUrl(`${nom}/`).data.publicUrl;
    const poster = Array.isArray(m.carrousel) && m.carrousel.length ? base + m.carrousel[0] : null;
    const row = { nom, titre: m.titre || nom, date_actu: m.date || null, duree: m.duree || null, legende: m.legende || null,
      manifest: m, base_url: base, poster_url: poster, updated_at: new Date().toISOString() };
    const { data, error } = await sb.from('montages').upsert(row, { onConflict: 'nom' }).select('id').single();
    if (error) return json({ error: error.message }, 500);
    return json({ id: data.id, base_url: base });
  }
  return json({ error: 'action inconnue' }, 400);
});
