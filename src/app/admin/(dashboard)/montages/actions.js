'use server';

// Publication des montages « News du jour » (vidéo complète, segment ou carrousel)
// vers le site, Facebook, Instagram et TikTok.
import { createClient } from '@/utils/supabase/server';
import { getUserProfile } from '@/utils/supabase/auth';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';

const GRAPH = 'https://graph.facebook.com/v19.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function requireActive() {
  const profile = await getUserProfile();
  if (!profile || profile.status !== 'active') throw new Error('Accès réservé aux comptes actifs du tableau de bord.');
  return profile;
}

function pickMedia(montage, { kind, format, segmentIndex }) {
  const m = montage.manifest; const base = montage.base_url;
  if (kind === 'carrousel') return { images: m.carrousel.map((f) => base + f) };
  if (kind === 'stories') return { stories: (m.stories || []).map((f) => base + f) };
  if (kind === 'segment') {
    const seg = m.segments.find((s) => s.index === Number(segmentIndex));
    if (!seg) throw new Error('Segment introuvable.');
    return { video: base + seg.fichiers[format], title: `${seg.rubrique} — ${seg.titre_phrase || seg.titre}` };
  }
  return { video: base + m.videos[format].fichier, title: montage.titre };
}

async function graph(path, body) {
  const res = await fetch(`${GRAPH}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data;
}

async function waitIgContainer(id, token) {
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`${GRAPH}/${id}?fields=status_code,status&access_token=${token}`).then((x) => x.json());
    if (r.status_code === 'FINISHED') return;
    if (r.status_code === 'ERROR') throw new Error(`Instagram n'a pas pu traiter le média (${r.status || 'erreur'}).`);
    await sleep(4000);
  }
  throw new Error("Instagram met trop de temps à traiter la vidéo, réessaie dans quelques minutes.");
}

async function toInstagram(media, caption) {
  const token = process.env.META_ACCESS_TOKEN;
  const ig = process.env.INSTAGRAM_ACCOUNT_ID || process.env.META_IG_USER_ID;
  if (!token || !ig) throw new Error('META_ACCESS_TOKEN et INSTAGRAM_ACCOUNT_ID doivent être définis dans Vercel.');
  let creation;
  if (media.stories) {
    const ids = [];
    for (const url of media.stories) {
      const c = (await graph(`${ig}/media`, { media_type: 'STORIES', image_url: url, access_token: token })).id;
      await waitIgContainer(c, token);
      ids.push((await graph(`${ig}/media_publish`, { creation_id: c, access_token: token })).id);
    }
    return { id: ids.join(','), note: 'Stories publiées. Ajoute le sticker sondage / question depuis l\'appli si besoin.' };
  }
  if (media.images && media.images.length === 1) {
    creation = (await graph(`${ig}/media`, { image_url: media.images[0], caption, access_token: token })).id;
  } else if (media.images) {
    const children = [];
    for (const url of media.images.slice(0, 10)) {
      const c = await graph(`${ig}/media`, { image_url: url, is_carousel_item: true, access_token: token });
      children.push(c.id);
    }
    creation = (await graph(`${ig}/media`, { media_type: 'CAROUSEL', children, caption, access_token: token })).id;
  } else {
    creation = (await graph(`${ig}/media`, { media_type: 'REELS', video_url: media.video, caption, share_to_feed: true, access_token: token })).id;
  }
  await waitIgContainer(creation, token);
  const pub = await graph(`${ig}/media_publish`, { creation_id: creation, access_token: token });
  return { id: pub.id };
}

async function toFacebook(media, caption) {
  if (media.stories) throw new Error('Les stories Facebook se publient depuis l\'appli Meta Business Suite : télécharge-les puis publie-les.');
  const token = process.env.META_ACCESS_TOKEN; const page = process.env.FACEBOOK_PAGE_ID;
  if (!token || !page) throw new Error('META_ACCESS_TOKEN et FACEBOOK_PAGE_ID doivent être définis dans Vercel.');
  if (media.images) {
    const ids = [];
    for (const url of media.images.slice(0, 10)) ids.push((await graph(`${page}/photos`, { url, published: false, access_token: token })).id);
    const post = await graph(`${page}/feed`, { message: caption, attached_media: ids.map((id) => ({ media_fbid: id })), access_token: token });
    return { id: post.id };
  }
  const v = await graph(`${page}/videos`, { file_url: media.video, description: caption, title: media.title, access_token: token });
  return { id: v.id };
}

