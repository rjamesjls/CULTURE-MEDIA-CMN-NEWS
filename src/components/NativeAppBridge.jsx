'use client';

/**
 * Pont entre le site et l'app mobile A FOLUKU TV (Capacitor, dossier mobile-app/).
 *
 * Ne fait rien dans un navigateur classique. Dans l'app iOS / Android :
 *  - masque l'écran de démarrage dès que la page est prête ;
 *  - bouton retour Android : page précédente, sinon met l'app en arrière-plan ;
 *  - ouvre les liens externes (YouTube, Facebook, WhatsApp…) dans un navigateur in-app ;
 *  - fournit navigator.share sur Android (feuille de partage native) ;
 *  - ouvre dans l'app les liens afolukutv.com / afolukutv:// reçus de l'extérieur ;
 *  - affiche un bandeau quand la connexion est perdue.
 *
 * Les plugins sont appelés via window.Capacitor.Plugins (injecté par l'app),
 * donc aucune dépendance Capacitor n'est ajoutée au site.
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const APP_HOSTS = ['afolukutv.com', 'www.afolukutv.com'];

function getCapacitor() {
  if (typeof window === 'undefined') return null;
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
  return cap;
}

function isInternalUrl(url) {
  return url.origin === window.location.origin || APP_HOSTS.includes(url.hostname);
}

export default function NativeAppBridge() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const cap = getCapacitor();
    if (!cap) {
      // Hors Capacitor : enregistrer le Service Worker PWA pour l'installation sur écran d'accueil
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      }

      // En mode PWA installée (écran d'accueil) : suivre l'état réseau
      const isStandalone =
        window.navigator.standalone === true ||
        window.matchMedia?.('(display-mode: standalone)')?.matches;
      if (!isStandalone) return undefined;

      const syncOnline = () => setOffline(!navigator.onLine);
      syncOnline();
      window.addEventListener('online', syncOnline);
      window.addEventListener('offline', syncOnline);
      return () => {
        window.removeEventListener('online', syncOnline);
        window.removeEventListener('offline', syncOnline);
      };
    }

    const { App, Browser, Share, Network, SplashScreen, SystemBars } = cap.Plugins || {};
    const listeners = [];
    const track = (p) => p && p.then && p.then((h) => listeners.push(h)).catch(() => {});

    // 1. Écran de démarrage + barres système (texte sombre en mode clair, clair en mode sombre).
    SplashScreen?.hide?.().catch(() => {});
    const setBars = (dark) => SystemBars?.setStyle?.({ style: dark ? 'DARK' : 'LIGHT' }).catch(() => {});
    setBars(document.documentElement.classList.contains('theme-dark'));
    const onTheme = (e) => setBars(Boolean(e.detail?.dark));
    window.addEventListener('afoluku-theme', onTheme);

    // 2. Bouton retour Android.
    track(App?.addListener?.('backButton', ({ canGoBack }) => {
      const drawer = document.querySelector('.categories-drawer.open');
      if (drawer) {
        document.querySelector('.drawer-overlay')?.click();
        return;
      }
      if (canGoBack || window.history.length > 1) {
        window.history.back();
      } else {
        App.minimizeApp?.().catch(() => App.exitApp?.());
      }
    }));

    // 3. Liens reçus de l'extérieur (App Links / Universal Links / afolukutv://).
    track(App?.addListener?.('appUrlOpen', ({ url }) => {
      try {
        const u = new URL(url);
        const path = u.protocol === 'afolukutv:'
          ? `/${u.host}${u.pathname}`.replace(/\/+$/, '') || '/'
          : `${u.pathname}${u.search}${u.hash}`;
        router.push(path || '/');
      } catch { /* lien invalide : on ignore */ }
    }));

    // 4. Liens externes -> navigateur in-app (Safari View Controller / Custom Tabs).
    const openExternal = (href) => {
      if (Browser?.open) Browser.open({ url: href, presentationStyle: 'popover' }).catch(() => {});
      else window.location.href = href;
    };

    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const a = event.target?.closest?.('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;

      let url;
      try { url = new URL(href, window.location.href); } catch { return; }

      // mailto:, tel:, whatsapp:, sms: -> Capacitor les transmet déjà aux apps du téléphone.
      if (!/^https?:$/.test(url.protocol)) return;
      if (isInternalUrl(url)) {
        // Un lien interne en target=_blank resterait bloqué : on l'ouvre dans l'app.
        if (a.target === '_blank') {
          event.preventDefault();
          window.location.href = url.href;
        }
        return;
      }
      event.preventDefault();
      openExternal(url.href);
    };
    document.addEventListener('click', onClick, true);

    const originalOpen = window.open;
    window.open = (href, ...rest) => {
      try {
        const url = new URL(href, window.location.href);
        if (/^https?:$/.test(url.protocol) && !isInternalUrl(url)) {
          openExternal(url.href);
          return null;
        }
      } catch { /* on laisse le comportement par défaut */ }
      return originalOpen.call(window, href, ...rest);
    };

    // 5. Partage natif (Android WebView ne fournit pas navigator.share).
    if (Share?.share && !navigator.share) {
      navigator.share = async ({ title, text, url } = {}) => {
        try {
          await Share.share({ title, text, url, dialogTitle: 'Partager' });
        } catch (err) {
          const abort = new Error(err?.message || 'Share canceled');
          abort.name = 'AbortError';
          throw abort;
        }
      };
      navigator.canShare = () => true;
    }

    // 6. Connexion réseau.
    Network?.getStatus?.().then((s) => setOffline(!s.connected)).catch(() => {});
    track(Network?.addListener?.('networkStatusChange', (s) => setOffline(!s.connected)));

    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('afoluku-theme', onTheme);
      window.open = originalOpen;
      listeners.forEach((h) => h?.remove?.());
    };
  }, [router]);

  if (!offline) return null;
  return (
    <div className="native-offline-banner" role="status">
      Hors connexion — les contenus se mettront à jour au retour du réseau.
    </div>
  );
}
