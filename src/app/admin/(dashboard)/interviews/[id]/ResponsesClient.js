'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteInterviewResponse, transcribeVoice } from '../actions';
import { asList, indexSections, normalizeSections } from '@/lib/interviews/structure';

const COLORS = ['#FCC817', '#E30613', '#0D069B', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];
const pathOf = (v) => (typeof v === 'string' ? v : v?.path || v?.url);
const nameOf = (v) => (typeof v === 'string' ? decodeURIComponent(v.split('/').pop().split('?')[0]) : v?.name || 'fichier');
const typeOf = (v) => (typeof v === 'string' ? '' : v?.type || '');
const fileIcon = (t, n) => (t.startsWith('image') || /\.(jpe?g|png|webp|heic)$/i.test(n) ? 'fa-image' : t.startsWith('video') ? 'fa-film' : t.startsWith('audio') ? 'fa-music' : /pdf/i.test(t + n) ? 'fa-file-pdf' : 'fa-file-alt');
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function Media({ items, signed, transcripts, onTranscribe, busy }) {
  const list = asList(items);
  if (!list.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
      {list.map((v) => {
        const p = pathOf(v);
        const url = signed[p];
        const t = typeOf(v);
        const n = nameOf(v);
        const isAudio = t.startsWith('audio') || v?.duration != null || /\.(webm|m4a|mp3|ogg|wav|aac)$/i.test(n);
        const isImage = t.startsWith('image') || /\.(jpe?g|png|webp|gif)$/i.test(n);
        if (isAudio) {
          return (
            <div key={p} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <i className="fas fa-microphone" style={{ color: '#E30613' }}></i>
                {url ? <audio src={url} controls preload="none" style={{ height: 34, maxWidth: '100%' }} /> : <span>Vocal indisponible</span>}
                {v?.duration != null && <span style={{ fontSize: 12, color: '#6b7280' }}>{fmtTime(v.duration)}</span>}
                {url && <a href={url} download={n} style={{ fontSize: 12 }}><i className="fas fa-download"></i></a>}
                {!transcripts[p] && (
                  <button type="button" onClick={() => onTranscribe(p)} disabled={busy === p} className="admin-btn" style={{ padding: '4px 10px', fontSize: 12, background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}>
                    {busy === p ? <><i className="fas fa-spinner fa-spin"></i> Transcription…</> : <><i className="fas fa-closed-captioning"></i> Transcrire</>}
                  </button>
                )}
              </div>
              {transcripts[p] && <div style={{ marginTop: 8, padding: 10, background: '#f9fafb', borderRadius: 6, whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.6, color: '#374151' }}><span style={{ fontSize: 11, color: '#9ca3af', display: 'block', marginBottom: 4 }}>TRANSCRIPTION AUTOMATIQUE — à vérifier</span>{transcripts[p]}</div>}
            </div>
          );
        }
        return (
          <a key={p} href={url || '#'} target="_blank" rel="noopener noreferrer" download={n} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, textDecoration: 'none', color: '#1f2937', fontSize: 13 }}>
            {isImage && url ? <img src={url} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6 }} /> : <i className={`fas ${fileIcon(t, n)}`} style={{ fontSize: 22, width: 56, textAlign: 'center', color: '#6b7280' }}></i>}
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n}</span>
            <i className="fas fa-download" style={{ color: '#6b7280' }}></i>
          </a>
        );
      })}
    </div>
  );
}

function Answer({ label, k, resp, signed, transcripts, onTranscribe, busy, color }) {
  const text = resp.answers?.[k];
  const voices = asList(resp.voice_urls?.[k]);
  const files = asList(resp.file_urls?.[k]);
  if (!text && !voices.length && !files.length) return null;
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontWeight: 600, color: '#374151', fontSize: 14, marginBottom: 6 }}>{label}</div>
      <div style={{ padding: 12, background: '#f3f4f6', borderRadius: 8, borderLeft: `3px solid ${color}` }}>
        {text && <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, color: '#1f2937', fontSize: 14 }}>{text}</div>}
        <Media items={voices} signed={signed} transcripts={transcripts} onTranscribe={onTranscribe} busy={busy} />
        <Media items={files} signed={signed} transcripts={transcripts} onTranscribe={onTranscribe} busy={busy} />
      </div>
    </div>
  );
}

