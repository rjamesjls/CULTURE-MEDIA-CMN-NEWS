'use server';

import { GoogleGenerativeAI } from '@google/generative-ai';
import { revalidatePath } from 'next/cache';
import { requireEditor, serviceClient, newToken, BUCKET } from '@/lib/interviews/admin';
import { cleanSections, normalizeSections } from '@/lib/interviews/structure';

const MODELS = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash'];

function fail(err) {
  return { success: false, error: err?.message || 'Une erreur est survenue.' };
}

function validCampaign(data) {
  const title = String(data?.title || '').trim();
  if (!title) throw new Error("Le titre de l'interview est requis.");
  if (title.length > 200) throw new Error('Titre trop long (200 caractères maximum).');
  const sections = cleanSections(data.sections);
  if (!sections.some((s) => s.questions.length)) throw new Error('Ajoutez au moins une question ou un élément à transmettre.');
  return {
    title,
    description: String(data.description || '').trim().slice(0, 5000) || null,
    outro: String(data.outro || '').trim().slice(0, 5000) || null,
    questions: sections,
  };
}

export async function createInterviewCampaign(data) {
  try {
    await requireEditor();
    const row = { ...validCampaign(data), token: newToken() };
    const { data: created, error } = await serviceClient().from('interview_campaigns').insert(row).select('id, token').single();
    if (error) throw error;
    revalidatePath('/admin/interviews');
    return { success: true, id: created.id, token: created.token };
  } catch (err) {
    return fail(err);
  }
}

export async function updateInterviewCampaign(id, data) {
  try {
    await requireEditor();
    const row = { ...validCampaign(data), updated_at: new Date().toISOString() };
    const { error } = await serviceClient().from('interview_campaigns').update(row).eq('id', Number(id));
    if (error) throw error;
    revalidatePath('/admin/interviews');
    revalidatePath(`/admin/interviews/${id}`);
    return { success: true, id: Number(id) };
  } catch (err) {
    return fail(err);
  }
}

