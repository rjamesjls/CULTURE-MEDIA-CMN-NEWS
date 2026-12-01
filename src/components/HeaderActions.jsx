'use client';

/**
 * Boutons de l'en-tête : recherche + menu « ⋮ » (notifications, apparence).
 *  - Recherche : panneau plein écran, envoie vers /[lang]/all-articles?search=…
 *  - Notifications : les derniers articles publiés, avec un point rouge
 *    tant que l'utilisateur ne les a pas vus.
 *  - Apparence : Clair / Sombre / Auto (suit le téléphone), mémorisé sur l'appareil.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Bell, ChevronLeft, Moon, MoreVertical, Search, Smartphone, Sun, X } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';

const THEME_KEY = 'afoluku-theme';
const SEEN_KEY = 'afoluku-notif-seen';

const T = {
  fr: {
    search: 'Rechercher',
    searchPlaceholder: 'Rechercher un article, un sujet…',
    menu: 'Menu',
    notifications: 'Notifications',
    appearance: 'Apparence',
    light: 'Clair',
    dark: 'Sombre',
    auto: 'Auto',
    empty: 'Aucune notification pour le moment.',
    loading: 'Chargement…',
    close: 'Fermer',
    back: 'Retour',
  },
};

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(mode) {
  const dark = mode === 'dark'
    || (mode === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('theme-dark', Boolean(dark));
  window.dispatchEvent(new CustomEvent('afoluku-theme', { detail: { dark: Boolean(dark) } }));
}

function timeAgo(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const days = Math.round(h / 24);
  if (days < 7) return `il y a ${days} j`;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function HeaderActions({ lang = 'fr' }) {
  const t = T[lang] || T.fr; // Bushinengue : textes à traduire, français par défaut
  const router = useRouter();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [view, setView] = useState('menu'); // 'menu' | 'notifications'
  const [theme, setTheme] = useState('light');
  const [notifs, setNotifs] = useState(null);
  const [lastSeen, setLastSeen] = useState(0);
  const inputRef = useRef(null);

  // Thème mémorisé + suivi du mode du téléphone en « Auto »
  useEffect(() => {
    // Lecture des préférences enregistrées sur l'appareil (après hydratation)
    const init = setTimeout(() => {
      setTheme(readTheme());
      try {
        // Première ouverture : rien n'est marqué « nouveau », seuls les articles publiés ensuite le seront.
        let seen = Number(localStorage.getItem(SEEN_KEY) || 0);
        if (!seen) {
          seen = Date.now();
          localStorage.setItem(SEEN_KEY, String(seen));
        }
        setLastSeen(seen);
      } catch { /* ignore */ }
    }, 0);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = () => { if (readTheme() === 'system') applyTheme('system'); };
    mq?.addEventListener?.('change', onChange);
    return () => {
      clearTimeout(init);
      mq?.removeEventListener?.('change', onChange);
    };
  }, []);

  // Derniers articles (servent aux notifications et au point rouge)
  const loadNotifs = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from('articles')
        .select('id, title, title_bsh, slug, category, pub_date, image_url')
        .eq('status', 'published')
        .order('pub_date', { ascending: false })
        .limit(12);
      setNotifs(data || []);
    } catch {
      setNotifs([]);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadNotifs, 50);
    return () => clearTimeout(id);
  }, [loadNotifs]);

  const hasUnread = Boolean(notifs?.some((n) => new Date(n.pub_date).getTime() > lastSeen));

  // Fermer avec Échap ; bloquer le défilement derrière les panneaux
  useEffect(() => {
    const open = searchOpen || menuOpen;
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { setSearchOpen(false); setMenuOpen(false); }
    };
    document.addEventListener('keydown', onKey);
    document.documentElement.classList.add('header-sheet-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('header-sheet-open');
    };
  }, [searchOpen, menuOpen]);

  useEffect(() => {
    if (searchOpen) setTimeout(() => inputRef.current?.focus(), 60);
  }, [searchOpen]);

  const openMenu = () => { setView('menu'); setMenuOpen(true); };

  const openNotifications = () => {
    setView('notifications');
    if (!notifs) loadNotifs();
    const now = Date.now();
    try { localStorage.setItem(SEEN_KEY, String(now)); } catch { /* ignore */ }
    // On garde l'ancien repère pour afficher les « nouveaux » pendant cette ouverture
    setTimeout(() => setLastSeen(now), 4000);
  };

  const chooseTheme = (mode) => {
    setTheme(mode);
    try { localStorage.setItem(THEME_KEY, mode); } catch { /* ignore */ }
    applyTheme(mode);
  };

  const submitSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    router.push(`/${lang}/all-articles?search=${encodeURIComponent(q)}`);
  };

  const titleOf = (n) => (lang === 'bsh' && n.title_bsh ? n.title_bsh : n.title);

  return (
    <>
      <div className="header-actions">
        <button type="button" className="header-action-btn header-action-search" aria-label={t.search} onClick={() => setSearchOpen(true)}>
          <Search size={21} strokeWidth={2.2} />
        </button>
        <button type="button" className="header-action-btn header-action-more" aria-label={t.menu} aria-haspopup="dialog" onClick={openMenu}>
          <MoreVertical size={22} strokeWidth={2.2} />
          {hasUnread && <span className="header-action-dot" aria-hidden="true" />}
        </button>
      </div>

      {/* ── Recherche ── (rendu dans <body> pour passer au-dessus de tout) */}
      {searchOpen && createPortal(
        <div className="header-sheet header-search-sheet" role="dialog" aria-modal="true" aria-label={t.search}>
          <form className="header-search-form" onSubmit={submitSearch}>
            <Search size={20} className="header-search-icon" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="header-search-input"
            />
            <button type="button" className="header-sheet-close" onClick={() => setSearchOpen(false)} aria-label={t.close}>
              <X size={22} />
            </button>
          </form>
          <div className="header-search-backdrop" onClick={() => setSearchOpen(false)} />
        </div>,
        document.body,
      )}

      {/* ── Menu ⋮ ── */}
      {menuOpen && createPortal(
        <div className="header-sheet" role="dialog" aria-modal="true" aria-label={t.menu}>
          <div className="header-sheet-backdrop" onClick={() => setMenuOpen(false)} />
          <div className={`header-menu-panel ${view === 'notifications' ? 'is-notifications' : ''}`}>
            <div className="header-menu-top">
              {view === 'notifications' ? (
                <button type="button" className="header-menu-back" onClick={() => setView('menu')}>
                  <ChevronLeft size={20} /> {t.back}
                </button>
              ) : (
                <span className="header-menu-title">{t.menu}</span>
              )}
              <button type="button" className="header-sheet-close" onClick={() => setMenuOpen(false)} aria-label={t.close}>
                <X size={20} />
              </button>
            </div>

            {view === 'menu' ? (
              <>
                <button type="button" className="header-menu-row" onClick={openNotifications}>
                  <span className="header-menu-row-icon"><Bell size={19} /></span>
                  <span className="header-menu-row-label">{t.notifications}</span>
                  {hasUnread && <span className="header-menu-badge">{notifs.filter((n) => new Date(n.pub_date).getTime() > lastSeen).length}</span>}
                </button>

                <div className="header-menu-section">
                  <span className="header-menu-section-label">{t.appearance}</span>
                  <div className="header-theme-switch" role="radiogroup" aria-label={t.appearance}>
                    {[
                      { id: 'light', label: t.light, Icon: Sun },
                      { id: 'dark', label: t.dark, Icon: Moon },
                      { id: 'system', label: t.auto, Icon: Smartphone },
                    ].map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={theme === id}
                        className={`header-theme-option ${theme === id ? 'active' : ''}`}
                        onClick={() => chooseTheme(id)}
                      >
                        <Icon size={18} />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="header-notif-list">
                <span className="header-menu-section-label">{t.notifications}</span>
                {notifs === null && <p className="header-notif-empty">{t.loading}</p>}
                {notifs?.length === 0 && <p className="header-notif-empty">{t.empty}</p>}
                {notifs?.map((n) => {
                  const unread = new Date(n.pub_date).getTime() > lastSeen;
                  return (
                    <Link
                      key={n.id}
                      href={`/${lang}/article/${n.slug}`}
                      className={`header-notif-item ${unread ? 'unread' : ''}`}
                      onClick={() => setMenuOpen(false)}
                    >
                      {n.image_url ? (
                        <img src={n.image_url} alt="" className="header-notif-thumb" loading="lazy" />
                      ) : (
                        <span className="header-notif-thumb header-notif-thumb-empty"><Bell size={16} /></span>
                      )}
                      <span className="header-notif-text">
                        <span className="header-notif-meta">
                          {n.category && <span className="header-notif-cat">{n.category}</span>}
                          <span>{timeAgo(n.pub_date)}</span>
                        </span>
                        <span className="header-notif-title">{titleOf(n)}</span>
                      </span>
                      {unread && <span className="header-notif-unread" aria-hidden="true" />}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