async function toTikTok(media, caption) {
  if (media.images || media.stories) throw new Error('Les images ne se publient pas sur TikTok depuis ici : choisis une vidéo ou un segment.');
  const cookieStore = await cookies();
  const token = process.env.TIKTOK_ACCESS_TOKEN || cookieStore.get('tiktok_access_token')?.value;
  if (!token) throw new Error("TikTok n'est pas connecté : ouvre /api/auth/tiktok pour autoriser le compte.");
  const file = await fetch(media.video);
  if (!file.ok) throw new Error('Vidéo introuvable dans le stockage.');
  const buf = Buffer.from(await file.arrayBuffer());
  const init = await fetch('https://open.tiktokapis.com/v2/post/publish/inbox/video/init/', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ source_info: { source: 'FILE_UPLOAD', video_size: buf.length, chunk_size: buf.length, total_chunk_count: 1 } }),
  }).then((r) => r.json());
  if (init.error && init.error.code !== 'ok') throw new Error(`TikTok : ${init.error.message || init.error.code}`);
  const up = await fetch(init.data.upload_url, {
    method: 'PUT', body: buf,
    headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(buf.length), 'Content-Range': `bytes 0-${buf.length - 1}/${buf.length}` },
  });
  if (!up.ok) throw new Error(`TikTok : envoi refusé (${up.status}).`);
  return { id: init.data.publish_id, note: 'Vidéo envoyée dans la boîte de réception TikTok : termine la publication (légende comprise) depuis l\'application.', caption };
}

function articleHtml(montage, media, caption) {
  const m = montage.manifest; const base = montage.base_url;
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const vf = m.videos?.['16x9']?.fichier || m.videos?.['4x5']?.fichier;
  const video = media.video || (vf ? base + vf : null);
  const imgs = (media.images || m.carrousel.map((f) => base + f));
  const head = video
    ? `<figure class="afoluku-montage"><video controls playsinline preload="metadata" poster="${montage.poster_url || ''}" src="${video}" style="width:100%;border-radius:12px;background:#000"></video></figure>`
    : imgs.map((u) => `<figure><img src="${u}" alt="" style="width:100%;border-radius:12px" /></figure>`).join('');
  const items = (m.segments || []).map((s) => `<li><strong>${esc(s.rubrique)}</strong> — ${esc(s.titre_phrase || s.titre)}</li>`).join('');
  const src = (m.sources || []).map((s) => `<li>${esc(s.nom)}${s.site ? ` (${esc(s.site)})` : ''}</li>`).join('');
  return head
    + `<p>${esc(caption.split('\n')[0].replace(/^📰\s*/, ''))}</p>` + (items ? `<h2>Au sommaire</h2><ol>${items}</ol>` : '')
    + (src ? `<h3>Sources</h3><ul>${src}</ul>` : '');
}

async function toSite(supabase, montage, media, caption, profile) {
  if (media.stories) throw new Error('Les stories ne se publient pas sur le site : choisis la vidéo, un segment ou le carrousel.');
  const slug = `${montage.nom}`.slice(0, 180);
  const row = {
    slug, title: montage.titre, description: caption.split('\n').filter(Boolean).slice(0, 2).join(' — ').replace(/^📰\s*/, '').slice(0, 300),
    content: articleHtml(montage, media, caption), image_url: montage.poster_url, category: 'Société',
    status: 'published', pub_date: new Date().toISOString(), author: 'AFOLUKU TV', user_id: profile.id,
  };
  if (montage.article_id) {
    const { error } = await supabase.from('articles').update(row).eq('id', montage.article_id);
    if (error) throw new Error(error.message);
    return { id: montage.article_id, url: `/fr/article/${slug}` };
  }
  const { data, error } = await supabase.from('articles').insert(row).select('id').single();
  if (error) throw new Error(error.message);
  await supabase.from('montages').update({ article_id: data.id }).eq('id', montage.id);
  return { id: data.id, url: `/fr/article/${slug}` };
}

export async function publishMontage({ id, target, kind = 'video', format = '4x5', segmentIndex = null, caption = '' }) {
  try {
    const profile = await requireActive();
    const supabase = await createClient();
    const { data: montage, error } = await supabase.from('montages').select('*').eq('id', id).single();
    if (error || !montage) throw new Error('Montage introuvable.');
    const media = pickMedia(montage, { kind, format, segmentIndex });
    const text = caption || montage.legende || montage.titre;
    let result;
    if (target === 'instagram') result = await toInstagram(media, text);
    else if (target === 'facebook') result = await toFacebook(media, text);
    else if (target === 'tiktok') result = await toTikTok(media, text);
    else if (target === 'site') result = await toSite(supabase, montage, media, text, profile);
    else throw new Error('Plateforme inconnue.');
    const entry = { ...result, kind, format, segmentIndex, at: new Date().toISOString(), by: profile.email };
    const pubs = { ...(montage.publications || {}) };
    pubs[target] = [...(Array.isArray(pubs[target]) ? pubs[target] : []), entry];
    await supabase.from('montages').update({ publications: pubs, updated_at: new Date().toISOString() }).eq('id', id);
    revalidatePath('/admin/montages');
    return { success: true, result: entry };
  } catch (e) {
    return { success: false, error: e.message || String(e) };
  }
}

export async function deleteMontage(id) {
  try {
    await requireActive();
    const supabase = await createClient();
    const { data: montage } = await supabase.from('montages').select('nom').eq('id', id).single();
    if (montage) {
      const { data: files } = await supabase.storage.from('montages').list(montage.nom, { limit: 200 });
      if (files?.length) await supabase.storage.from('montages').remove(files.map((f) => `${montage.nom}/${f.name}`));
    }
    const { error } = await supabase.from('montages').delete().eq('id', id);
    if (error) throw new Error(error.message);
    revalidatePath('/admin/montages');
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message || String(e) };
  }
}
