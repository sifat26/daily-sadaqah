import { NextRequest, NextResponse } from 'next/server';

// ============================================================================
// Daily Sadaqah — route protection
// ----------------------------------------------------------------------------
// The session cookie is httpOnly and its integrity can only be checked against
// the database, which is not available on the edge runtime. This middleware is
// therefore a *cheap* gate: it stops unauthenticated visitors from ever loading
// the /admin and /account shells and sends them to the login page with a `next`
// parameter. Real authorisation (role, permissions, ownership) still happens in
// the API route and in each page, so a valid-but-unprivileged cookie only gets
// as far as an empty dashboard that renders an error state.
// ============================================================================

const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME || 'ds_session';
const PROTECTED_PREFIXES = ['/admin', '/account'] as const;

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!isProtected(pathname)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value ?? '';
  // Tokens are 32+ random bytes rendered as hex/base64url; anything shorter was
  // never issued by us, so treat it as signed out without touching the database.
  if (token.length >= 20) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.search = '';
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  if (pathname.startsWith('/admin')) loginUrl.searchParams.set('tab', 'admin');
  loginUrl.searchParams.set('reason', 'auth');
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // `/admin` and `/account` themselves need to be listed explicitly, because
  // `/admin/:path*` only covers the sub-paths on some Next versions.
  matcher: ['/admin', '/admin/:path*', '/account', '/account/:path*'],
};
