'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createInterviewCampaign, updateInterviewCampaign, generateInterviewQuestions } from './actions';
import { parseInterviewText, splitPastedQuestions } from '@/lib/interviews/parse';
import { normalizeSections } from '@/lib/interviews/structure';
import SpeechButton from '@/components/SpeechButton';

const COLORS = ['#FCC817', '#E30613', '#0D069B', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];
const emptySection = () => ({ section: '', intro: '', kind: 'questions', questions: [''] });

const box = { border: '1px solid #e5e7eb', borderRadius: 10, background: '#fff' };
const input = { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 14, fontFamily: 'inherit' };
const iconBtn = { background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', padding: 6, fontSize: 13 };

export default function InterviewBuilder({ campaign = null, responseCount = 0 }) {
  const router = useRouter();
  const editing = !!campaign;
  const [title, setTitle] = useState(campaign?.title || '');
  const [description, setDescription] = useState(campaign?.description || '');
  const [outro, setOutro] = useState(campaign?.outro || '');
  const [sections, setSections] = useState(() => {
    const s = normalizeSections(campaign?.questions);
    return s.length ? s.map((x) => ({ ...x, questions: x.questions.length ? x.questions : [''] })) : [emptySection()];
  });

  const [pasteText, setPasteText] = useState('');
  const [notice, setNotice] = useState(null); // { text, undo }
  const [showAi, setShowAi] = useState(false);
  const [aiBrief, setAiBrief] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const pasteRef = useRef(null);

  const snapshot = () => ({ title, description, outro, sections });
  const restore = (s) => { setTitle(s.title); setDescription(s.description); setOutro(s.outro); setSections(s.sections); };
  const isBlank = () => sections.every((s) => !s.section.trim() && s.questions.every((q) => !q.trim()));

  // ---------- Coller un texte → structure automatique ----------
  const importText = (text) => {
    const parsed = parseInterviewText(text);
    if (!parsed.sections.length) {
      setNotice({ text: "Aucune question détectée. Mettez une question par ligne (avec « ? », un tiret ou un numéro).", error: true });
      return;
    }
    const before = snapshot();
    const fresh = parsed.sections.map((s) => ({ ...s }));
    if (isBlank()) setSections(fresh);
    else setSections((prev) => [...prev.filter((s) => s.section.trim() || s.questions.some((q) => q.trim())), ...fresh]);
    if (parsed.description && !description.trim()) setDescription(parsed.description);
    if (parsed.outro && !outro.trim()) setOutro(parsed.outro);
    if (!title.trim()) {
      const named = text.match(/\b([A-Z][A-Z0-9'’&-]{2,})\b/g)?.find((w) => !['PDF', 'NB', 'PS'].includes(w));
      if (named) setTitle(`Portrait — ${named}`);
    }
    const parts = [`${parsed.sections.length} section${parsed.sections.length > 1 ? 's' : ''}`, `${parsed.questionCount} question${parsed.questionCount > 1 ? 's' : ''}`];
    if (parsed.itemCount) parts.push(`${parsed.itemCount} élément${parsed.itemCount > 1 ? 's' : ''} à transmettre`);
    if (parsed.description) parts.push("message d'accueil");
    if (parsed.outro) parts.push('consignes de fin');
    setNotice({ text: `Ajouté : ${parts.join(', ')}. Vérifiez et ajustez si besoin.`, undo: before });
    setPasteText('');
  };

  const onPasteZone = (e) => {
    const text = e.clipboardData.getData('text');
    if (!text.trim()) return;
    e.preventDefault();
    importText(text);
  };

  // ---------- Sections ----------
  const patchSection = (i, patch) => setSections((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const moveSection = (i, d) => setSections((prev) => {
    const j = i + d; if (j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const removeSection = (i) => setSections((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : [emptySection()]));

  const setQuestion = (i, q, value) => patchSection(i, { questions: sections[i].questions.map((x, k) => (k === q ? value : x)) });
  const addQuestion = (i, at) => {
    const qs = [...sections[i].questions]; qs.splice(at ?? qs.length, 0, ''); patchSection(i, { questions: qs });
  };
  const removeQuestion = (i, q) => {
    const qs = sections[i].questions.filter((_, k) => k !== q); patchSection(i, { questions: qs.length ? qs : [''] });
  };
  const moveQuestion = (i, q, d) => {
    const qs = [...sections[i].questions]; const j = q + d; if (j < 0 || j >= qs.length) return;
    [qs[q], qs[j]] = [qs[j], qs[q]]; patchSection(i, { questions: qs });
  };
  const onPasteQuestion = (i, q, e) => {
    const many = splitPastedQuestions(e.clipboardData.getData('text'));
    if (!many) return;
    e.preventDefault();
    const qs = [...sections[i].questions];
    if (qs[q].trim()) qs.splice(q + 1, 0, ...many);
    else qs.splice(q, 1, ...many);
    patchSection(i, { questions: qs });
    setNotice({ text: `${many.length} questions ajoutées à « ${sections[i].section || `Section ${i + 1}`} ».` });
  };

  // ---------- IA ----------
  const handleGenerateAI = async () => {
    if (!aiBrief.trim()) return setNotice({ text: 'Décrivez la personne et ce que vous voulez savoir.', error: true });
    setIsGenerating(true);
    const before = snapshot();
    const res = await generateInterviewQuestions(aiBrief);
    setIsGenerating(false);
    if (!res.success) return setNotice({ text: res.error, error: true });
    setSections(res.data.sections.map((s) => ({ ...s, questions: s.questions.length ? s.questions : [''] })));
    if (!description.trim() && res.data.description) setDescription(res.data.description);
    if (!outro.trim() && res.data.outro) setOutro(res.data.outro);
    setNotice({ text: 'Questions générées par l’IA.', undo: before });
  };

  // ---------- Enregistrer ----------
  const totalQuestions = sections.reduce((n, s) => n + (s.kind === 'documents' ? 0 : s.questions.filter((q) => q.trim()).length), 0);
  const totalItems = sections.reduce((n, s) => n + (s.kind === 'documents' ? s.questions.filter((q) => q.trim()).length : 0), 0);

  const handleSubmit = async () => {
    setErrorMsg('');
    setIsSaving(true);
    const payload = { title, description, outro, sections };
    const res = editing ? await updateInterviewCampaign(campaign.id, payload) : await createInterviewCampaign(payload);
    if (!res.success) { setErrorMsg(res.error); setIsSaving(false); return; }
    router.push(`/admin/interviews/${res.id}${editing ? '' : '?created=1'}`);
    router.refresh();
  };

  return (
    <div className="admin-content-card">
      <div className="admin-header">
        <h1 className="admin-title"><i className="fas fa-microphone-alt" style={{ color: 'var(--color-primary)' }}></i> {editing ? "Modifier l'interview" : 'Créer une interview à distance'}</h1>
      </div>

      {editing && responseCount > 0 && (
        <div style={{ padding: 12, background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 8, fontSize: 13, color: '#92400e', marginTop: 10 }}>
          <i className="fas fa-info-circle"></i> {responseCount} réponse{responseCount > 1 ? 's' : ''} déjà reçue{responseCount > 1 ? 's' : ''} : elles gardent les questions telles qu’elles étaient au moment de l’envoi.
        </div>
      )}

      <div style={{ display: 'flex', gap: 30, alignItems: 'flex-start', flexWrap: 'wrap', marginTop: 20 }}>
        <div style={{ flex: '1 1 520px', minWidth: 0 }}>

          {/* Coller un texte */}
          <div style={{ ...box, padding: 18, marginBottom: 20, background: '#030304', borderColor: '#030304' }}>
            <h3 style={{ margin: '0 0 6px', color: '#FCC817', fontSize: 16 }}><i className="fas fa-paste"></i> Coller votre texte d’interview</h3>
            <p style={{ margin: '0 0 12px', color: '#d1d5db', fontSize: 13 }}>
              Collez votre mail ou document tel quel : l’accueil, les sections (« 1. Votre parcours »), les questions (puces, tirets, numéros ou « ? »), les documents à demander et les consignes de fin sont détectés automatiquement.
            </p>
            <textarea
              ref={pasteRef}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              onPaste={onPasteZone}
              rows={pasteText ? 8 : 3}
              placeholder="Collez ici (Cmd+V / Ctrl+V)…"
              style={{ ...input, background: '#111', color: '#fff', borderColor: '#FCC817' }}
            />
            {pasteText.trim() && (
              <button type="button" onClick={() => importText(pasteText)} className="admin-btn" style={{ marginTop: 10, background: '#FCC817', color: '#030304', fontWeight: 700 }}>
                <i className="fas fa-bolt"></i> Créer les questions à partir de ce texte
              </button>
            )}
          </div>

          {notice && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderRadius: 8, marginBottom: 20, fontSize: 14, background: notice.error ? '#fee2e2' : '#ecfdf5', color: notice.error ? '#b91c1c' : '#065f46', border: `1px solid ${notice.error ? '#fecaca' : '#a7f3d0'}` }}>
              <i className={notice.error ? 'fas fa-exclamation-triangle' : 'fas fa-check-circle'}></i>
              <span style={{ flex: 1 }}>{notice.text}</span>
              {notice.undo && <button type="button" onClick={() => { restore(notice.undo); setNotice(null); }} style={{ ...iconBtn, color: '#065f46', textDecoration: 'underline' }}>Annuler</button>}
              <button type="button" onClick={() => setNotice(null)} style={iconBtn} aria-label="Fermer"><i className="fas fa-times"></i></button>
            </div>
          )}

          {/* IA */}
          <div style={{ marginBottom: 20 }}>
            <button type="button" onClick={() => setShowAi(!showAi)} style={{ ...iconBtn, color: '#a21caf', fontSize: 14, padding: 0 }}>
              <i className="fas fa-magic"></i> Pas de texte ? Générer les questions avec l’IA {showAi ? '▴' : '▾'}
            </button>
            {showAi && (
              <div style={{ ...box, padding: 15, marginTop: 10, background: '#fdf4ff', borderColor: '#f0abfc' }}>
                <div style={{ position: 'relative' }}>
                  <textarea className="admin-form-control" value={aiBrief} onChange={(e) => setAiBrief(e.target.value)} rows="3" style={{ paddingRight: 50 }}
                    placeholder="Ex : portrait des fondateurs de PRIME, marque de vêtements guyanaise. Parcours, amitié, création de la marque, identité culturelle, ambitions." />
                  <div style={{ position: 'absolute', top: 8, right: 8 }}>
                    <SpeechButton onTranscript={(t) => setAiBrief((p) => (p ? `${p} ${t}` : t))} />
                  </div>
                </div>
                <button type="button" onClick={handleGenerateAI} disabled={isGenerating} className="admin-btn" style={{ background: '#a21caf', color: '#fff', marginTop: 8 }}>
                  {isGenerating ? <><i className="fas fa-spinner fa-spin"></i> Génération…</> : <><i className="fas fa-magic"></i> Générer</>}
                </button>
              </div>
            )}
          </div>

          <div className="admin-form-group">
            <label className="admin-form-label">Titre (visible par l’invité) *</label>
            <input type="text" className="admin-form-control" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex : Portrait — PRIME" />
          </div>
          <div className="admin-form-group">
            <label className="admin-form-label">Message d’accueil</label>
            <textarea className="admin-form-control" value={description} onChange={(e) => setDescription(e.target.value)} rows="3" placeholder="Bonjour, pour préparer votre portrait…" />
          </div>

          {/* Sections */}
          <h3 style={{ fontSize: 16, margin: '25px 0 12px', display: 'flex', justifyContent: 'space-between' }}>
            <span><i className="fas fa-layer-group"></i> Sections ({sections.length})</span>
            <span style={{ fontSize: 13, color: '#6b7280', fontWeight: 400 }}>{totalQuestions} question{totalQuestions > 1 ? 's' : ''}{totalItems ? ` · ${totalItems} élément${totalItems > 1 ? 's' : ''} à transmettre` : ''}</span>
          </h3>

          {sections.map((sec, i) => {
            const color = COLORS[i % COLORS.length];
            const docs = sec.kind === 'documents';
            return (
              <div key={i} style={{ ...box, marginBottom: 16, overflow: 'hidden', borderLeft: `4px solid ${color}` }}>
                <div style={{ background: '#f9fafb', padding: '10px 12px', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ width: 26, height: 26, borderRadius: '50%', background: color, color: i === 0 ? '#030304' : '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>{i + 1}</span>
                  <input value={sec.section} onChange={(e) => patchSection(i, { section: e.target.value })} placeholder="Nom de la section" style={{ ...input, flex: '1 1 200px', fontWeight: 600 }} />
                  <select value={sec.kind} onChange={(e) => patchSection(i, { kind: e.target.value })} style={{ ...input, width: 'auto' }} title="Type de section">
                    <option value="questions">Questions</option>
                    <option value="documents">Documents à transmettre</option>
                  </select>
                  <button type="button" onClick={() => moveSection(i, -1)} style={iconBtn} title="Monter"><i className="fas fa-arrow-up"></i></button>
                  <button type="button" onClick={() => moveSection(i, 1)} style={iconBtn} title="Descendre"><i className="fas fa-arrow-down"></i></button>
                  <button type="button" onClick={() => removeSection(i)} style={{ ...iconBtn, color: '#ef4444' }} title="Supprimer la section"><i className="fas fa-trash-alt"></i></button>
                </div>
                <div style={{ padding: 12 }}>
                  <textarea value={sec.intro} onChange={(e) => patchSection(i, { intro: e.target.value })} rows={sec.intro ? 2 : 1}
                    placeholder="Phrase d’introduction de la section (facultatif)" style={{ ...input, fontStyle: 'italic', marginBottom: 10, color: '#4b5563' }} />
                  {sec.questions.map((q, k) => (
                    <div key={k} style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: 8 }}>
                      <span style={{ color: '#9ca3af', fontSize: 12, width: 28, textAlign: 'right', paddingTop: 10 }}>{docs ? '•' : `Q${k + 1}`}</span>
                      <textarea value={q} onChange={(e) => setQuestion(i, k, e.target.value)} onPaste={(e) => onPasteQuestion(i, k, e)} rows={q.length > 90 ? 2 : 1}
                        placeholder={docs ? 'Ex : Des photos de votre enfance' : 'Votre question… (vous pouvez coller plusieurs questions d’un coup)'}
                        style={{ ...input, flex: 1, resize: 'vertical' }} />
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <button type="button" onClick={() => moveQuestion(i, k, -1)} style={{ ...iconBtn, padding: '2px 6px' }} title="Monter"><i className="fas fa-chevron-up"></i></button>
                        <button type="button" onClick={() => moveQuestion(i, k, 1)} style={{ ...iconBtn, padding: '2px 6px' }} title="Descendre"><i className="fas fa-chevron-down"></i></button>
                      </div>
                      <button type="button" onClick={() => removeQuestion(i, k)} style={iconBtn} title="Supprimer"><i className="fas fa-times"></i></button>
                    </div>
                  ))}
                  <button type="button" onClick={() => addQuestion(i)} style={{ width: '100%', padding: 8, border: '1px dashed #d1d5db', borderRadius: 6, background: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 13 }}>
                    <i className="fas fa-plus"></i> {docs ? 'Ajouter un élément demandé' : 'Ajouter une question'}
                  </button>
                </div>
              </div>
            );
          })}
          <button type="button" onClick={() => setSections([...sections, emptySection()])} style={{ width: '100%', padding: 14, border: '2px dashed #d1d5db', borderRadius: 10, background: 'none', color: '#6b7280', cursor: 'pointer' }}>
            <i className="fas fa-plus-circle"></i> Ajouter une section
          </button>

          <div className="admin-form-group" style={{ marginTop: 25 }}>
            <label className="admin-form-label">Consignes de fin (affichées avant l’envoi)</label>
            <textarea className="admin-form-control" value={outro} onChange={(e) => setOutro(e.target.value)} rows="4" placeholder="Vous pouvez répondre par écrit ou en vocal, individuellement ou ensemble…" />
          </div>

          {errorMsg && <div style={{ padding: 12, background: '#fee2e2', color: '#b91c1c', borderRadius: 6, marginTop: 15 }}>{errorMsg}</div>}
          <div style={{ display: 'flex', gap: 12, marginTop: 20, borderTop: '1px solid #e5e7eb', paddingTop: 20 }}>
            <button type="button" onClick={handleSubmit} disabled={isSaving} className="admin-btn admin-btn-primary" style={{ flex: 1 }}>
              {isSaving ? <><i className="fas fa-spinner fa-spin"></i> Enregistrement…</> : <><i className="fas fa-check"></i> {editing ? 'Enregistrer les modifications' : 'Créer et obtenir le lien à envoyer'}</>}
            </button>
            <button type="button" onClick={() => router.push(editing ? `/admin/interviews/${campaign.id}` : '/admin/interviews')} className="admin-btn" style={{ background: '#e5e7eb', color: '#374151' }}>Annuler</button>
          </div>
        </div>

        {/* Aperçu */}
        <div style={{ flex: '1 1 360px', position: 'sticky', top: 20, minWidth: 0 }}>
          <h3 style={{ fontSize: 13, textTransform: 'uppercase', color: '#6b7280', letterSpacing: 1, marginBottom: 12 }}><i className="fas fa-eye"></i> Ce que verra votre invité</h3>
          <div style={{ ...box, overflow: 'hidden', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ background: '#030304', color: '#fff', padding: '22px 18px' }}>
              <div style={{ color: '#FCC817', fontSize: 11, fontWeight: 800, letterSpacing: 2 }}>AFOLUKU TV · INTERVIEW</div>
              <h2 style={{ margin: '6px 0 0', fontSize: 20, color: '#fff' }}>{title || 'Titre de l’interview'}</h2>
              {description && <p style={{ margin: '10px 0 0', fontSize: 13, opacity: 0.85, whiteSpace: 'pre-line' }}>{description}</p>}
            </div>
            <div style={{ padding: 16, fontSize: 13 }}>
              {sections.filter((s) => s.section.trim() || s.questions.some((q) => q.trim())).map((s, i) => (
                <div key={i} style={{ marginBottom: 16 }}>
                  <div style={{ fontWeight: 800, borderLeft: `3px solid ${COLORS[i % COLORS.length]}`, paddingLeft: 8, marginBottom: 6 }}>
                    {s.section || `Section ${i + 1}`} {s.kind === 'documents' && <span style={{ fontWeight: 400, color: '#6b7280' }}>· dépôt de fichiers</span>}
                  </div>
                  {s.intro && <div style={{ color: '#6b7280', fontStyle: 'italic', marginBottom: 4 }}>{s.intro}</div>}
                  <ul style={{ margin: 0, paddingLeft: 18, color: '#374151' }}>
                    {s.questions.filter((q) => q.trim()).map((q, k) => <li key={k} style={{ marginBottom: 3 }}>{q}</li>)}
                  </ul>
                  <div style={{ marginTop: 6, color: '#9ca3af' }}><i className="fas fa-keyboard"></i> <i className="fas fa-microphone"></i> <i className="fas fa-paperclip"></i></div>
                </div>
              ))}
              {outro && <div style={{ background: '#fffbeb', padding: 10, borderRadius: 6, whiteSpace: 'pre-line', color: '#78350f' }}>{outro}</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