export async function toggleCampaignStatus(id, currentStatus) {
  try {
    await requireEditor();
    const { error } = await serviceClient().from('interview_campaigns').update({ is_active: !currentStatus }).eq('id', Number(id));
    if (error) throw error;
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

// Nouveau lien : l'ancien ne fonctionne plus (utile si le lien a circulé par erreur).
export async function regenerateCampaignLink(id) {
  try {
    await requireEditor();
    const token = newToken();
    const { error } = await serviceClient().from('interview_campaigns').update({ token }).eq('id', Number(id));
    if (error) throw error;
    return { success: true, token };
  } catch (err) {
    return fail(err);
  }
}

async function removeResponseFiles(responses) {
  const paths = [];
  for (const r of responses) {
    for (const bag of [r.voice_urls, r.file_urls]) {
      Object.values(bag || {}).flat().forEach((v) => {
        const p = typeof v === 'string' ? v : v?.path;
        if (p && !/^https?:\/\//.test(p)) paths.push(p);
      });
    }
    if (r.photo_url && !/^https?:\/\//.test(r.photo_url)) paths.push(r.photo_url);
  }
  for (let i = 0; i < paths.length; i += 100) {
    await serviceClient().storage.from(BUCKET).remove(paths.slice(i, i + 100));
  }
}

export async function deleteCampaign(id) {
  try {
    await requireEditor();
    const db = serviceClient();
    const { data: responses } = await db.from('interview_responses').select('voice_urls,file_urls,photo_url').eq('campaign_id', Number(id));
    await removeResponseFiles(responses || []);
    await db.from('interview_responses').delete().eq('campaign_id', Number(id));
    const { error } = await db.from('interview_campaigns').delete().eq('id', Number(id));
    if (error) throw error;
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteInterviewResponse(responseId) {
  try {
    await requireEditor();
    const db = serviceClient();
    const { data: response } = await db.from('interview_responses').select('voice_urls,file_urls,photo_url').eq('id', Number(responseId)).single();
    if (response) await removeResponseFiles([response]);
    const { error } = await db.from('interview_responses').delete().eq('id', Number(responseId));
    if (error) throw error;
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

async function runGemini(parts) {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  let lastError;
  for (const modelName of MODELS) {
    try {
      const result = await genAI.getGenerativeModel({ model: modelName }).generateContent(parts);
      return result.response.text();
    } catch (err) {
      lastError = err;
      if (!/503|429|404|not found/i.test(err.message)) throw err;
    }
  }
  throw lastError;
}

// Transcrit un vocal reçu (Gemini) et garde le texte dans la réponse.
export async function transcribeVoice(responseId, path) {
  try {
    await requireEditor();
    const db = serviceClient();
    const { data: response, error } = await db.from('interview_responses').select('id, transcripts, voice_urls').eq('id', Number(responseId)).single();
    if (error || !response) throw new Error('Réponse introuvable.');
    const known = Object.values(response.voice_urls || {}).flat().some((v) => (typeof v === 'string' ? v : v?.path) === path);
    if (!known) throw new Error('Vocal introuvable dans cette réponse.');

    let bytes, mimeType;
    if (/^https?:\/\//.test(path)) {
      const res = await fetch(path);
      if (!res.ok) throw new Error('Impossible de lire ce vocal.');
      bytes = Buffer.from(await res.arrayBuffer());
      mimeType = res.headers.get('content-type') || 'audio/webm';
    } else {
      const { data: blob, error: dlError } = await db.storage.from(BUCKET).download(path);
      if (dlError) throw dlError;
      bytes = Buffer.from(await blob.arrayBuffer());
      mimeType = blob.type || 'audio/webm';
    }
    if (bytes.length > 19 * 1024 * 1024) throw new Error('Vocal trop long pour la transcription automatique (20 Mo max).');
    mimeType = mimeType.split(';')[0];

    const text = (await runGemini([
      { inlineData: { data: bytes.toString('base64'), mimeType } },
      { text: "Transcris fidèlement ce message vocal, mot pour mot, dans la langue parlée (français, créole guyanais ou bushinengue tongo). Ajoute la ponctuation et des paragraphes. N'ajoute aucun commentaire. Si un passage est incompréhensible, écris [inaudible]." },
    ])).trim();

    const transcripts = { ...(response.transcripts || {}), [path]: text };
    const { error: upError } = await db.from('interview_responses').update({ transcripts }).eq('id', response.id);
    if (upError) throw upError;
    return { success: true, text };
  } catch (err) {
    return fail(err);
  }
}

export async function generateInterviewQuestions(brief) {
  try {
    await requireEditor();
    const prompt = `Tu es journaliste pour AFOLUKU TV, média d'actualité de la Guyane. À partir du brief suivant, prépare une interview écrite à distance structurée en sections thématiques.

Brief : """${String(brief).slice(0, 4000)}"""

Génère 3 à 6 sections de 2 à 6 questions ouvertes et concrètes. Si c'est pertinent (portrait, parcours), ajoute une dernière section de type "documents" listant les photos, vidéos ou archives à demander.

Réponds UNIQUEMENT avec un JSON valide, sans balises Markdown :
{"description":"message d'accueil court pour l'invité","sections":[{"section":"Nom","kind":"questions","questions":["…"]},{"section":"Photos et archives","kind":"documents","intro":"…","questions":["…"]}],"outro":"consignes de fin courtes"}`;
    const text = (await runGemini(prompt)).replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
    const parsed = JSON.parse(text);
    const sections = normalizeSections(parsed.sections);
    if (!sections.length) throw new Error('Format de réponse invalide.');
    return { success: true, data: { description: parsed.description || '', sections, outro: parsed.outro || '' } };
  } catch (err) {
    console.error('Erreur Gemini interviews:', err);
    return fail(err);
  }
}
