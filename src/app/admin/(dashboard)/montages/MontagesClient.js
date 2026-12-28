'use client';

import { useMemo, useState, useTransition } from 'react';
import { publishMontage, deleteMontage } from './actions';

const C = { yel: '#FCC817', blk: '#030304', red: '#E30613', blue: '#0D069B', white: '#FFFFFF' };
const FORMATS = [
  { id: '4x5', label: 'Post 4:5', hint: 'Instagram / Facebook (fil)' },
  { id: '9x16', label: 'Reels 9:16', hint: 'Reels, TikTok, Stories' },
  { id: '16x9', label: 'YouTube 16:9', hint: 'YouTube, site, écran large' },
];
const TARGETS = [
  { id: 'site', label: 'Site afolukutv.com', icon: 'fas fa-globe', bg: C.blue },
  { id: 'facebook', label: 'Facebook', icon: 'fab fa-facebook-f', bg: '#1877F2' },
  { id: 'instagram', label: 'Instagram', icon: 'fab fa-instagram', bg: 'linear-gradient(45deg,#f09433,#dc2743,#bc1888)' },
  { id: 'tiktok', label: 'TikTok', icon: 'fab fa-tiktok', bg: C.blk },
];

const dl = (url, name) => `${url}?download=${encodeURIComponent(name)}`;
const fmtDate = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '');
const fmtDur = (s) => (s ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}` : '');

function Btn({ children, onClick, href, bg = C.blk, color = C.white, disabled, small, title }) {
  const style = {
    display: 'inline-flex', alignItems: 'center', gap: 8, padding: small ? '7px 12px' : '11px 16px', borderRadius: 10, border: 'none',
    background: bg, color, fontWeight: 700, fontSize: small ? 13 : 14, cursor: disabled ? 'wait' : 'pointer', textDecoration: 'none',
    opacity: disabled ? 0.6 : 1, whiteSpace: 'nowrap',
  };
  if (href) return <a href={href} style={style} title={title}>{children}</a>;
  return <button type="button" style={style} onClick={onClick} disabled={disabled} title={title}>{children}</button>;
}

export default function MontagesClient({ montages }) {
  const [selId, setSelId] = useState(montages[0]?.id || null);
  const [format, setFormat] = useState('4x5');
  const [kindState, setKind] = useState('video'); // video | segment | carrousel
  const [segIdx, setSegIdx] = useState(1);
  const [captions, setCaptions] = useState({});
  const [capLang, setCapLang] = useState('fr'); // langue de la légende : fr | bsh
  const [msg, setMsg] = useState(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(null);

  const m = useMemo(() => montages.find((x) => x.id === selId), [montages, selId]);
  if (!montages.length) {
    return (
      <div style={{ padding: 40 }}>
        <h1 style={{ fontFamily: 'var(--font-heading)' }}>Montages vidéo</h1>
        <p style={{ color: '#4b5563' }}>Aucun montage pour l&apos;instant. Les « News du jour » montées par Claude apparaissent ici automatiquement.</p>
      </div>
    );
  }
  const man = m.manifest; const base = m.base_url;
  const fmts = FORMATS.filter((f) => man.videos?.[f.id]);
  const hasVideo = fmts.length > 0;
  const isPost = !hasVideo && man.carrousel?.length === 1;
  const kind = hasVideo || kindState === 'stories' ? kindState : 'carrousel';
  const curFormat = man.videos?.[format] ? format : fmts[0]?.id;
  const seg = man.segments?.find((s) => s.index === segIdx) || man.segments?.[0];
  const file = kind === 'segment' ? seg?.fichiers?.[curFormat] : man.videos?.[curFormat]?.fichier;
  const capKey = `${m.id}:${kind}:${capLang}`;
  const legFamily = kind === 'carrousel' || kind === 'stories' ? 'carrousel' : 'video';
  const legAuto = man.legendes?.[legFamily]?.[capLang]
    || (capLang === 'fr' ? (kind === 'segment' && seg ? `${seg.rubrique} — ${seg.titre_phrase || seg.titre}\n\n${(m.legende || '').split('\n').slice(-3).join('\n')}` : m.legende || m.titre) : '');
  const caption = captions[capKey] ?? legAuto;
  const pubs = m.publications || {};

  const publish = (target) => {
    const what = kind === 'stories' ? `les ${man.stories.length} stories` : kind === 'carrousel' ? `le carrousel (${man.carrousel.length} images)` : kind === 'segment' ? `le segment ${seg.index} (${seg.rubrique}) en ${curFormat}` : `la vidéo complète en ${curFormat}`;
    const name = TARGETS.find((t) => t.id === target).label;
    if (!window.confirm(`Publier ${what} sur ${name} ?`)) return;
    setBusy(target); setMsg(null);
    start(async () => {
      const r = await publishMontage({ id: m.id, target, kind, format: curFormat, segmentIndex: seg?.index, caption });
      setBusy(null);
      setMsg(r.success ? { ok: true, text: `Publié sur ${name}.${r.result.note ? ' ' + r.result.note : ''}${r.result.url ? ' Lien : ' + r.result.url : ''}` } : { ok: false, text: `${name} : ${r.error}` });
    });
  };

  // Instagram puis Facebook en un clic : chaque réseau garde son propre résultat, un échec sur l'un ne bloque pas l'autre.
  const publishBoth = () => {
    const deja = ['instagram', 'facebook'].filter((t) => (Array.isArray(pubs[t]) ? pubs[t] : []).some((p) => p.kind === kind && (kind !== 'segment' || p.segmentIndex === seg?.index)));
    const nom = (t) => TARGETS.find((x) => x.id === t).label;
    const alerte = deja.length ? `\n\nAttention : déjà publié sur ${deja.map(nom).join(' et ')}. Il sera publié une deuxième fois.` : '';
    if (!window.confirm(`Publier « ${m.titre} » sur Instagram ET Facebook ?${alerte}`)) return;
    setBusy('both'); setMsg(null);
    start(async () => {
      const lignes = []; let ok = true;
      for (const target of ['instagram', 'facebook']) {
        let r;
        try {
          r = await publishMontage({ id: m.id, target, kind, format: curFormat, segmentIndex: seg?.index, caption });
        } catch {
          r = { success: false, error: 'pas de réponse du serveur. Vérifie sur le réseau avant de réessayer, le post est peut-être parti.' };
        }
        if (!r.success) ok = false;
        lignes.push(r.success ? `${nom(target)} : publié.` : `${nom(target)} : non confirmé (${r.error})`);
      }
      setBusy(null);
      setMsg({ ok, text: lignes.join(' ') });
    });
  };

  const downloadAll = (files) => {
    files.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = dl(base + f, f); a.download = f; document.body.appendChild(a); a.click(); a.remove(); }, i * 700));
  };

  const tab = (active) => ({ padding: '9px 16px', borderRadius: 30, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 14, background: active ? C.blk : '#f3f4f6', color: active ? C.yel : '#374151' });
  const ratio = { '4x5': '4 / 5', '9x16': '9 / 16', '16x9': '16 / 9' }[curFormat];

  return (
    <div style={{ padding: 30 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
        <span style={{ background: C.yel, color: C.blk, fontWeight: 900, padding: '6px 12px', borderRadius: 8, fontFamily: 'var(--font-heading)' }}>NEWS DU JOUR</span>
        <h1 style={{ fontFamily: 'var(--font-heading)', margin: 0, fontSize: 30 }}>Montages vidéo</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 300px) 1fr', gap: 24, alignItems: 'start' }} className="montages-grid">
        {/* Liste */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {montages.map((x) => {
            const nb = Object.values(x.publications || {}).reduce((n, v) => n + (Array.isArray(v) ? v.length : 0), 0);
            return (
              <button key={x.id} type="button" onClick={() => { setSelId(x.id); setKind('video'); setMsg(null); }}
                style={{ display: 'flex', gap: 10, textAlign: 'left', padding: 8, borderRadius: 12, cursor: 'pointer', border: x.id === selId ? `3px solid ${C.yel}` : '1px solid #e5e7eb', background: x.id === selId ? '#fffbea' : '#fff' }}>
                {x.poster_url && <img src={x.poster_url} alt="" style={{ width: 64, height: 80, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />}
                <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <strong style={{ fontSize: 14, color: C.blk }}>{x.titre}</strong>
                  <span style={{ fontSize: 12, color: '#6b7280' }}>{x.duree ? fmtDur(Number(x.duree)) : (x.manifest?.carrousel?.length === 1 ? 'Post' : 'Carrousel')}</span>
                  <span style={{ fontSize: 12, color: nb ? '#059669' : '#9ca3af', fontWeight: 600 }}>{nb ? `${nb} publication${nb > 1 ? 's' : ''}` : 'Non publié'}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Détail */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-heading)' }}>{m.titre}</h2>
              <p style={{ margin: '4px 0 0', color: '#6b7280', textTransform: 'capitalize' }}>{[fmtDate(m.date_actu), hasVideo ? fmtDur(Number(m.duree)) : (isPost ? 'post' : 'carrousel'), man.segments?.length ? `${man.segments.length} sujets` : null].filter(Boolean).join(' · ')}</p>
            </div>
            <Btn small bg="#fef2f2" color={C.red} onClick={() => { if (window.confirm('Supprimer ce montage et tous ses fichiers ?')) start(async () => { const r = await deleteMontage(m.id); if (!r.success) setMsg({ ok: false, text: r.error }); }); }}>
              <i className="fas fa-trash" /> Supprimer
            </Btn>
          </div>

          {/* Quoi */}
          <div style={{ display: 'flex', gap: 8, margin: '18px 0 10px', flexWrap: 'wrap' }}>
            {hasVideo && <button type="button" style={tab(kind === 'video')} onClick={() => setKind('video')}>Vidéo complète</button>}
            {hasVideo && man.segments?.length > 0 && <button type="button" style={tab(kind === 'segment')} onClick={() => setKind('segment')}>Segments ({man.segments.length})</button>}
            <button type="button" style={tab(kind === 'carrousel')} onClick={() => setKind('carrousel')}>{isPost ? 'Post (1 image)' : `Carrousel (${man.carrousel?.length || 0} images)`}</button>
            {man.stories?.length > 0 && <button type="button" style={tab(kind === 'stories')} onClick={() => setKind('stories')}>Stories ({man.stories.length})</button>}
          </div>

          {kind !== 'carrousel' && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {fmts.map((f) => (
                <button key={f.id} type="button" style={{ ...tab(curFormat === f.id), background: curFormat === f.id ? C.yel : '#f3f4f6', color: C.blk }} onClick={() => setFormat(f.id)} title={f.hint}>
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {kind === 'segment' && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {man.segments.map((s) => (
                <button key={s.index} type="button" onClick={() => setSegIdx(s.index)}
                  style={{ padding: '8px 12px', borderRadius: 10, cursor: 'pointer', border: s.index === seg?.index ? `2px solid ${C.blk}` : '1px solid #e5e7eb', background: s.index === seg?.index ? C.yel : '#fff', fontWeight: 700, fontSize: 13 }}>
                  {String(s.index).padStart(2, '0')} · {s.rubrique}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) minmax(260px, 1fr)', gap: 20 }} className="montages-grid">
            {/* Aperçu + téléchargements */}
            <div>
              {kind === 'stories' ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
                    {man.stories.map((f, i) => (
                      <a key={f} href={dl(base + f, f)} title="Télécharger cette story" style={{ position: 'relative', display: 'block' }}>
                        <img src={base + f} alt={`Story ${i + 1}`} style={{ width: '100%', aspectRatio: '9 / 16', objectFit: 'cover', borderRadius: 10, border: '1px solid #e5e7eb' }} />
                        <span style={{ position: 'absolute', top: 6, left: 6, background: C.yel, color: C.blk, fontWeight: 800, fontSize: 12, padding: '2px 7px', borderRadius: 6 }}>{i + 1}</span>
                      </a>
                    ))}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Btn onClick={() => downloadAll(man.stories)} bg={C.yel} color={C.blk}><i className="fas fa-download" /> Télécharger les {man.stories.length} stories</Btn>
                  </div>
                  <p style={{ fontSize: 12, color: '#6b7280', marginTop: 8 }}>La dernière story garde une zone libre pour ajouter un sticker sondage ou question dans Instagram.</p>
                </>
              ) : kind === 'carrousel' ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
                    {man.carrousel.map((f, i) => (
                      <a key={f} href={dl(base + f, f)} title="Télécharger cette image" style={{ position: 'relative', display: 'block' }}>
                        <img src={base + f} alt={`Image ${i + 1}`} style={{ width: '100%', aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: 8, border: '1px solid #e5e7eb' }} />
                        <span style={{ position: 'absolute', top: 6, left: 6, background: C.yel, color: C.blk, fontWeight: 800, fontSize: 12, padding: '2px 7px', borderRadius: 6 }}>{i + 1}</span>
                      </a>
                    ))}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Btn onClick={() => downloadAll(man.carrousel)} bg={C.yel} color={C.blk}><i className="fas fa-download" /> {isPost ? 'Télécharger le post' : `Télécharger les ${man.carrousel.length} images`}</Btn>
                  </div>
                </>
              ) : (
                <>
                  <video key={file} src={base + file} poster={m.poster_url || undefined} controls playsInline preload="metadata"
                    style={{ width: '100%', maxHeight: 560, aspectRatio: ratio, background: '#000', borderRadius: 12 }} />
                  <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    <Btn href={dl(base + file, file)} bg={C.yel} color={C.blk}><i className="fas fa-download" /> Télécharger ({FORMATS.find((f) => f.id === curFormat)?.label})</Btn>
                    {kind === 'video' && <Btn small onClick={() => downloadAll(fmts.map((f) => man.videos[f.id].fichier))}><i className="fas fa-layer-group" /> Les 3 formats</Btn>}
                    {kind === 'segment' && <Btn small onClick={() => downloadAll(man.segments.map((s) => s.fichiers[curFormat]))}><i className="fas fa-layer-group" /> Tous les segments ({curFormat.replace('x', ':')})</Btn>}
                    {kind === 'segment' && seg?.post && <Btn small bg="#f3f4f6" color="#111" href={dl(base + seg.post, seg.post)}><i className="fas fa-image" /> Image post du sujet</Btn>}
                  </div>
                </>
              )}
            </div>

            {/* Légende + publication */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Légende {legFamily === 'carrousel' ? 'du carrousel' : 'de la vidéo'}</label>
                <span style={{ display: 'flex', gap: 6 }}>
                  {[['fr', 'Français'], ['bsh', 'Bushinengue']].map(([k, l]) => (
                    <button key={k} type="button" onClick={() => setCapLang(k)} style={{ padding: '5px 10px', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 12, background: capLang === k ? C.blk : '#f3f4f6', color: capLang === k ? C.yel : '#374151' }}>{l}</button>
                  ))}
                </span>
              </div>
              {capLang === 'bsh' && <p style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: '6px 10px', borderRadius: 8, margin: '6px 0 0' }}>Traduction à relire avant de publier.</p>}
              <textarea value={caption} onChange={(e) => setCaptions({ ...captions, [capKey]: e.target.value })} rows={11}
                style={{ width: '100%', marginTop: 6, padding: 12, borderRadius: 10, border: '1px solid #d1d5db', fontSize: 14, fontFamily: 'inherit', resize: 'vertical' }} />
              <div style={{ display: 'flex', gap: 8, margin: '6px 0 16px' }}>
                <Btn small bg="#f3f4f6" color="#111" onClick={() => navigator.clipboard?.writeText(caption)}><i className="fas fa-copy" /> Copier</Btn>
              </div>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>
                Publier {kind === 'stories' ? 'les stories' : kind === 'carrousel' ? (isPost ? 'le post' : 'le carrousel') : kind === 'segment' ? `le segment ${seg?.index}` : 'la vidéo'}{kind !== 'carrousel' ? ` (${curFormat.replace('x', ':')})` : ''}
              </div>
              {kind !== 'stories' && (
                <button type="button" onClick={publishBoth} disabled={pending}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '14px 16px', marginBottom: 8, borderRadius: 10, border: 'none', background: C.yel, color: C.blk, fontWeight: 800, fontSize: 15, cursor: pending ? 'wait' : 'pointer', opacity: pending ? 0.6 : 1 }}>
                  {busy === 'both' ? <i className="fas fa-spinner fa-spin" /> : <><i className="fab fa-instagram" /><i className="fab fa-facebook-f" /></>} Publier sur Instagram + Facebook
                </button>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {TARGETS.map((t) => (
                  <Btn key={t.id} bg={t.bg} onClick={() => publish(t.id)} disabled={pending} title={t.label}>
                    <i className={busy === t.id ? 'fas fa-spinner fa-spin' : t.icon} /> {t.label}
                  </Btn>
                ))}
              </div>
              <p style={{ fontSize: 12, color: '#6b7280', marginTop: 8 }}>
                Conseil : Reels 9:16 pour Instagram et TikTok, Post 4:5 pour Facebook, 16:9 pour le site. TikTok reçoit la vidéo dans sa boîte de réception, à valider dans l&apos;application.
              </p>
              {msg && <div style={{ marginTop: 10, padding: 12, borderRadius: 10, background: msg.ok ? '#ecfdf5' : '#fef2f2', color: msg.ok ? '#065f46' : C.red, fontSize: 14 }}>{msg.text}</div>}

              {Object.keys(pubs).length > 0 && (
                <div style={{ marginTop: 18 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>Déjà publié</div>
                  {Object.entries(pubs).flatMap(([t, arr]) => (Array.isArray(arr) ? arr : []).map((p, i) => (
                    <div key={t + i} style={{ fontSize: 13, color: '#374151', padding: '4px 0', borderBottom: '1px solid #f3f4f6' }}>
                      <strong>{TARGETS.find((x) => x.id === t)?.label || t}</strong> · {p.kind === 'carrousel' ? 'carrousel' : p.kind === 'segment' ? `segment ${p.segmentIndex}` : 'vidéo'} {p.kind !== 'carrousel' ? p.format?.replace('x', ':') : ''} · {new Date(p.at).toLocaleString('fr-FR')}
                      {p.url && <> · <a href={p.url} target="_blank" rel="noreferrer">voir</a></>}
                    </div>
                  )))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <style>{`@media (max-width: 900px) { .montages-grid { grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
