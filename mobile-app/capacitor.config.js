// Configuration Capacitor de l'app mobile A FOLUKU TV.
//
// L'app charge le site en production (https://www.afolukutv.com) dans une
// WebView native. Toute mise à jour du site est donc visible immédiatement
// dans l'app, sans republier sur l'App Store / Play Store.
//
// Pour tester contre un serveur Next.js local :
//   CAP_SERVER_URL=http://10.0.2.2:3000 npx cap sync android   (émulateur Android)
//   CAP_SERVER_URL=http://localhost:3000 npx cap sync ios      (simulateur iOS)

const PROD_URL = 'https://www.afolukutv.com';
const serverUrl = process.env.CAP_SERVER_URL || PROD_URL;
const isLocal = serverUrl.startsWith('http://');

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: 'com.afolukutv.app',
  appName: 'A FOLUKU TV',
  webDir: 'www',
  // Permet au site de savoir qu'il tourne dans l'app (voir NativeAppBridge).
  appendUserAgent: 'AfolukuTVApp/1.0',
  backgroundColor: '#ffffff',
  server: {
    url: serverUrl,
    cleartext: isLocal,
    // Pages servies hors-ligne / en cas d'erreur réseau au démarrage.
    errorPath: 'offline.html',
    // Domaines qui restent DANS l'app. Tout autre lien s'ouvre à l'extérieur.
    allowNavigation: ['afolukutv.com', '*.afolukutv.com'],
  },
  ios: {
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: '#0b0b0f',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
    SystemBars: {
      // Injecte --safe-area-inset-* dans la page (encoches, barre de gestes).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
    },
    CapacitorCookies: {
      // Sessions Supabase (cookies) persistées correctement sur iOS.
      enabled: true,
    },
  },
};

module.exports = config;
