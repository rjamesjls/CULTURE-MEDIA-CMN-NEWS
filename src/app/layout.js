import './globals.css';
import Header from '@/components/Header';
import HeaderWrapper from '@/components/HeaderWrapper';
import BottomNavServer from '@/components/BottomNavServer';
import Footer from '@/components/Footer';
import NewsletterPopup from '@/components/NewsletterPopup';
import PublicOnly from '@/components/PublicOnly';
import Script from 'next/script';
import { headers } from 'next/headers';
import RadioPlayer from '@/components/RadioPlayer';
import { ArticleHeaderProvider } from '@/context/ArticleHeaderContext';
import NativeAppBridge from '@/components/NativeAppBridge';

// App mobile (Capacitor, dossier mobile-app/) : l'app ajoute "AfolukuTVApp/" à son user-agent.
const NATIVE_APP_UA = 'AfolukuTVApp/';

// viewport-fit=cover pour gérer l'encoche et la barre de gestes (app Capacitor et PWA sur écran d'accueil).
export function generateViewport() {
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: [
      { media: '(prefers-color-scheme: light)', color: '#ffffff' },
      { media: '(prefers-color-scheme: dark)', color: '#0b0f17' },
    ],
  };
}

// Avant le premier affichage :
//  - thème clair / sombre choisi dans le menu ⋮ (pages publiques uniquement) ;
//  - dans l'app Capacitor OU installée sur l'écran d'accueil (PWA standalone) :
//    html.native-app (+ native-ios / native-android / pwa-standalone) et animation
//    d'ouverture du logo, une fois par lancement.
const NATIVE_APP_BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,p=location.pathname;
var pub=/^\\/(fr|bsh)(\\/|$)/.test(p)||p==='/privacy'||p==='/terms'||p.indexOf('/auth')===0;
var t=null;try{t=localStorage.getItem('afoluku-theme')}catch(e){}
if(pub&&(t==='dark'||(t==='system'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)))d.classList.add('theme-dark');
var ua=navigator.userAgent||'';
var isCap=ua.indexOf('${NATIVE_APP_UA}')!==-1;
var isPwa=window.navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
if(!isCap&&!isPwa)return;
d.classList.add('native-app');
if(isCap){d.classList.add(/android/i.test(ua)?'native-android':'native-ios');}
else{d.classList.add('pwa-standalone');}
var s=null;try{s=sessionStorage.getItem('afoluku-intro')}catch(e){}
if(!s){try{sessionStorage.setItem('afoluku-intro','1')}catch(e){}
d.classList.add('app-intro-active');
setTimeout(function(){d.classList.remove('app-intro-active')},2100);}
try{var C=window.Capacitor;C&&C.Plugins&&C.Plugins.SplashScreen&&C.Plugins.SplashScreen.hide({fadeOutDuration:150})}catch(e){}
}catch(e){}})();`;


export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://www.afolukutv.com'),
  applicationName: 'A FOLUKU TV',
  title: 'A FOLUKU TV',
  description: 'Le premier site dédié à l\'information et à la culture',
  keywords: ['Actualité', 'Culture', 'Information', 'Média', 'News', 'Web', 'Guyane'],
  appleWebApp: {
    capable: true,
    title: 'A FOLUKU TV',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    title: 'A FOLUKU TV',
    description: 'Le premier site dédié à l\'information et à la culture',
    url: 'https://www.afolukutv.com',
    siteName: 'A FOLUKU TV',
    images: [
      {
        url: 'https://www.afolukutv.com/og-default.jpg',
        secureUrl: 'https://www.afolukutv.com/og-default.jpg',
        width: 1200,
        height: 630,
        alt: 'A FOLUKU TV',
        type: 'image/jpeg',
      },
    ],
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@afolukutv',
    title: 'A FOLUKU TV',
    description: 'Le premier site dédié à l\'information et à la culture',
    images: ['https://www.afolukutv.com/og-default.jpg'],
  },
};

export default async function RootLayout({ children }) {
  const headersList = await headers();
  const lang = headersList.get('x-lang') || 'fr';

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: NATIVE_APP_BOOT_SCRIPT }} />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@400;500;600;700&family=Montserrat:ital,wght@0,400;0,500;0,700;0,800;0,900;1,900&family=Poppins:wght@500;700&display=swap" rel="stylesheet" />
        {/* Google Analytics */}
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-JT074LPWDE" strategy="afterInteractive" />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-JT074LPWDE');
          `}
        </Script>
      </head>
      <body>
        <NativeAppBridge />
        <ArticleHeaderProvider>
          <PublicOnly>
            <HeaderWrapper>
              <Header lang={lang} />
            </HeaderWrapper>
          </PublicOnly>
          <main>{children}</main>
          <PublicOnly>
            <Footer lang={lang} />
            <NewsletterPopup lang={lang} />
            <BottomNavServer lang={lang} />
          </PublicOnly>
        </ArticleHeaderProvider>
        {/* Scripts globaux */}
        <Script src="/js/main.js" strategy="lazyOnload" />
        <Script src="/js/carousel.js" strategy="lazyOnload" />
        {/* <Script src="/js/theme-switcher.js" strategy="lazyOnload" /> */}
        {/* Player radio désactivé du pied de page
        <PublicOnly>
          <RadioPlayer />
        </PublicOnly>
        */}
      </body>
    </html>
  );
}
