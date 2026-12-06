'use server';

import { serviceClient, BUCKET } from '@/lib/interviews/admin';
import { normalizeSections, MAX_FILE_BYTES } from '@/lib/interviews/structure';

const SESSION_RE = /^[a-f0-9-]{36}$/;
const KEY_RE = /^(?:\d{1,3}|s\d{1,2}|d\d{1,2}_\d{1,3}|general|photo)$/;
const ALLOWED = /^(audio\/|image\/|video\/(mp4|quicktime|webm)$|application\/(pdf|rtf|zip|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|presentationml\.presentation)|vnd\.oasis\.opendocument\.text|vnd\.ms-powerpoint)$|text\/plain$)/;
const MAX_FILES_PER_RESPONSE = 120;

async function activeCampaign(token) {
  if (typeof token !== 'string' || token.length > 64) throw new Error('Lien invalide.');
  const { data } = await serviceClient().from('interview_campaigns').select('id, questions, is_active').eq('token', token).single();
  if (!data) throw new Error('Cette interview est introuvable.');
  if (!data.is_active) throw new Error('Cette interview est fermée. Contactez la rédaction AFOLUKU TV.');
  return data;
}

function safeName(name) {
  const base = String(name || 'fichier').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ext = (base.match(/\.([a-z0-9]{1,5})$/i)?.[1] || 'bin').toLowerCase();
  const stem = base.replace(/\.[^.]*$/, '').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'fichier';
  return `${stem}.${ext}`;
}

// Le navigateur de l'invité envoie ensuite le fichier directement au stockage
// (pas de passage par le serveur du site, donc pas de limite de 4,5 Mo de Vercel).
export async function createInterviewUpload({ token, session, key, name, type, size }) {
  try {
    const campaign = await activeCampaign(token);
    if (!SESSION_RE.test(String(session))) throw new Error('Session invalide. Rechargez la page.');
    if (!KEY_RE.test(String(key))) throw new Error('Emplacement invalide.');
    const mime = String(type || '').split(';')[0].toLowerCase();
    if (!ALLOWED.test(mime)) throw new Error('Format non accepté. Envoyez un audio, une image, une vidéo courte, un PDF ou un document texte.');
    if (!(size > 0) || size > MAX_FILE_BYTES) throw new Error('Fichier trop lourd (50 Mo maximum). Pour une vidéo plus longue, envoyez un lien WeTransfer ou Google Drive dans votre réponse écrite.');

    const path = `${campaign.id}/${session}/${key}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName(name)}`;
    const { data, error } = await serviceClient().storage.from(BUCKET).createSignedUploadUrl(path);
    if (error) throw error;
    return { success: true, path, signedUrl: data.signedUrl };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

function cleanFiles(list, prefix) {
  return (Array.isArray(list) ? list : [])
    .filter((f) => f && typeof f.path === 'string' && f.path.startsWith(prefix) && !f.path.includes('..'))
    .map((f) => ({
      path: f.path,
      name: String(f.name || '').slice(0, 200),
      type: String(f.type || '').slice(0, 100),
      size: Number(f.size) || 0,
      ...(f.duration ? { duration: Math.round(Number(f.duration)) } : {}),
    }));
}

export async function submitInterviewResponse(payload) {
  try {
    const campaign = await activeCampaign(payload?.token);
    const session = String(payload?.session || '');
    if (!SESSION_RE.test(session)) throw new Error('Session invalide. Rechargez la page.');

    const name = String(payload.name || '').trim();
    if (!name) throw new Error('Indiquez votre nom (ou celui de votre groupe).');
    if (!payload.consent) throw new Error('Merci de cocher l’autorisation d’utilisation avant d’envoyer.');

    const prefix = `${campaign.id}/${session}/`;
    const answers = {};
    for (const [key, value] of Object.entries(payload.answers || {})) {
      const text = String(value || '').trim();
      if (KEY_RE.test(key) && text) answers[key] = text.slice(0, 50000);
    }
    const voices = {};
    const files = {};
    let count = 0;
    for (const [key, list] of Object.entries(payload.voices || {})) {
      if (!KEY_RE.test(key)) continue;
      const clean = cleanFiles(list, `${prefix}${key}/`);
      if (clean.length) { voices[key] = clean; count += clean.length; }
    }
    for (const [key, list] of Object.entries(payload.files || {})) {
      if (!KEY_RE.test(key)) continue;
      const clean = cleanFiles(list, `${prefix}${key}/`);
      if (clean.length) { files[key] = clean; count += clean.length; }
    }
    if (count > MAX_FILES_PER_RESPONSE) throw new Error('Trop de fichiers dans un seul envoi.');
    const photo = cleanFiles(payload.photo ? [payload.photo] : [], `${prefix}photo/`)[0];

    if (!Object.keys(answers).length && !count && !photo) {
      throw new Error('Votre envoi est vide : répondez au moins à une question (texte, vocal ou fichier).');
    }

    const sections = normalizeSections(campaign.questions);
    const email = String(payload.email || '').trim().slice(0, 200);
    const { error } = await serviceClient().from('interview_responses').insert({
      campaign_id: campaign.id,
      interviewee_name: name.slice(0, 200),
      interviewee_email: email || null,
      interviewee_phone: String(payload.phone || '').trim().slice(0, 40) || null,
      photo_url: photo?.path || null,
      answers,
      voice_urls: voices,
      file_urls: files,
      questions_snapshot: sections,
    });
    if (error) throw error;

    return { success: true };
  } catch (err) {
    console.error('Interview: envoi des réponses', err);
    return { success: false, error: err.message || "Une erreur est survenue lors de l'envoi." };
  }
}