function ResponseCard({ campaign, resp: initial, signed, onDeleted }) {
  const router = useRouter();
  const [resp, setResp] = useState(initial);
  const [busy, setBusy] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const transcripts = resp.transcripts || {};
  const sections = indexSections(normalizeSections(resp.questions_snapshot || campaign.questions));

  const onTranscribe = async (path) => {
    setBusy(path);
    const res = await transcribeVoice(resp.id, path);
    setBusy(null);
    if (res.success) setResp((r) => ({ ...r, transcripts: { ...(r.transcripts || {}), [path]: res.text } }));
    else alert(res.error);
  };

  const remove = async () => {
    if (!window.confirm(`Supprimer définitivement la réponse de ${resp.interviewee_name} et tous ses fichiers ?`)) return;
    const res = await deleteInterviewResponse(resp.id);
    if (res.success) onDeleted(resp.id); else alert(res.error);
  };

  const block = (k) => {
    const parts = [];
    if (resp.answers?.[k]) parts.push(resp.answers[k]);
    asList(resp.voice_urls?.[k]).forEach((v) => parts.push(transcripts[pathOf(v)] ? `(vocal transcrit) ${transcripts[pathOf(v)]}` : '(message vocal non transcrit)'));
    const files = asList(resp.file_urls?.[k]);
    if (files.length) parts.push(`(fichiers joints : ${files.map(nameOf).join(', ')})`);
    return parts.join('\n');
  };

  const handleGenerateArticle = () => {
    const untranscribed = Object.values(resp.voice_urls || {}).flat().filter((v) => !transcripts[pathOf(v)]).length;
    if (untranscribed && !window.confirm(`${untranscribed} vocal(aux) ne sont pas transcrits : leur contenu ne sera pas utilisé. Continuer quand même ?`)) return;
    let context = `Voici les réponses de ${resp.interviewee_name} à l'interview à distance « ${campaign.title} » pour AFOLUKU TV. Rédige un portrait captivant et fidèle, structuré par thématiques, sans inventer de faits.\n\n`;
    sections.forEach((s) => {
      const lines = [];
      if (s.kind === 'documents') {
        s.items.forEach((it) => { const b = block(it.key); if (b) lines.push(`${it.text} : ${b}`); });
      } else {
        s.items.forEach((it) => { const b = block(it.key); if (b) lines.push(`Question : ${it.text}\nRéponse : ${b}`); });
      }
      const whole = block(`s${s.sIdx}`);
      if (whole) lines.push(`Récit libre sur ce thème : ${whole}`);
      if (lines.length) context += `[${s.section}]\n${lines.join('\n\n')}\n\n`;
    });
    const general = block('general');
    if (general) context += `[Message libre]\n${general}\n`;
    sessionStorage.setItem('ai_draft', JSON.stringify({
      title: `Portrait : ${resp.interviewee_name}`,
      description: `Découvrez le parcours de ${resp.interviewee_name}.`,
      aiContext: context,
    }));
    router.push('/admin/articles/new');
  };

  const allVoices = Object.values(resp.voice_urls || {}).flat().length;
  const allFiles = Object.values(resp.file_urls || {}).flat().length;
  const photo = resp.photo_url ? signed[resp.photo_url] : null;
  const contact = [resp.interviewee_phone, resp.interviewee_email].filter(Boolean);

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ background: '#f9fafb', padding: 16, borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {photo ? <a href={photo} target="_blank" rel="noopener noreferrer"><img src={photo} alt="" style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover' }} /></a> : (
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#030304', color: '#FCC817', display: 'grid', placeItems: 'center', fontSize: 20, fontWeight: 800 }}>{resp.interviewee_name.charAt(0).toUpperCase()}</div>
          )}
          <div>
            <h3 style={{ margin: 0, fontSize: 18 }}>{resp.interviewee_name}</h3>
            <div style={{ color: '#6b7280', fontSize: 13, marginTop: 3, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {contact.map((c) => <span key={c}>{c}</span>)}
              <span><i className="far fa-clock"></i> {new Date(resp.created_at).toLocaleString('fr-FR')}</span>
              {!!allVoices && <span><i className="fas fa-microphone"></i> {allVoices}</span>}
              {!!allFiles && <span><i className="fas fa-paperclip"></i> {allFiles}</span>}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={handleGenerateArticle} className="admin-btn" style={{ background: '#a21caf', color: '#fff' }}><i className="fas fa-magic"></i> Rédiger l’article (IA)</button>
          <button type="button" onClick={() => setCollapsed(!collapsed)} className="admin-btn" style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }} title={collapsed ? 'Déplier' : 'Replier'}><i className={collapsed ? 'fas fa-chevron-down' : 'fas fa-chevron-up'}></i></button>
          <button type="button" onClick={remove} className="admin-btn" style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }} title="Supprimer cette réponse"><i className="fas fa-trash"></i></button>
        </div>
      </div>

      {!collapsed && (
        <div style={{ padding: 18 }}>
          {sections.map((s) => {
            const color = COLORS[s.sIdx % COLORS.length];
            const p = { resp, signed, transcripts, onTranscribe, busy, color };
            const items = s.items.map((it, n) => <Answer key={it.key} k={it.key} label={s.kind === 'documents' ? it.text : `Q${n + 1}. ${it.text}`} {...p} />);
            const whole = <Answer key="whole" k={`s${s.sIdx}`} label={s.kind === 'documents' ? 'Autres fichiers / commentaire' : 'Réponse libre sur ce thème'} {...p} />;
            const hasAny = s.items.some((it) => resp.answers?.[it.key] || resp.voice_urls?.[it.key] || resp.file_urls?.[it.key]) || resp.answers?.[`s${s.sIdx}`] || resp.voice_urls?.[`s${s.sIdx}`] || resp.file_urls?.[`s${s.sIdx}`];
            if (!hasAny) return null;
            return (
              <div key={s.sIdx} style={{ marginBottom: 22 }}>
                <div style={{ fontWeight: 800, fontSize: 15, padding: '8px 12px', borderLeft: `4px solid ${color}`, background: '#fafafa', borderRadius: 6, marginBottom: 12 }}>{s.section}</div>
                {items}
                {whole}
              </div>
            );
          })}
          <Answer k="general" label="Message libre" resp={resp} signed={signed} transcripts={transcripts} onTranscribe={onTranscribe} busy={busy} color="#030304" />
        </div>
      )}
    </div>
  );
}

export default function ResponsesClient({ campaign, responses: initial, signed }) {
  const [responses, setResponses] = useState(initial);
  if (responses.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '50px 20px', background: '#f9fafb', borderRadius: 8, border: '1px dashed #d1d5db' }}>
        <i className="fas fa-inbox" style={{ fontSize: 44, color: '#9ca3af', marginBottom: 12 }}></i>
        <h3 style={{ margin: 0, color: '#374151', fontSize: 18 }}>Aucune réponse pour le moment</h3>
        <p style={{ color: '#6b7280', marginTop: 8 }}>Envoyez le lien ci-dessus à votre invité. Ses réponses apparaîtront ici dès qu’il aura cliqué sur « Envoyer ».</p>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <h2 style={{ fontSize: 16, margin: 0, color: '#374151' }}>{responses.length} réponse{responses.length > 1 ? 's' : ''} reçue{responses.length > 1 ? 's' : ''}</h2>
      {responses.map((r) => <ResponseCard key={r.id} campaign={campaign} resp={r} signed={signed} onDeleted={(id) => setResponses((list) => list.filter((x) => x.id !== id))} />)}
    </div>
  );
}
