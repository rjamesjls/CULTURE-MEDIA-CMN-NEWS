'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createInterviewUpload, submitInterviewResponse } from '../actions';
import { indexSections, normalizeSections, MAX_FILE_BYTES } from '@/lib/interviews/structure';
import css from './interview.module.css';

const ACCEPT = 'audio/*,image/*,video/mp4,video/quicktime,video/webm,.pdf,.doc,.docx,.odt,.txt,.rtf,.ppt,.pptx,.zip';
const MAX_RECORD_SECONDS = 15 * 60;
const emptyDraft = () => ({ session: crypto.randomUUID(), name: '', email: '', phone: '', answers: {}, voices: {}, files: {}, photo: null, consent: false });

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);
const icon = (type = '') => (type.startsWith('audio') ? 'fa-music' : type.startsWith('image') ? 'fa-image' : type.startsWith('video') ? 'fa-film' : type.includes('pdf') ? 'fa-file-pdf' : 'fa-file-alt');

function pickAudioType() {
  if (typeof MediaRecorder === 'undefined') return null;
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/aac'];
  return types.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
}
const audioExt = (type) => (type.includes('mp4') || type.includes('aac') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm');

// Envoi direct au stockage avec suivi de progression (URL signée créée par le serveur)
function putFile(signedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (key) { xhr.setRequestHeader('apikey', key); xhr.setRequestHeader('Authorization', `Bearer ${key}`); }
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Envoi refusé (${xhr.status}).`)));
    xhr.onerror = () => reject(new Error('Connexion interrompue. Réessayez.'));
    const body = new FormData();
    body.append('cacheControl', '3600');
    body.append('', file);
    xhr.send(body);
  });
}

// ---------------------------------------------------------------------------

function Recorder({ onDone, disabled }) {
  const [state, setState] = useState('idle'); // idle | rec
  const [secs, setSecs] = useState(0);
  const rec = useRef(null);

  useEffect(() => () => { rec.current?.stop?.(); }, []);

  const start = async () => {
    const type = pickAudioType();
    if (type === null || !navigator.mediaDevices?.getUserMedia) {
      alert("L'enregistrement vocal n'est pas disponible sur ce navigateur. Enregistrez un mémo vocal avec votre téléphone puis utilisez « Joindre un fichier ».");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mr = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      const chunks = [];
      const started = Date.now();
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        setState('idle');
        const mime = (mr.mimeType || type || 'audio/webm').split(';')[0];
        const blob = new Blob(chunks, { type: mime });
        if (blob.size > 0) onDone(new File([blob], `vocal-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${audioExt(mime)}`, { type: mime }), (Date.now() - started) / 1000);
      };
      const timer = setInterval(() => {
        const s = (Date.now() - started) / 1000;
        setSecs(s);
        if (s >= MAX_RECORD_SECONDS) mr.state === 'recording' && mr.stop();
      }, 250);
      mr.start(1000);
      rec.current = mr;
      setSecs(0);
      setState('rec');
    } catch {
      alert("Impossible d'accéder au micro. Autorisez le micro dans votre navigateur, ou enregistrez un mémo vocal avec votre téléphone et joignez-le.");
    }
  };
  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  return state === 'rec' ? (
    <button type="button" className={`${css.btn} ${css.btnRec}`} onClick={stop}>
      <i className="fas fa-stop"></i> Arrêter · {fmtTime(secs)}
    </button>
  ) : (
    <button type="button" className={css.btn} onClick={start} disabled={disabled}>
      <i className="fas fa-microphone"></i> Vocal
    </button>
  );
}

function FileList({ items, uploads, localUrls, onRemove }) {
  if (!items.length && !uploads.length) return null;
  return (
    <div className={css.chips}>
      {items.map((f) => (
        <div key={f.path} className={css.chip}>
          <i className={`fas ${f.duration != null ? 'fa-microphone' : icon(f.type)}`}></i>
          {f.duration != null && localUrls[f.path] ? <audio src={localUrls[f.path]} controls preload="metadata" /> : null}
          <span className={css.chipName}>{f.duration != null ? `Vocal · ${fmtTime(f.duration)}` : f.name}</span>
          <span className={css.muted}><i className="fas fa-check" style={{ color: '#059669' }}></i> {fmtSize(f.size)}</span>
          <button type="button" className={css.chipX} onClick={() => onRemove(f.path)} aria-label="Retirer"><i className="fas fa-times"></i></button>
        </div>
      ))}
      {uploads.map((u) => (
        <div key={u.id} className={css.chip}>
          <i className={`fas ${u.error ? 'fa-exclamation-triangle' : 'fa-spinner fa-spin'}`} style={u.error ? { color: '#E30613' } : null}></i>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className={css.chipName}>{u.name}</div>
            {u.error ? <div className={`${css.muted} ${css.err}`}>{u.error}</div> : <div className={css.progress}><span style={{ width: `${Math.round(u.progress * 100)}%` }} /></div>}
          </div>
          {u.error && <button type="button" className={css.chipX} onClick={u.dismiss} aria-label="Fermer"><i className="fas fa-times"></i></button>}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function InterviewClient({ campaign }) {
  const storageKey = `afoluku-interview:${campaign.token}`;
  const sections = useMemo(() => indexSections(normalizeSections(campaign.questions)), [campaign.questions]);
  const questionKeys = useMemo(() => sections.flatMap((s) => (s.kind === 'documents' ? [] : s.items.map((i) => i.key))), [sections]);

  const [draft, setDraft] = useState(null);
  const [uploads, setUploads] = useState([]); // {id,key,name,progress,error}
  const [open, setOpen] = useState({});
  const [localUrls, setLocalUrls] = useState({});
  const [savedAt, setSavedAt] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);
  const [dragKey, setDragKey] = useState(null);

  // Brouillon : restauré à l'ouverture, enregistré à chaque modification
  useEffect(() => {
    let restored = null;
    try { restored = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { /* brouillon illisible */ }
    // Lecture du brouillon local au montage (indisponible pendant le rendu serveur)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(restored?.session ? { ...emptyDraft(), ...restored } : emptyDraft());
  }, [storageKey]);
  useEffect(() => {
    if (!draft || done) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify(draft)); setSavedAt(new Date()); } catch { /* stockage plein ou privé */ }
    }, 500);
    return () => clearTimeout(t);
  }, [draft, storageKey, done]);

  const busy = uploads.some((u) => !u.error);
  useEffect(() => {
    const warn = (e) => { if (busy) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setAnswer = (key, value) => setDraft((d) => ({ ...d, answers: { ...d.answers, [key]: value } }));

  const upload = useCallback(async (file, key, kind, duration) => {
    const id = crypto.randomUUID();
    const dismiss = () => setUploads((u) => u.filter((x) => x.id !== id));
    const fail = (error) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, error } : x)));
    setUploads((u) => [...u, { id, key, name: file.name, progress: 0, dismiss }]);
    if (file.size > MAX_FILE_BYTES) return fail('Fichier trop lourd (50 Mo max). Pour une longue vidéo, collez un lien WeTransfer ou Google Drive dans votre réponse écrite.');
    const session = draft?.session;
    try {
      const res = await createInterviewUpload({ token: campaign.token, session, key: kind === 'photo' ? 'photo' : key, name: file.name, type: file.type || 'application/octet-stream', size: file.size });
      if (!res.success) return fail(res.error);
      await putFile(res.signedUrl, file, (p) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x))));
      const meta = { path: res.path, name: file.name, type: file.type, size: file.size, ...(duration != null ? { duration: Math.round(duration) } : {}) };
      if (kind === 'voice' || kind === 'file') setLocalUrls((m) => ({ ...m, [res.path]: URL.createObjectURL(file) }));
      setDraft((d) => {
        if (kind === 'photo') return { ...d, photo: meta };
        const bag = kind === 'voice' ? 'voices' : 'files';
        return { ...d, [bag]: { ...d[bag], [key]: [...(d[bag][key] || []), meta] } };
      });
      dismiss();
    } catch (err) {
      fail(err.message || "L'envoi a échoué. Réessayez.");
    }
  }, [campaign.token, draft?.session]);

  const remove = (bag, key, path) => setDraft((d) => ({ ...d, [bag]: { ...d[bag], [key]: (d[bag][key] || []).filter((f) => f.path !== path) } }));
  const addFiles = (key, list) => Array.from(list || []).forEach((f) => upload(f, key, 'file'));

  const hasContent = (key) => !!(draft?.answers[key]?.trim() || draft?.voices[key]?.length || draft?.files[key]?.length);
  const answeredCount = questionKeys.filter(hasContent).length;
  const totalAnswered = draft ? new Set([...Object.keys(draft.answers).filter((k) => draft.answers[k]?.trim()), ...Object.keys(draft.voices).filter((k) => draft.voices[k]?.length), ...Object.keys(draft.files).filter((k) => draft.files[k]?.length)]).size : 0;

  const handleSubmit = async () => {
    setErrorMsg('');
    if (busy) return setErrorMsg('Patientez : des fichiers sont encore en cours d’envoi.');
    if (!draft.name.trim()) { setErrorMsg('Indiquez votre nom (ou celui de votre groupe) en haut de la page.'); document.getElementById('identity')?.scrollIntoView({ behavior: 'smooth' }); return; }
    if (!draft.consent) return setErrorMsg('Cochez l’autorisation juste au-dessus du bouton pour envoyer.');
    setIsSubmitting(true);
    const res = await submitInterviewResponse({ token: campaign.token, ...draft });
    setIsSubmitting(false);
    if (!res.success) return setErrorMsg(res.error);
    try { localStorage.removeItem(storageKey); } catch { /* rien */ }
    setDone(true);
    window.scrollTo({ top: 0 });
  };

  if (done) {
    return (
      <div className={css.page}>
        <div className={css.done}>
          <i className={`fas fa-check-circle ${css.doneIcon}`}></i>
          <h1 className={css.title} style={{ fontSize: 26, color: "#030304" }}>Merci {draft.name.split(' ')[0]} !</h1>
          <p className={css.muted} style={{ fontSize: 15, marginTop: 14 }}>Vos réponses, vocaux et documents ont bien été transmis à la rédaction d’AFOLUKU TV. Nous revenons vers vous si besoin.</p>
          <p className={css.muted}>Vous avez oublié quelque chose ? Vous pouvez rouvrir ce lien et faire un nouvel envoi.</p>
          <Link href="/" className={`${css.btn} ${css.btnDark}`} style={{ marginTop: 16, textDecoration: 'none' }}>Découvrir AFOLUKU TV</Link>
        </div>
      </div>
    );
  }

  if (!draft) return <div className={css.page}><div className={css.hero}><div className={css.wrap}><div className={css.kicker}>AFOLUKU TV</div></div></div></div>;

  const answerBlock = (key, placeholder, rows = 4) => (
    <>
      <textarea className={css.textarea} rows={rows} value={draft.answers[key] || ''} onChange={(e) => setAnswer(key, e.target.value)} placeholder={placeholder} />
      <div className={css.tools}>
        <Recorder onDone={(file, dur) => upload(file, key, 'voice', dur)} />
        <label className={css.btn}>
          <i className="fas fa-paperclip"></i> Joindre
          <input type="file" multiple accept={ACCEPT} hidden onChange={(e) => { addFiles(key, e.target.files); e.target.value = ''; }} />
        </label>
      </div>
      <FileList
        items={[...(draft.voices[key] || []), ...(draft.files[key] || [])]}
        uploads={uploads.filter((u) => u.key === key)}
        localUrls={localUrls}
        onRemove={(path) => (draft.voices[key]?.some((f) => f.path === path) ? remove('voices', key, path) : remove('files', key, path))}
      />
    </>
  );

  const dropProps = (key) => ({
    onDragOver: (e) => { e.preventDefault(); setDragKey(key); },
    onDragLeave: () => setDragKey(null),
    onDrop: (e) => { e.preventDefault(); setDragKey(null); addFiles(key, e.dataTransfer.files); },
  });

  return (
    <div className={css.page}>
      <header className={css.hero}>
        <div className={css.wrap}>
          <div className={css.kicker}>AFOLUKU TV · Interview</div>
          <h1 className={css.title}>{campaign.title}</h1>
          {campaign.description && <p className={css.lead}>{campaign.description}</p>}
          <div className={css.ways}>
            <span className={css.way}><i className="fas fa-keyboard"></i> par écrit</span>
            <span className={css.way}><i className="fas fa-microphone"></i> en vocal</span>
            <span className={css.way}><i className="fas fa-paperclip"></i> photos, audio, PDF…</span>
            <span className={css.way}><i className="fas fa-save"></i> brouillon enregistré sur cet appareil</span>
          </div>
        </div>
      </header>

      <main className={css.wrap}>
        <section className={css.card} id="identity">
          <h2 className={css.cardTitle}>Qui répond ?</h2>
          <p className={css.muted}>Vous pouvez répondre seul ou à plusieurs : indiquez votre nom ou celui du groupe.</p>
          <div className={css.grid}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className={css.label} htmlFor="iv-name">Nom(s) *</label>
              <input id="iv-name" className={css.input} value={draft.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" placeholder="Ex : Jean et Marc (PRIME)" />
            </div>
            <div>
              <label className={css.label} htmlFor="iv-phone">Téléphone / WhatsApp</label>
              <input id="iv-phone" className={css.input} type="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="tel" />
            </div>
            <div>
              <label className={css.label} htmlFor="iv-email">E-mail</label>
              <input id="iv-email" className={css.input} type="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" />
            </div>
          </div>
          <div className={css.tools} style={{ marginTop: 14 }}>
            <label className={css.btn}>
              <i className="fas fa-user-circle"></i> {draft.photo ? 'Changer la photo de profil' : 'Ajouter une photo de profil'}
              <input type="file" accept="image/*" hidden onChange={(e) => { e.target.files[0] && upload(e.target.files[0], 'photo', 'photo'); e.target.value = ''; }} />
            </label>
            {draft.photo && <span className={css.muted}><i className="fas fa-check" style={{ color: '#059669' }}></i> {draft.photo.name} <button type="button" className={css.chipX} onClick={() => set({ photo: null })} aria-label="Retirer la photo"><i className="fas fa-times"></i></button></span>}
          </div>
          <FileList items={[]} uploads={uploads.filter((u) => u.key === 'photo')} localUrls={localUrls} onRemove={() => {}} />
        </section>

        {sections.map((s) => (
          <section key={s.sIdx}>
            <div className={css.sectionHead}>
              <span className={css.sectionNum}>{s.sIdx + 1}</span>
              <h2 className={css.sectionTitle}>{s.section}</h2>
            </div>
            {s.intro && <p className={css.sectionIntro}>{s.intro}</p>}

            {s.kind === 'documents' ? (
              <div className={css.card}>
                {s.items.map((item) => (
                  <div key={item.key} className={css.docRow} style={{ display: 'block' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span className={css.docLabel}><i className={`fas ${draft.files[item.key]?.length ? 'fa-check-circle' : 'fa-circle'}`} style={{ color: draft.files[item.key]?.length ? '#059669' : '#d1d5db', marginRight: 8 }}></i>{item.text}</span>
                      <label className={css.btn}>
                        <i className="fas fa-plus"></i> Ajouter
                        <input type="file" multiple accept={ACCEPT} hidden onChange={(e) => { addFiles(item.key, e.target.files); e.target.value = ''; }} />
                      </label>
                    </div>
                    <FileList items={draft.files[item.key] || []} uploads={uploads.filter((u) => u.key === item.key)} localUrls={{}} onRemove={(p) => remove('files', item.key, p)} />
                  </div>
                ))}
                <label className={`${css.drop} ${dragKey === `s${s.sIdx}` ? css.dropActive : ''}`} {...dropProps(`s${s.sIdx}`)} style={{ display: 'block' }}>
                  <i className="fas fa-cloud-upload-alt" style={{ fontSize: 26, color: '#030304' }}></i>
                  <div style={{ marginTop: 6 }}><strong>Déposez ici tous vos fichiers</strong> ou touchez pour choisir (photos, vidéos, PDF… 50 Mo max par fichier)</div>
                  <input type="file" multiple accept={ACCEPT} hidden onChange={(e) => { addFiles(`s${s.sIdx}`, e.target.files); e.target.value = ''; }} />
                </label>
                <FileList items={draft.files[`s${s.sIdx}`] || []} uploads={uploads.filter((u) => u.key === `s${s.sIdx}`)} localUrls={{}} onRemove={(p) => remove('files', `s${s.sIdx}`, p)} />
                <div style={{ marginTop: 14 }}>
                  <label className={css.label}>Un commentaire, ou un lien (Google Drive, WeTransfer…) pour les fichiers lourds</label>
                  <textarea className={css.textarea} rows={2} style={{ minHeight: 60 }} value={draft.answers[`s${s.sIdx}`] || ''} onChange={(e) => setAnswer(`s${s.sIdx}`, e.target.value)} />
                </div>
              </div>
            ) : (
              <>
                {s.items.map((item) => {
                  const filled = hasContent(item.key);
                  const isOpen = open[item.key] ?? filled;
                  const n = (draft.voices[item.key]?.length || 0);
                  const f = (draft.files[item.key]?.length || 0);
                  return (
                    <div key={item.key} className={`${css.question} ${filled ? css.questionDone : ''}`}>
                      <button type="button" className={css.qHead} onClick={() => setOpen((o) => ({ ...o, [item.key]: !isOpen }))} aria-expanded={isOpen}>
                        <span className={css.qNum}>{item.num}.</span>
                        <span className={css.qText}>{item.text}</span>
                        <span className={`${css.qState} ${filled ? css.qStateDone : ''}`}>
                          {filled ? <><i className="fas fa-check"></i>{n ? ` ${n} vocal${n > 1 ? 's' : ''}` : ''}{f ? ` ${f} fichier${f > 1 ? 's' : ''}` : ''}</> : isOpen ? <i className="fas fa-chevron-up"></i> : 'Répondre'}
                        </span>
                      </button>
                      {isOpen && <div className={css.qBody}>{answerBlock(item.key, 'Votre réponse… (ou enregistrez un vocal)')}</div>}
                    </div>
                  );
                })}
                <div className={css.whole}>
                  <p className={css.wholeTitle}><i className="fas fa-comment-dots"></i> Réponse libre sur « {s.section} »</p>
                  <p className={css.muted} style={{ margin: '0 0 10px' }}>Pas besoin de répondre question par question : racontez librement ce thème, à l’écrit ou en un seul vocal.</p>
                  {answerBlock(`s${s.sIdx}`, 'Racontez…', 3)}
                </div>
              </>
            )}
          </section>
        ))}

        <section className={css.card} style={{ marginTop: 34 }}>
          <h2 className={css.cardTitle}>Un dernier mot ?</h2>
          <p className={css.muted}>Anecdote, souvenir, précision, autres documents : tout ce qui vous semble utile, même si cela paraît insignifiant.</p>
          <div {...dropProps('general')} className={dragKey === 'general' ? css.dropActive : ''}>{answerBlock('general', 'Message libre…', 3)}</div>
        </section>

        {campaign.outro && <div className={css.outro}>{campaign.outro}</div>}

        <label className={css.consent}>
          <input type="checkbox" checked={draft.consent} onChange={(e) => set({ consent: e.target.checked })} />
          <span>J’autorise AFOLUKU TV à utiliser mes réponses, vocaux, photos et documents pour préparer et publier ce contenu (article, vidéo, réseaux sociaux).</span>
        </label>
        {errorMsg && <div className={css.alert} role="alert"><i className="fas fa-exclamation-triangle"></i> {errorMsg}</div>}
      </main>

      <div className={css.bar}>
        <div className={css.barInner}>
          <div className={css.barInfo}>
            <strong>{answeredCount}/{questionKeys.length} questions</strong>{totalAnswered > answeredCount ? ` · ${totalAnswered - answeredCount} autre${totalAnswered - answeredCount > 1 ? 's' : ''} contenu${totalAnswered - answeredCount > 1 ? 's' : ''}` : ''}
            <br />{busy ? <><i className="fas fa-spinner fa-spin"></i> Envoi des fichiers…</> : savedAt ? <><i className="fas fa-check"></i> Brouillon enregistré</> : 'Vous pouvez revenir plus tard'}
          </div>
          <button type="button" className={css.send} onClick={handleSubmit} disabled={isSubmitting || busy}>
            {isSubmitting ? <><i className="fas fa-spinner fa-spin"></i> Envoi…</> : <><i className="fas fa-paper-plane"></i> Envoyer</>}
          </button>
        </div>
      </div>
    </div>
  );
}
