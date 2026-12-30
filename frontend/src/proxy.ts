import { NextResponse, type NextRequest } from 'next/server';

type SessionCheck = { valid: boolean; refreshedCookies?: string[] };

async function checkSession(request: NextRequest): Promise<SessionCheck> {
  const apiBase = process.env.API_URL ?? 'http://localhost:5000';
  const cookieHeader = request.headers.get('cookie') ?? '';
  if (!cookieHeader) return { valid: false };

  try {
    const meUrl = new URL('/api/v1/auth/me', apiBase);
    const current = await fetch(meUrl, { headers: { cookie: cookieHeader }, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    if (current.ok) return { valid: true };

    const refreshUrl = new URL('/api/v1/auth/refresh', apiBase);
    const refreshed = await fetch(refreshUrl, { method: 'POST', headers: { cookie: cookieHeader }, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    if (!refreshed.ok) return { valid: false };

    const refreshedCookies = refreshed.headers.getSetCookie();
    if (!refreshedCookies.length) return { valid: false };
    const updatedCookieHeader = [cookieHeader, ...refreshedCookies.map((cookie) => cookie.split(';', 1)[0])].filter(Boolean).join('; ');
    const verified = await fetch(meUrl, { headers: { cookie: updatedCookieHeader }, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    return verified.ok ? { valid: true, refreshedCookies } : { valid: false };
  } catch {
    return { valid: false };
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/portal/login') return NextResponse.next();

  if (pathname === '/dashboard/admin' || pathname.startsWith('/dashboard/admin/')) {
    return NextResponse.redirect(new URL('/portal', request.url));
  }

  const session = await checkSession(request);
  if (session.valid) {
    const response = NextResponse.next();
    for (const cookie of session.refreshedCookies ?? []) response.headers.append('set-cookie', cookie);
    return response;
  }

  const portalRoute = pathname === '/portal' || pathname.startsWith('/portal/');
  const loginUrl = new URL(portalRoute ? '/portal/login' : '/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/dashboard/user/:path*', '/dashboard/admin/:path*', '/portal/:path*'],
};
