'use client';

import { usePathname } from 'next/navigation';

export default function PublicOnly({ children }) {
  const pathname = usePathname();
  
  // Si on est sur une route admin, on ne rend pas le contenu (Header/Footer)
  if (pathname && (pathname.startsWith('/admin') || pathname === '/interviews')) {
    return null;
  }
  
  // Masquer le header et footer sur les pages de lecture de Web Magazine (pour une immersion totale)
  // Le chemin ressemble à /fr/magazine/slug-de-l-article
  if (pathname && pathname.match(/\/[a-z]{2,3}\/magazine\/.+/)) {
    return null;
  }

  // Formulaire d'interview envoyé à un invité : page autonome, sans menu du site
  if (pathname && pathname.match(/^\/[a-z]{2,3}\/interview\/[^/]+/)) {
    return null;
  }
  
  // Nouvelle page radio : son propre en-tête, sans le menu du site
  if (pathname && pathname.match(/^\/[a-z]{2,3}\/radio-(direct|invite)\/?$/)) {
    return null;
  }

  return children;
}
