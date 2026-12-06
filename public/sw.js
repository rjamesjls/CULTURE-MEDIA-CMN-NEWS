// Service Worker léger pour permettre l'installation PWA (écran d'accueil)
// sans bloquer ni mettre en cache agressivement les actualités dynamiques.
const SW_VERSION = 'afolukutv-pwa-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Laisser passer les requêtes réseau normalement (actualités en direct)
  if (event.request.method !== 'GET') return;
});
