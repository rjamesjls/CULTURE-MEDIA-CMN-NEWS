export default function manifest() {
  return {
    name: 'A FOLUKU TV',
    short_name: 'A FOLUKU TV',
    description: "Le premier site dédié à l'information et à la culture",
    start_url: '/fr',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#fcdb0f',
    theme_color: '#ffffff',
    lang: 'fr',
    categories: ['news', 'entertainment', 'culture'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
