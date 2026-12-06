import './admin.css';
import Link from 'next/link';
import { getUserProfile } from '@/utils/supabase/auth';
import { redirect } from 'next/navigation';
import MobileSidebarToggle from './MobileSidebarToggle';

export const metadata = {
  title: 'Admin - A FOLUKU TV',
  robots: { index: false, follow: false },
};

import AdminWrapper from './AdminWrapper';

export default async function AdminLayout({ children }) {
  const profile = await getUserProfile();

  if (!profile) {
    return (
      <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'var(--font-heading)' }}>
        <h2>Profil introuvable</h2>
        <p>Votre compte utilisateur n'a pas de profil associé ou une erreur s'est produite.</p>
        <form action={async () => {
            'use server';
            const { createClient } = require('@/utils/supabase/server');
            const supabase = await createClient();
            await supabase.auth.signOut();
            redirect('/admin/login');
          }}>
          <button type="submit" className="admin-btn admin-btn-primary" style={{ marginTop: '20px' }}>Déconnexion</button>
        </form>
      </div>
    );
  }

  if (profile.status === 'pending') {
    return (
      <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'var(--font-heading)' }}>
        <h2>Compte en attente</h2>
        <p>Votre compte est en attente de validation par un administrateur.</p>
        <form action={async () => {
            'use server';
            const { createClient } = require('@/utils/supabase/server');
            const supabase = await createClient();
            await supabase.auth.signOut();
            redirect('/admin/login');
          }}>
          <button type="submit" className="admin-btn admin-btn-primary" style={{ marginTop: '20px' }}>Déconnexion</button>
        </form>
      </div>
    );
  }

  if (profile.status === 'suspended') {
    return (
      <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'var(--font-heading)', color: 'red' }}>
        <h2>Compte suspendu</h2>
        <p>Votre compte a été suspendu.</p>
        <form action={async () => {
            'use server';
            const { createClient } = require('@/utils/supabase/server');
            const supabase = await createClient();
            await supabase.auth.signOut();
            redirect('/admin/login');
          }}>
          <button type="submit" className="admin-btn admin-btn-primary" style={{ marginTop: '20px' }}>Déconnexion</button>
        </form>
      </div>
    );
  }

  const isAdmin = profile.role === 'admin';

  return (
    <AdminWrapper>
      {/* Admin Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <Link href="/admin">
            <h3>AFOLUKUTV Admin</h3>
          </Link>
        </div>
        <nav className="admin-nav">
          <Link href="/admin" className="admin-nav-link">
            <i className="fas fa-chart-line"></i> Dashboard
          </Link>
          <Link href="/admin/ideas" className="admin-nav-link">
            <i className="fas fa-lightbulb"></i> Idées de contenu
          </Link>
          <Link href="/admin/ai-studio" className="admin-nav-link">
            <i className="fas fa-brain"></i> AI Studio
          </Link>
          <Link href="/admin/publication-center" className="admin-nav-link">
            <i className="fas fa-satellite-dish"></i> Publication Center
          </Link>
          <Link href="/admin/revue-presse" className="admin-nav-link">
            <i className="fas fa-newspaper"></i> Revue de Presse
          </Link>
          <Link href="/admin/articles" className="admin-nav-link">
            <i className="fas fa-newspaper"></i> Newsroom
          </Link>
          
          <Link href="/admin/flash-infos" className="admin-nav-link">
            <i className="fas fa-bolt"></i> Flash Infos
          </Link>

          <Link href="/admin/ai-generator" className="admin-nav-link">
            <i className="fas fa-robot"></i> Générateur IA
          </Link>
          <Link href="/admin/charts" className="admin-nav-link">
            <i className="fas fa-chart-bar"></i> Classements YouTube
          </Link>
          <Link href="/admin/interviews/video" className="admin-nav-link"><i className="fas fa-video"></i> Interviews vidéo</Link>
          <Link href="/admin/webradio" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #4f46e5 0%, #7c3aed 100%)', color: 'white', fontWeight: 'bold' }}>
            <i className="fas fa-broadcast-tower"></i> Web Radio
          </Link>
          <Link href="/admin/creators-charts" className="admin-nav-link">
            <i className="fas fa-users-viewfinder"></i> Classements Créateurs
          </Link>
          <Link href="/admin/knowledge-brain" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #059669 0%, #10b981 100%)', color: 'white', fontWeight: 'bold' }}>
            <i className="fas fa-brain"></i> Knowledge Brain
          </Link>

          <Link href="/admin/veille" className="admin-nav-link">
            <i className="fas fa-satellite-dish"></i> Veille & Sources
          </Link>

          <Link href="/admin/instagram/custom" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #059669 0%, #10b981 100%)', color: 'white', fontWeight: 'bold', marginTop: '5px' }}>
            <i className="fas fa-wand-magic-sparkles"></i> Creator Studio (Visuels & Fêtes)
          </Link>
          <Link href="/admin/instagram" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #1e3a8a 0%, #3b82f6 50%, #8b5cf6 100%)', color: 'white', fontWeight: 'bold', marginTop: '5px' }}>
            <i className="fas fa-share-nodes"></i> Social Post (Articles)
          </Link>
          <Link href="/admin/montages" className="admin-nav-link" style={{ background: '#FCC817', color: '#030304', fontWeight: 'bold', marginTop: '5px' }}>
            <i className="fas fa-film"></i> Montages vidéo
          </Link>
          <Link href="/admin/reels-studio" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%)', color: 'white', fontWeight: 'bold', marginTop: '5px' }}>
            <i className="fas fa-film"></i> Reels Studio
          </Link>
          <Link href="/admin/library" className="admin-nav-link" style={{ background: '#111', color: 'white', fontWeight: 'bold', marginTop: '5px' }}>
            <i className="fas fa-folder-open"></i> Médiathèque
          </Link>

          <Link href="/admin/interviews" className="admin-nav-link">
            <i className="fas fa-microphone-alt"></i> Interviews
          </Link>
          <Link href="/admin/tournaments" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #2563eb 0%, #4f46e5 100%)', color: 'white', fontWeight: 'bold' }}>
            <i className="fas fa-trophy"></i> Tournois & Matchs
          </Link>

          <Link href="/admin/companies" className="admin-nav-link">
            <i className="fas fa-building"></i> Entreprises PRO
          </Link>

          <Link href="/admin/ads" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #f59e0b 0%, #d97706 100%)', color: 'white', fontWeight: 'bold' }}>
            <i className="fas fa-rectangle-ad"></i> Régie Publicitaire
          </Link>
          
          <Link href="/admin/magazines" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #10b981 0%, #059669 100%)', color: 'white', fontWeight: 'bold' }}>
            <i className="fas fa-book-open"></i> Magazines
          </Link>
          
          <Link href="/admin/widgets" className="admin-nav-link">
            <i className="fas fa-project-diagram"></i> Outils externes
          </Link>

          <Link href="/admin/broadcast-studio" className="admin-nav-link" style={{ background: 'linear-gradient(45deg, #6366f1 0%, #8b5cf6 100%)', color: 'white', fontWeight: 'bold', marginTop: '10px' }}>
            <i className="fas fa-video"></i> Broadcast Studio
          </Link>
          
          {isAdmin && (
            <>
              <Link href="/admin/categories" className="admin-nav-link">
                <i className="fas fa-tags"></i>
                Catégories
              </Link>
              <Link href="/admin/menus" className="admin-nav-link">
                <i className="fas fa-bars"></i>
                Menus
              </Link>
              <Link href="/admin/pages" className="admin-nav-link">
                <i className="fas fa-file-alt"></i>
                Pages
              </Link>
              <Link href="/admin/newsletter" className="admin-nav-link">
                <i className="fas fa-envelope"></i> Newsletter
              </Link>
              <Link href="/admin/messages" className="admin-nav-link">
                <i className="fas fa-envelope-open-text"></i> Messages
              </Link>
              <Link href="/admin/comments" className="admin-nav-link">
                <i className="fas fa-comments"></i> Commentaires
              </Link>
              <Link href="/admin/users" className="admin-nav-link">
                <i className="fas fa-users"></i> Utilisateurs
              </Link>
              <Link href="/admin/settings" className="admin-nav-link">
                <i className="fas fa-cog"></i> Paramètres
              </Link>
            </>
          )}

          <Link href="/admin/articles/new" className="admin-nav-link">
            <i className="fas fa-plus"></i> Nouvel Article
          </Link>
        </nav>
        <div className="admin-footer-nav" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Link href="/" className="admin-nav-link">
            <i className="fas fa-external-link-alt"></i> Voir le site
          </Link>
          
          <form action={async () => {
            'use server';
            const { createClient } = require('@/utils/supabase/server');
            const { redirect } = require('next/navigation');
            const supabase = await createClient();
            await supabase.auth.signOut();
            redirect('/admin/login');
          }}>
            <button type="submit" className="admin-nav-link" style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer', color: '#ef4444' }}>
              <i className="fas fa-sign-out-alt"></i> Déconnexion
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main">
        {/* Top Navbar */}
        <header className="admin-header">
          <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
            <MobileSidebarToggle />
            <div className="admin-header-title">Espace d'administration</div>
          </div>
        </header>

        {/* Page Content */}
        <div className="admin-content">
          {children}
        </div>
      </main>
    </AdminWrapper>
  );
}
