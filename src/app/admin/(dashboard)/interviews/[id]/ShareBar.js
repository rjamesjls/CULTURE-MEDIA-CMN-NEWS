'use client';

import { useState } from 'react';
import { regenerateCampaignLink, toggleCampaignStatus } from '../actions';

export default function ShareBar({ campaign, justCreated, siteUrl }) {
  const [token, setToken] = useState(campaign.token);
  const [active, setActive] = useState(campaign.is_active);
  const [copied, setCopied] = useState(false);

  const url = `${siteUrl}/fr/interview/${token}`;
  const message = `Bonjour ! Voici le lien pour répondre à l’interview AFOLUKU TV « ${campaign.title} ». Vous pouvez répondre par écrit, en vocal et nous envoyer vos photos et documents, à votre rythme (vos réponses sont gardées en brouillon) : ${url}`;

  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt('Copiez le lien :', text); }
  };
  const regenerate = async () => {
    if (!window.confirm("Créer un nouveau lien ? L'ancien lien ne fonctionnera plus (les réponses déjà reçues sont conservées).")) return;
    const res = await regenerateCampaignLink(campaign.id);
    if (res.success) setToken(res.token); else alert(res.error);
  };
  const toggle = async () => {
    const res = await toggleCampaignStatus(campaign.id, active);
    if (res.success) setActive(!active); else alert(res.error);
  };

  const btn = { background: '#fff', color: '#030304', border: '1px solid #d1d5db', display: 'inline-flex', alignItems: 'center', gap: 6 };
  return (
    <div style={{ marginTop: 18, background: '#030304', color: '#fff', borderRadius: 12, padding: 16 }}>
      {justCreated && <div style={{ color: '#FCC817', fontWeight: 700, marginBottom: 8 }}><i className="fas fa-check-circle"></i> Interview créée ! Envoyez ce lien à votre invité :</div>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <code style={{ flex: '1 1 280px', background: '#1f2937', padding: '10px 12px', borderRadius: 8, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: active ? 1 : 0.5 }}>{url}</code>
        <button type="button" className="admin-btn" style={{ ...btn, background: '#FCC817', border: 'none', fontWeight: 700 }} onClick={() => copy(url)}>
          <i className={copied ? 'fas fa-check' : 'fas fa-copy'}></i> {copied ? 'Copié' : 'Copier le lien'}
        </button>
        <a className="admin-btn" style={{ ...btn, background: '#25D366', color: '#fff', border: 'none', textDecoration: 'none' }} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
          <i className="fab fa-whatsapp"></i> WhatsApp
        </a>
        <button type="button" className="admin-btn" style={btn} onClick={() => copy(message)} title="Copier un message prêt à envoyer (SMS, Messenger, e-mail)"><i className="fas fa-comment"></i> Message</button>
        <a className="admin-btn" style={{ ...btn, textDecoration: 'none' }} href={url} target="_blank" rel="noopener noreferrer"><i className="fas fa-external-link-alt"></i> Aperçu</a>
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: 13, color: '#9ca3af', flexWrap: 'wrap' }}>
        <span>{active ? <><i className="fas fa-circle" style={{ color: '#10b981', fontSize: 9 }}></i> Ouverte aux réponses</> : <><i className="fas fa-lock"></i> Fermée : l’invité voit un message de fermeture</>}</span>
        <button type="button" onClick={toggle} style={{ background: 'none', border: 'none', color: '#FCC817', cursor: 'pointer', padding: 0, fontSize: 13 }}>{active ? 'Fermer' : 'Rouvrir'}</button>
        <button type="button" onClick={regenerate} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 0, fontSize: 13, textDecoration: 'underline' }}>Générer un nouveau lien</button>
      </div>
    </div>
  );
}
