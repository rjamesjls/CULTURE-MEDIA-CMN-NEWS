import { NextResponse } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';

const locales = ['fr', 'bsh'];
const defaultLocale = 'fr';

export async function middleware(request) {
  try {
    const supabaseResponse = await updateSession(request);
    const { pathname } = request.nextUrl;

    // Ignore /api, /admin, /auth, short links, legal pages and files
    if (
      pathname.startsWith('/api') ||
      pathname.startsWith('/admin') ||
      pathname.startsWith('/auth') ||
      pathname.startsWith('/a/') ||
      pathname.startsWith('/p/') ||
      pathname === '/interviews' ||
      pathname.startsWith('/_next') ||
      pathname.startsWith('/js') ||
      pathname.startsWith('/images') ||
      pathname.startsWith('/backgrounds') ||
      pathname === '/terms' ||
      pathname === '/privacy' ||
      pathname.includes('.')
    ) {
      return supabaseResponse;
    }

    // Find if URL has locale
    const pathnameHasLocale = locales.some(
      (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
    );

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-pathname', pathname);

    let langToSet = defaultLocale;
    let finalResponse = supabaseResponse;

    if (!pathnameHasLocale) {
      // Redirect to default locale
      request.nextUrl.pathname = `/${defaultLocale}${pathname}`;
      requestHeaders.set('x-pathname', `/${defaultLocale}${pathname}`);
      requestHeaders.set('x-lang', defaultLocale);
      finalResponse = NextResponse.redirect(request.nextUrl, {
        headers: requestHeaders,
      });
      langToSet = defaultLocale;
    } else {
      // Extract locale from pathname
      langToSet = pathname.split('/')[1];
      requestHeaders.set('x-lang', langToSet);
      finalResponse = NextResponse.next({
        request: {
          headers: requestHeaders,
        }
      });
    }

    // Copy cookies from supabase updateSession
    supabaseResponse.cookies.getAll().forEach(cookie => {
      finalResponse.cookies.set(cookie.name, cookie.value, {
        domain: cookie.domain,
        path: cookie.path,
        expires: cookie.expires,
        httpOnly: cookie.httpOnly,
        secure: cookie.secure,
        sameSite: cookie.sameSite
      });
    });

    // Set the language in a custom header so root layout can read it
    finalResponse.headers.set('x-lang', langToSet);
    
    return finalResponse;
  } catch (error) {
    return new Response(`Middleware Error: ${error.message}\n${error.stack}`, {
      status: 200,
      headers: { 'content-type': 'text/plain' }
    });
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
